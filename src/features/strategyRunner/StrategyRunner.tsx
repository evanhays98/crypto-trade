import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/shared/utils/cn';
import { useOHLCQuery, useCoinListQuery, useCoinMarketDataQuery } from '@/features/crypto/hooks/useCryptoQueries';
import { useTradingStrategyStore } from '@/features/strategy/store/tradingStrategyStoreHooks';
import {
  useStrategyRunnerStore,
  useStrategyRunnerStoreFn,
  RunnerSignal,
  RunningStrategy,
  INTERVAL_MS,
} from '@/features/strategyRunner/store/StrategyRunnerStore';
import { evaluateStrategyLive } from '@/features/strategyRunner/services/strategyExecutor';
import { BinanceInterval, Coin, OHLCPoint } from '@/features/crypto/types/crypto';
import { BINANCE_INTERVAL_CONFIG } from '@/features/crypto/config/coingeckoConfig';
import { Strategy, Trade } from '@/features/strategy/types/strategyTypes';
import { runBacktest } from '@/features/strategy/services/strategyBacktest';
import {
  calculateIndicator,
  IndicatorConfig,
  IndicatorType,
  IndicatorResult,
  INDICATOR_DEFAULTS,
  INDICATOR_COLORS,
  getNextColor,
} from '@/features/crypto/services/indicators';
import { Loader } from '@/shared/components/Loader';
import { GridStrategyPanel, GridChart } from '@/features/gridStrategy/components';
import { CustomGridPanel } from '@/features/gridStrategy/components/CustomGridPanel';
import { useGridStrategyStore, useCustomGridStrategyStore } from '@/features/gridStrategy/store/gridStrategyStoreHooks';
import { 
  BiPlay, BiStop, BiTrendingUp, BiTrendingDown, BiTime, BiRefresh, BiX, 
  BiBell, BiPlus, BiTrash, BiExpand, BiCollapse, BiCog, BiShow, BiHide,
  BiZoomIn, BiZoomOut, BiReset, BiGrid, BiSlider
} from 'react-icons/bi';

// ============= Constants =============


const INTERVALS: { label: string; value: BinanceInterval }[] = Object.entries(BINANCE_INTERVAL_CONFIG).map(
  ([value, config]) => ({ label: config.label, value: value as BinanceInterval })
);

const INDICATOR_LIST: { type: IndicatorType; label: string; description: string }[] = [
  { type: 'sma', label: 'SMA', description: 'Simple Moving Average' },
  { type: 'ema', label: 'EMA', description: 'Exponential Moving Average' },
  { type: 'bollinger', label: 'Bollinger', description: 'Bollinger Bands' },
  { type: 'supertrend', label: 'Supertrend', description: 'Supertrend Indicator' },
  { type: 'rsi', label: 'RSI', description: 'Relative Strength Index' },
  { type: 'macd', label: 'MACD', description: 'MACD Oscillator' },
  { type: 'adx', label: 'ADX', description: 'Average Directional Index' },
  { type: 'volumeSma', label: 'Volume SMA', description: 'Volume vs Moving Average' },
];

// Chart view constants
const MIN_CANDLE_WIDTH = 3;
const MAX_CANDLE_WIDTH = 30;
const DEFAULT_CANDLE_WIDTH = 10;
const MIN_VISIBLE_CANDLES = 20;

interface ChartViewState {
  visibleStartIndex: number;
  visibleEndIndex: number;
  candleWidth: number;
}

// ============= Helper Functions =============

const formatPrice = (price: number): string => {
  if (price >= 1000) return `$${price.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
  if (price >= 1) return `$${price.toFixed(2)}`;
  return `$${price.toFixed(6)}`;
};

const formatCompactPrice = (price: number): string => {
  if (price >= 1000) return `$${(price/1000).toFixed(1)}K`;
  if (price >= 1) return `$${price.toFixed(0)}`;
  return `$${price.toFixed(4)}`;
};

const formatDate = (timestamp: number, interval: BinanceInterval): string => {
  const date = new Date(timestamp);
  if (['1m', '5m', '15m', '30m', '1h', '4h'].includes(interval)) {
    return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

// ============= Signal Toast Component =============

interface SignalToastProps {
  signal: RunnerSignal;
  onDismiss: () => void;
}

const SignalToast: React.FC<SignalToastProps> = ({ signal, onDismiss }) => {
  const isBuy = signal.type === 'buy';

  return (
    <div
      className={cn(
        'flex items-center gap-3 px-4 py-3 rounded-lg border animate-slide-in',
        isBuy ? 'bg-green-500/20 border-green-500/50' : 'bg-red-500/20 border-red-500/50'
      )}
    >
      <div className={cn('p-2 rounded-full', isBuy ? 'bg-green-500/30' : 'bg-red-500/30')}>
        {isBuy ? <BiTrendingUp className="w-5 h-5 text-green-400" /> : <BiTrendingDown className="w-5 h-5 text-red-400" />}
      </div>
      <div className="flex-1 min-w-0">
        <div className={cn('text-sm font-semibold', isBuy ? 'text-green-400' : 'text-red-400')}>
          {isBuy ? 'BUY SIGNAL' : 'SELL SIGNAL'}
        </div>
        <div className="text-xs text-white/60 truncate">{signal.strategyName}</div>
        <div className="text-xs text-white/40">
          {signal.coinSymbol.toUpperCase()} • ${signal.price.toLocaleString(undefined, { maximumFractionDigits: 2 })}
        </div>
      </div>
      <button onClick={onDismiss} className="p-1 hover:bg-white/10 rounded transition-colors">
        <BiX className="w-4 h-4 text-white/40" />
      </button>
    </div>
  );
};

// ============= Mini Sparkline Chart =============

interface SparklineChartProps {
  data: OHLCPoint[];
  width?: number;
  height?: number;
  className?: string;
}

const SparklineChart: React.FC<SparklineChartProps> = ({ data, width = 120, height = 40, className }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || data.length < 2) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    // Clear
    ctx.clearRect(0, 0, width, height);

    // Calculate min/max
    const prices = data.map(d => d.close);
    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);
    const priceRange = maxPrice - minPrice || 1;

    // Determine trend color
    const isUp = data[data.length - 1].close >= data[0].close;
    const color = isUp ? '#22c55e' : '#ef4444';

    // Draw line
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;

    data.forEach((point, i) => {
      const x = (i / (data.length - 1)) * width;
      const y = height - ((point.close - minPrice) / priceRange) * (height - 4) - 2;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Fill gradient
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, isUp ? 'rgba(34, 197, 94, 0.3)' : 'rgba(239, 68, 68, 0.3)');
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = gradient;
    ctx.fill();
  }, [data, width, height]);

  return <canvas ref={canvasRef} className={className} style={{ width, height }} />;
};

// ============= Add Runner Modal =============

interface AddRunnerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (strategyId: string, coinSymbol: string, interval: BinanceInterval) => void;
  strategies: Strategy[];
}

const AddRunnerModal: React.FC<AddRunnerModalProps> = ({ isOpen, onClose, onAdd, strategies }) => {
  const { data: coinList = [], isLoading: coinsLoading } = useCoinListQuery();
  const [selectedStrategyId, setSelectedStrategyId] = useState<string | null>(null);
  const [selectedCoin, setSelectedCoin] = useState<string>('BTC');
  const [selectedInterval, setSelectedInterval] = useState<BinanceInterval>('15m');
  const [coinSearch, setCoinSearch] = useState('');

  const filteredCoins = useMemo(() => {
    const term = coinSearch.toLowerCase();
    return coinList.filter(
      (coin) => coin.name.toLowerCase().includes(term) || coin.symbol.toLowerCase().includes(term)
    ).slice(0, 50);
  }, [coinList, coinSearch]);

  const selectedCoinData = coinList.find(c => c.symbol.toLowerCase() === selectedCoin.toLowerCase());

  const handleAdd = () => {
    if (!selectedStrategyId || !selectedCoin) return;
    onAdd(selectedStrategyId, selectedCoin, selectedInterval);
    onClose();
    // Reset
    setSelectedStrategyId(null);
    setSelectedCoin('BTC');
    setSelectedInterval('15m');
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div 
        className="bg-slate-800 rounded-xl border border-white/10 p-6 w-full max-w-md max-h-[80vh] overflow-y-auto"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold text-white">Add Strategy Runner</h2>
          <button onClick={onClose} className="p-1 hover:bg-white/10 rounded">
            <BiX className="w-5 h-5 text-white/60" />
          </button>
        </div>

        {/* Strategy Selection */}
        <div className="mb-4">
          <label className="block text-sm text-white/60 mb-2">Strategy</label>
          <div className="space-y-1 max-h-40 overflow-y-auto bg-slate-700/30 rounded-lg p-2">
            {strategies.length === 0 ? (
              <div className="text-sm text-white/40 text-center py-4">No strategies available</div>
            ) : (
              strategies.map(strategy => (
                <button
                  key={strategy.id}
                  onClick={() => setSelectedStrategyId(strategy.id)}
                  className={cn(
                    'w-full flex items-center gap-2 px-3 py-2 rounded-lg transition-colors text-left',
                    selectedStrategyId === strategy.id ? 'bg-blue-500/20 border border-blue-500/50' : 'hover:bg-white/5'
                  )}
                >
                  <span className="text-sm text-white flex-1">{strategy.name}</span>
                  <span className={cn(
                    'text-xs px-1.5 py-0.5 rounded',
                    strategy.direction === 'long' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
                  )}>
                    {strategy.direction.toUpperCase()}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Coin Selection */}
        <div className="mb-4">
          <label className="block text-sm text-white/60 mb-2">Coin</label>
          <input
            type="text"
            placeholder="Search coins..."
            value={coinSearch}
            onChange={e => setCoinSearch(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-slate-700/50 text-white placeholder-white/30 rounded-lg border border-white/10 outline-none focus:border-blue-500/50 mb-2"
          />
          <div className="grid grid-cols-4 gap-1 max-h-32 overflow-y-auto bg-slate-700/30 rounded-lg p-2">
            {coinsLoading ? (
              <div className="col-span-4 flex justify-center py-4"><Loader /></div>
            ) : (
              filteredCoins.map(coin => (
                <button
                  key={coin.id}
                  onClick={() => setSelectedCoin(coin.symbol)}
                  className={cn(
                    'flex flex-col items-center gap-1 p-2 rounded-lg transition-colors',
                    selectedCoin.toLowerCase() === coin.symbol.toLowerCase() 
                      ? 'bg-blue-500/20 border border-blue-500/50' 
                      : 'hover:bg-white/5'
                  )}
                >
                  {coin.image && <img src={coin.image} alt={coin.name} className="w-6 h-6 rounded-full" />}
                  <span className="text-xs text-white/80 uppercase">{coin.symbol}</span>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Interval Selection */}
        <div className="mb-6">
          <label className="block text-sm text-white/60 mb-2">Timeframe</label>
          <div className="flex flex-wrap gap-1">
            {INTERVALS.map(interval => (
              <button
                key={interval.value}
                onClick={() => setSelectedInterval(interval.value)}
                className={cn(
                  'px-3 py-1.5 text-sm rounded-lg transition-colors',
                  selectedInterval === interval.value
                    ? 'bg-blue-500 text-white'
                    : 'bg-slate-700/50 text-white/60 hover:text-white'
                )}
              >
                {interval.label}
              </button>
            ))}
          </div>
        </div>

        {/* Summary and Add Button */}
        <div className="flex items-center justify-between pt-4 border-t border-white/10">
          <div className="text-sm text-white/60">
            {selectedStrategyId && selectedCoin && (
              <span>
                {strategies.find(s => s.id === selectedStrategyId)?.name} on {selectedCoin.toUpperCase()} {selectedInterval}
              </span>
            )}
          </div>
          <button
            onClick={handleAdd}
            disabled={!selectedStrategyId || !selectedCoin}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors',
              selectedStrategyId && selectedCoin
                ? 'bg-blue-500 text-white hover:bg-blue-600'
                : 'bg-slate-700 text-white/40 cursor-not-allowed'
            )}
          >
            <BiPlus className="w-4 h-4" />
            Add Runner
          </button>
        </div>
      </div>
    </div>
  );
};

// ============= Runner Card Component =============

interface RunnerCardProps {
  runner: RunningStrategy;
  strategy: Strategy | undefined;
  onRemove: () => void;
  onToggle: () => void;
  onExpand: () => void;
}

const RunnerCard: React.FC<RunnerCardProps> = ({ runner, strategy, onRemove, onToggle, onExpand }) => {
  const { data: coinList = [] } = useCoinListQuery();
  const runnerFn = useStrategyRunnerStoreFn();
  
  const { data: ohlcData = [], refetch, isLoading, isFetching } = useOHLCQuery(runner.coinSymbol, runner.interval);
  
  const lastCheckedCandleRef = useRef<number | null>(runner.lastCheckedCandleTimestamp);
  
  // Get coin info
  const coinInfo = useMemo(
    () => coinList.find(c => c.symbol.toLowerCase() === runner.coinSymbol.toLowerCase()),
    [coinList, runner.coinSymbol]
  );

  // Current price info
  const { currentPrice, priceChangePercent, isPositive } = useMemo(() => {
    if (!ohlcData || ohlcData.length === 0) {
      return { currentPrice: null, priceChangePercent: 0, isPositive: true };
    }
    const current = ohlcData[ohlcData.length - 1].close;
    const first = ohlcData[0].open;
    const changePercent = ((current - first) / first) * 100;
    return { currentPrice: current, priceChangePercent: changePercent, isPositive: changePercent >= 0 };
  }, [ohlcData]);

  // Countdown state
  const [countdown, setCountdown] = useState<string | null>(null);

  // Countdown timer
  useEffect(() => {
    if (!runner.isRunning || !runner.nextRefetchTime) {
      setCountdown(null);
      return;
    }

    const updateCountdown = () => {
      const remaining = Math.max(0, runner.nextRefetchTime! - Date.now());
      if (remaining <= 0) {
        // Time to refetch
        refetch().then(() => {
          runnerFn.setLastRefetchTime(runner.id, Date.now());
        });
      }
      const seconds = Math.ceil(remaining / 1000);
      const mins = Math.floor(seconds / 60);
      const secs = seconds % 60;
      setCountdown(mins > 0 ? `${mins}:${secs.toString().padStart(2, '0')}` : `${secs}s`);
    };

    updateCountdown();
    const intervalId = setInterval(updateCountdown, 1000);
    return () => clearInterval(intervalId);
  }, [runner.isRunning, runner.nextRefetchTime, runner.id, refetch, runnerFn]);

  // Execute strategy when data changes and runner is active
  useEffect(() => {
    if (!runner.isRunning || !strategy || !ohlcData || ohlcData.length < 2) return;

    const lastCandle = ohlcData[ohlcData.length - 1];
    
    // Avoid duplicate signals
    if (lastCheckedCandleRef.current === lastCandle.timestamp) return;
    lastCheckedCandleRef.current = lastCandle.timestamp;
    runnerFn.setLastCheckedCandle(runner.id, lastCandle.timestamp);

    const result = evaluateStrategyLive(strategy, ohlcData, runner.currentPosition, runner.entryPrice);

    if (result.hasSignal && result.signalType) {
      runnerFn.addSignal({
        runnerId: runner.id,
        strategyId: strategy.id,
        strategyName: strategy.name,
        coinSymbol: runner.coinSymbol,
        interval: runner.interval,
        type: result.signalType,
        timestamp: result.timestamp,
        price: result.price,
        candleTimestamp: result.candleTimestamp,
      });

      if (result.signalType === 'buy') {
        runnerFn.setPosition(runner.id, 'long', result.price, result.timestamp);
      } else {
        runnerFn.setPosition(runner.id, 'none', null, null);
      }

      // Browser notification
      if (Notification.permission === 'granted') {
        new Notification(`${result.signalType.toUpperCase()} - ${strategy.name}`, {
          body: `${runner.coinSymbol.toUpperCase()} @ $${result.price.toLocaleString()}`,
          icon: result.signalType === 'buy' ? '📈' : '📉',
        });
      }
    }
  }, [runner, strategy, ohlcData, runnerFn]);

  // Calculate PnL if in position
  const pnl = useMemo(() => {
    if (runner.currentPosition === 'none' || !runner.entryPrice || !currentPrice) return null;
    const pnlPercent = ((currentPrice - runner.entryPrice) / runner.entryPrice) * 100;
    return runner.currentPosition === 'short' ? -pnlPercent : pnlPercent;
  }, [runner.currentPosition, runner.entryPrice, currentPrice]);

  return (
    <div className={cn(
      'bg-slate-800/50 rounded-xl border overflow-hidden transition-all',
      runner.isRunning ? 'border-green-500/30' : 'border-white/10'
    )}>
      {/* Header */}
      <div className="p-3 border-b border-white/10">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            {coinInfo?.image && (
              <img src={coinInfo.image} alt={coinInfo.name} className="w-6 h-6 rounded-full" />
            )}
            <span className="font-medium text-white">{runner.coinSymbol.toUpperCase()}</span>
            <span className="text-xs text-white/40 bg-slate-700/50 px-1.5 py-0.5 rounded">{runner.interval}</span>
          </div>
          <div className="flex items-center gap-1">
            {runner.isRunning && (
              <div className="flex items-center gap-1 px-2 py-0.5 bg-green-500/20 rounded text-xs text-green-400">
                <div className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" />
                {countdown}
              </div>
            )}
            <button
              onClick={onExpand}
              className="p-1 hover:bg-white/10 rounded transition-colors"
              title="Expand"
            >
              <BiExpand className="w-4 h-4 text-white/40" />
            </button>
            <button
              onClick={onRemove}
              className="p-1 hover:bg-red-500/20 rounded transition-colors"
              title="Remove"
            >
              <BiTrash className="w-4 h-4 text-white/40 hover:text-red-400" />
            </button>
          </div>
        </div>
        
        {/* Strategy name */}
        <div className="text-xs text-white/60 truncate">
          {strategy?.name || 'Unknown Strategy'}
          {strategy && (
            <span className={cn(
              'ml-2 px-1 py-0.5 rounded text-[10px]',
              strategy.direction === 'long' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
            )}>
              {strategy.direction.toUpperCase()}
            </span>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="p-3">
        {/* Price and Chart */}
        <div className="flex items-center justify-between mb-3">
          <div>
            {currentPrice ? (
              <>
                <div className="text-lg font-bold text-white">{formatCompactPrice(currentPrice)}</div>
                <div className={cn('text-xs', isPositive ? 'text-green-400' : 'text-red-400')}>
                  {isPositive ? '+' : ''}{priceChangePercent.toFixed(2)}%
                </div>
              </>
            ) : (
              <div className="text-white/40 text-sm">Loading...</div>
            )}
          </div>
          {ohlcData.length > 0 && (
            <SparklineChart data={ohlcData.slice(-30)} width={100} height={32} />
          )}
        </div>

        {/* Position */}
        {runner.currentPosition !== 'none' && (
          <div className={cn(
            'mb-3 p-2 rounded-lg text-xs',
            runner.currentPosition === 'long' ? 'bg-green-500/10 border border-green-500/30' : 'bg-red-500/10 border border-red-500/30'
          )}>
            <div className="flex items-center justify-between">
              <span className={runner.currentPosition === 'long' ? 'text-green-400' : 'text-red-400'}>
                {runner.currentPosition.toUpperCase()} @ {formatCompactPrice(runner.entryPrice!)}
              </span>
              {pnl !== null && (
                <span className={pnl >= 0 ? 'text-green-400' : 'text-red-400'}>
                  {pnl >= 0 ? '+' : ''}{pnl.toFixed(2)}%
                </span>
              )}
            </div>
          </div>
        )}

        {/* Controls */}
        <button
          onClick={onToggle}
          className={cn(
            'w-full flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition-colors',
            runner.isRunning
              ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30'
              : 'bg-green-500/20 text-green-400 hover:bg-green-500/30'
          )}
        >
          {runner.isRunning ? (
            <>
              <BiStop className="w-4 h-4" />
              Stop
            </>
          ) : (
            <>
              <BiPlay className="w-4 h-4" />
              Start
            </>
          )}
        </button>
      </div>
    </div>
  );
};

// ============= Signals Panel =============

interface SignalsPanelProps {
  signals: RunnerSignal[];
  onDismiss: (id: string) => void;
  onClear: () => void;
}

const SignalsPanel: React.FC<SignalsPanelProps> = ({ signals, onDismiss, onClear }) => {
  const activeSignals = signals.filter(s => !s.dismissed);
  
  return (
    <div className="bg-slate-800/50 rounded-xl border border-white/10 flex flex-col h-full">
      <div className="p-3 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BiBell className="w-4 h-4 text-white/60" />
          <span className="text-sm font-medium text-white">Signals</span>
          {activeSignals.length > 0 && (
            <span className="px-1.5 py-0.5 bg-blue-500/20 text-blue-400 text-xs rounded">
              {activeSignals.length}
            </span>
          )}
        </div>
        {signals.length > 0 && (
          <button
            onClick={onClear}
            className="text-xs text-white/40 hover:text-white transition-colors"
          >
            Clear all
          </button>
        )}
      </div>
      
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {signals.length === 0 ? (
          <div className="text-center py-8 text-white/40 text-sm">
            No signals yet
          </div>
        ) : (
          signals.map(signal => (
            <div
              key={signal.id}
              className={cn(
                'flex items-center gap-2 p-2 rounded-lg border text-xs',
                signal.dismissed && 'opacity-50',
                signal.type === 'buy'
                  ? 'bg-green-500/10 border-green-500/30'
                  : 'bg-red-500/10 border-red-500/30'
              )}
            >
              <div className={cn(
                'p-1 rounded-full',
                signal.type === 'buy' ? 'bg-green-500/20' : 'bg-red-500/20'
              )}>
                {signal.type === 'buy' ? (
                  <BiTrendingUp className="w-3 h-3 text-green-400" />
                ) : (
                  <BiTrendingDown className="w-3 h-3 text-red-400" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1">
                  <span className={signal.type === 'buy' ? 'text-green-400' : 'text-red-400'}>
                    {signal.type.toUpperCase()}
                  </span>
                  <span className="text-white/40">{signal.coinSymbol.toUpperCase()}</span>
                </div>
                <div className="text-white/40 truncate">{signal.strategyName}</div>
              </div>
              <div className="text-right">
                <div className="text-white/60">{formatCompactPrice(signal.price)}</div>
                <div className="text-white/30">{new Date(signal.timestamp).toLocaleTimeString()}</div>
              </div>
              {!signal.dismissed && (
                <button
                  onClick={() => onDismiss(signal.id)}
                  className="p-0.5 hover:bg-white/10 rounded"
                >
                  <BiX className="w-3 h-3 text-white/40" />
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

// ============= Runner Expanded View =============

interface RunnerExpandedViewProps {
  runner: RunningStrategy;
  strategy: Strategy | undefined;
  onClose: () => void;
  onToggle: () => void;
  onRemove: () => void;
}

const RunnerExpandedView: React.FC<RunnerExpandedViewProps> = ({ runner, strategy, onClose, onToggle, onRemove }) => {
  const { data: coinList = [] } = useCoinListQuery();
  const runnerFn = useStrategyRunnerStoreFn();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  const { data: ohlcData = [], refetch, isLoading, isFetching } = useOHLCQuery(runner.coinSymbol, runner.interval);
  
  // Indicator state (local to expanded view)
  const [indicators, setIndicators] = useState<IndicatorConfig[]>([]);
  const [isIndicatorMenuOpen, setIsIndicatorMenuOpen] = useState(false);

  // Get coin info
  const coinInfo = useMemo(
    () => coinList.find(c => c.symbol.toLowerCase() === runner.coinSymbol.toLowerCase()),
    [coinList, runner.coinSymbol]
  );

  // Current price info
  const { currentPrice, priceChangePercent, isPositive } = useMemo(() => {
    if (!ohlcData || ohlcData.length === 0) {
      return { currentPrice: null, priceChangePercent: 0, isPositive: true };
    }
    const current = ohlcData[ohlcData.length - 1].close;
    const first = ohlcData[0].open;
    const changePercent = ((current - first) / first) * 100;
    return { currentPrice: current, priceChangePercent: changePercent, isPositive: changePercent >= 0 };
  }, [ohlcData]);

  // Countdown state
  const [countdown, setCountdown] = useState<string | null>(null);

  useEffect(() => {
    if (!runner.isRunning || !runner.nextRefetchTime) {
      setCountdown(null);
      return;
    }

    const updateCountdown = () => {
      const remaining = Math.max(0, runner.nextRefetchTime! - Date.now());
      if (remaining <= 0) {
        refetch().then(() => {
          runnerFn.setLastRefetchTime(runner.id, Date.now());
        });
      }
      const seconds = Math.ceil(remaining / 1000);
      const mins = Math.floor(seconds / 60);
      const secs = seconds % 60;
      setCountdown(mins > 0 ? `${mins}:${secs.toString().padStart(2, '0')}` : `${secs}s`);
    };

    updateCountdown();
    const intervalId = setInterval(updateCountdown, 1000);
    return () => clearInterval(intervalId);
  }, [runner.isRunning, runner.nextRefetchTime, runner.id, refetch, runnerFn]);

  // Calculate PnL
  const pnl = useMemo(() => {
    if (runner.currentPosition === 'none' || !runner.entryPrice || !currentPrice) return null;
    const pnlPercent = ((currentPrice - runner.entryPrice) / runner.entryPrice) * 100;
    return runner.currentPosition === 'short' ? -pnlPercent : pnlPercent;
  }, [runner.currentPosition, runner.entryPrice, currentPrice]);

  // Historical trades from backtest
  const historicalBacktest = useMemo(() => {
    if (!strategy || !ohlcData || ohlcData.length < 10) return null;
    try {
      return runBacktest(strategy, ohlcData);
    } catch (error) {
      console.error('Backtest failed:', error);
      return null;
    }
  }, [strategy, ohlcData]);

  const historicalTrades = useMemo(() => {
    if (!historicalBacktest) return [];
    return historicalBacktest.trades.filter(t => t.status !== 'open' || t.exitPrice !== undefined);
  }, [historicalBacktest]);

  // Calculate indicator results
  const indicatorResults = useMemo(() => {
    if (!ohlcData || ohlcData.length === 0) return [];
    return indicators.map((config) => calculateIndicator(ohlcData, config));
  }, [ohlcData, indicators]);

  // Indicator management
  const addIndicator = useCallback((type: IndicatorType) => {
    const defaults = INDICATOR_DEFAULTS[type];
    const usedColors = indicators.map((i) => i.color);
    const newIndicator: IndicatorConfig = {
      id: `${type}-${Date.now()}`,
      type,
      params: { ...defaults.params },
      color: getNextColor(usedColors),
      visible: true,
    };
    setIndicators((prev) => [...prev, newIndicator]);
    setIsIndicatorMenuOpen(false);
  }, [indicators]);

  const removeIndicator = useCallback((id: string) => {
    setIndicators((prev) => prev.filter((i) => i.id !== id));
  }, []);

  const toggleIndicatorVisibility = useCallback((id: string) => {
    setIndicators((prev) => prev.map((i) => i.id === id ? { ...i, visible: !i.visible } : i));
  }, []);

  const updateIndicatorParams = useCallback((id: string, params: Record<string, number>) => {
    setIndicators((prev) => prev.map((i) => i.id === id ? { ...i, params: { ...i.params, ...params } } : i));
  }, []);

  const updateIndicatorColor = useCallback((id: string, color: string) => {
    setIndicators((prev) => prev.map((i) => i.id === id ? { ...i, color } : i));
  }, []);

  const clearAllIndicators = useCallback(() => {
    setIndicators([]);
  }, []);

  // Chart view state for zoom/pan
  const [viewState, setViewState] = useState<ChartViewState>({
    visibleStartIndex: 0,
    visibleEndIndex: 0,
    candleWidth: DEFAULT_CANDLE_WIDTH,
  });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState<{ x: number; startIndex: number } | null>(null);

  // Initialize and update view state when data changes
  useEffect(() => {
    if (ohlcData.length > 0) {
      const candlesVisible = Math.floor(600 / (viewState.candleWidth + viewState.candleWidth * 0.3));
      const visibleCount = Math.max(MIN_VISIBLE_CANDLES, Math.min(candlesVisible, ohlcData.length));
      setViewState((prev) => ({
        ...prev,
        visibleStartIndex: Math.max(0, ohlcData.length - visibleCount),
        visibleEndIndex: ohlcData.length - 1,
      }));
    }
  }, [ohlcData.length]);

  // Zoom handlers
  const handleZoomIn = useCallback(() => {
    setViewState((prev) => {
      const newWidth = Math.min(MAX_CANDLE_WIDTH, prev.candleWidth * 1.3);
      const candlesVisible = Math.floor(600 / (newWidth + newWidth * 0.3));
      const visibleCount = Math.max(MIN_VISIBLE_CANDLES, Math.min(candlesVisible, ohlcData.length));
      const center = Math.floor((prev.visibleStartIndex + prev.visibleEndIndex) / 2);
      const newStart = Math.max(0, center - Math.floor(visibleCount / 2));
      const newEnd = Math.min(ohlcData.length - 1, newStart + visibleCount - 1);
      return { candleWidth: newWidth, visibleStartIndex: newStart, visibleEndIndex: newEnd };
    });
  }, [ohlcData.length]);

  const handleZoomOut = useCallback(() => {
    setViewState((prev) => {
      const newWidth = Math.max(MIN_CANDLE_WIDTH, prev.candleWidth / 1.3);
      const candlesVisible = Math.floor(600 / (newWidth + newWidth * 0.3));
      const visibleCount = Math.max(MIN_VISIBLE_CANDLES, Math.min(candlesVisible, ohlcData.length));
      const center = Math.floor((prev.visibleStartIndex + prev.visibleEndIndex) / 2);
      const newStart = Math.max(0, center - Math.floor(visibleCount / 2));
      const newEnd = Math.min(ohlcData.length - 1, newStart + visibleCount - 1);
      return { candleWidth: newWidth, visibleStartIndex: newStart, visibleEndIndex: newEnd };
    });
  }, [ohlcData.length]);

  const handleReset = useCallback(() => {
    const candlesVisible = Math.floor(600 / (DEFAULT_CANDLE_WIDTH + DEFAULT_CANDLE_WIDTH * 0.3));
    const visibleCount = Math.max(MIN_VISIBLE_CANDLES, Math.min(candlesVisible, ohlcData.length));
    setViewState({
      candleWidth: DEFAULT_CANDLE_WIDTH,
      visibleStartIndex: Math.max(0, ohlcData.length - visibleCount),
      visibleEndIndex: ohlcData.length - 1,
    });
  }, [ohlcData.length]);

  // Mouse event handlers for pan
  const handleMouseDown = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX, startIndex: viewState.visibleStartIndex });
  }, [viewState.visibleStartIndex]);

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDragging || !dragStart) return;
    const dx = dragStart.x - e.clientX;
    const candleStep = viewState.candleWidth + viewState.candleWidth * 0.3;
    const indexDelta = Math.round(dx / candleStep);
    const visibleCount = viewState.visibleEndIndex - viewState.visibleStartIndex + 1;
    const newStart = Math.max(0, Math.min(ohlcData.length - visibleCount, dragStart.startIndex + indexDelta));
    const newEnd = newStart + visibleCount - 1;
    if (newStart !== viewState.visibleStartIndex) {
      setViewState((prev) => ({ ...prev, visibleStartIndex: newStart, visibleEndIndex: newEnd }));
    }
  }, [isDragging, dragStart, viewState, ohlcData.length]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
    setDragStart(null);
  }, []);

  const handleWheel = useCallback((e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (e.deltaY < 0) {
      handleZoomIn();
    } else {
      handleZoomOut();
    }
  }, [handleZoomIn, handleZoomOut]);

  // Draw candlestick chart with trades and indicators
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || ohlcData.length < 2) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const width = rect.width;
    const height = rect.height;

    // Check for panel indicators (RSI, MACD, ADX)
    const overlayIndicators = indicatorResults.filter((r) => r.isOverlay && r.config.visible);
    const panelIndicators = indicatorResults.filter((r) => !r.isOverlay && r.config.visible);
    const panelHeight = panelIndicators.length > 0 ? 80 : 0;
    const mainChartHeight = height - panelHeight;

    const padding = { top: 20, right: 70, bottom: 30, left: 10 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = mainChartHeight - padding.top - padding.bottom;

    // Clear
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, width, height);

    // Use viewState for visible data
    const { visibleStartIndex, visibleEndIndex, candleWidth } = viewState;
    const visibleData = ohlcData.slice(visibleStartIndex, visibleEndIndex + 1);
    
    if (visibleData.length === 0) return;

    const gap = Math.max(1, candleWidth * 0.3);
    const totalCandleWidth = candleWidth + gap;

    // Price range including overlay indicators
    const prices = visibleData.flatMap(c => [c.high, c.low]);
    overlayIndicators.forEach((indicator) => {
      const visibleValues = indicator.values.slice(visibleStartIndex, visibleEndIndex + 1);
      visibleValues.forEach((v) => {
        if (v.value !== null) prices.push(v.value);
        if (v.upper !== undefined && v.upper !== null) prices.push(v.upper);
        if (v.lower !== undefined && v.lower !== null) prices.push(v.lower);
      });
    });
    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);
    const priceRange = maxPrice - minPrice || 1;
    const pricePadding = priceRange * 0.05;
    const paddedMin = minPrice - pricePadding;
    const paddedMax = maxPrice + pricePadding;
    const paddedRange = paddedMax - paddedMin;

    const getX = (i: number) => padding.left + (i - visibleStartIndex) * totalCandleWidth + candleWidth / 2;
    const getY = (price: number) => padding.top + chartHeight - ((price - paddedMin) / paddedRange) * chartHeight;

    // Grid lines and price labels
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1;
    const gridLines = 6;
    Array.from({ length: gridLines }).forEach((_, i) => {
      const y = padding.top + (chartHeight / (gridLines - 1)) * i;
      ctx.beginPath();
      ctx.moveTo(padding.left, y);
      ctx.lineTo(width - padding.right, y);
      ctx.stroke();

      const price = paddedMax - (paddedRange / (gridLines - 1)) * i;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.font = '10px system-ui';
      ctx.textAlign = 'left';
      ctx.fillText(formatPrice(price), width - padding.right + 8, y + 3);
    });

    // Draw time labels on X axis
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.font = '10px system-ui';
    ctx.textAlign = 'center';
    const labelInterval = Math.max(1, Math.floor(visibleData.length / 8));
    visibleData.forEach((candle, i) => {
      if (i % labelInterval === 0 || i === visibleData.length - 1) {
        const actualIndex = visibleStartIndex + i;
        const x = getX(actualIndex);
        const label = formatDate(candle.timestamp, runner.interval);
        ctx.fillText(label, x, mainChartHeight - 5);
      }
    });

    // Draw overlay indicators BEFORE candlesticks
    overlayIndicators.forEach((indicator) => {
      const values = indicator.values;
      const color = indicator.config.color;
      
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([]);
      
      // Draw main line
      ctx.beginPath();
      let started = false;
      for (let i = visibleStartIndex; i <= visibleEndIndex; i++) {
        const value = values[i];
        if (value && value.value !== null) {
          const x = getX(i);
          const y = getY(value.value);
          if (!started) { ctx.moveTo(x, y); started = true; } else { ctx.lineTo(x, y); }
        }
      }
      ctx.stroke();
      
      // Upper/lower bands (Bollinger)
      if (values[0]?.upper !== undefined) {
        ctx.globalAlpha = 0.5;
        ['upper', 'lower'].forEach((band) => {
          ctx.beginPath();
          started = false;
          for (let i = visibleStartIndex; i <= visibleEndIndex; i++) {
            const value = values[i];
            const bandValue = band === 'upper' ? value?.upper : value?.lower;
            if (bandValue !== undefined && bandValue !== null) {
              const x = getX(i);
              const y = getY(bandValue);
              if (!started) { ctx.moveTo(x, y); started = true; } else { ctx.lineTo(x, y); }
            }
          }
          ctx.stroke();
        });
        ctx.globalAlpha = 1;
      }
      
      // Supertrend coloring
      if (values[0]?.direction !== undefined) {
        ctx.lineWidth = 2;
        let currentDirection = values[visibleStartIndex]?.direction;
        ctx.beginPath();
        started = false;
        for (let i = visibleStartIndex; i <= visibleEndIndex; i++) {
          const value = values[i];
          if (value && value.value !== null) {
            const x = getX(i);
            const y = getY(value.value);
            if (value.direction !== currentDirection) {
              ctx.stroke();
              ctx.strokeStyle = value.direction === 'up' ? '#22c55e' : '#ef4444';
              ctx.beginPath();
              ctx.moveTo(x, y);
              currentDirection = value.direction;
            } else {
              if (!started) {
                ctx.strokeStyle = currentDirection === 'up' ? '#22c55e' : '#ef4444';
                ctx.moveTo(x, y);
                started = true;
              } else {
                ctx.lineTo(x, y);
              }
            }
          }
        }
        ctx.stroke();
      }
    });

    // Candlesticks
    visibleData.forEach((candle, i) => {
      const actualIndex = visibleStartIndex + i;
      const x = getX(actualIndex);
      const isGreen = candle.close >= candle.open;
      const color = isGreen ? '#22c55e' : '#ef4444';

      // Wick
      ctx.beginPath();
      ctx.moveTo(x, getY(candle.high));
      ctx.lineTo(x, getY(candle.low));
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.stroke();

      // Body
      const bodyTop = getY(Math.max(candle.open, candle.close));
      const bodyBottom = getY(Math.min(candle.open, candle.close));
      const bodyHeight = Math.max(1, bodyBottom - bodyTop);
      ctx.fillStyle = color;
      ctx.fillRect(x - candleWidth / 2, bodyTop, candleWidth, bodyHeight);
    });

    // Draw historical trades (entry/exit markers with connecting lines and PnL)
    if (historicalTrades && historicalTrades.length > 0) {
      historicalTrades.forEach((trade) => {
        // Draw entry marker
        if (trade.entryIndex >= visibleStartIndex && trade.entryIndex <= visibleEndIndex) {
          const entryX = getX(trade.entryIndex);
          const entryY = getY(trade.entryPrice);
          const isLong = trade.direction === 'long';
          const entryColor = isLong ? '#00d4ff' : '#ff9500';
          
          // White outline triangle
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          if (isLong) {
            ctx.moveTo(entryX, entryY + 6);
            ctx.lineTo(entryX - 8, entryY + 18);
            ctx.lineTo(entryX + 8, entryY + 18);
          } else {
            ctx.moveTo(entryX, entryY - 6);
            ctx.lineTo(entryX - 8, entryY - 18);
            ctx.lineTo(entryX + 8, entryY - 18);
          }
          ctx.closePath();
          ctx.fill();
          
          // Colored triangle
          ctx.fillStyle = entryColor;
          ctx.beginPath();
          if (isLong) {
            ctx.moveTo(entryX, entryY + 8);
            ctx.lineTo(entryX - 6, entryY + 16);
            ctx.lineTo(entryX + 6, entryY + 16);
          } else {
            ctx.moveTo(entryX, entryY - 8);
            ctx.lineTo(entryX - 6, entryY - 16);
            ctx.lineTo(entryX + 6, entryY - 16);
          }
          ctx.closePath();
          ctx.fill();
          
          // Entry label
          const labelY = isLong ? entryY + 28 : entryY - 22;
          const labelText = isLong ? 'BUY' : 'SELL';
          ctx.font = 'bold 9px system-ui';
          const textWidth = ctx.measureText(labelText).width;
          ctx.fillStyle = entryColor;
          ctx.beginPath();
          ctx.roundRect(entryX - textWidth / 2 - 4, labelY - 8, textWidth + 8, 12, 3);
          ctx.fill();
          ctx.fillStyle = '#000000';
          ctx.textAlign = 'center';
          ctx.fillText(labelText, entryX, labelY);
        }
        
        // Draw exit marker
        if (trade.exitIndex !== undefined && trade.exitPrice !== undefined && 
            trade.exitIndex >= visibleStartIndex && trade.exitIndex <= visibleEndIndex) {
          const exitX = getX(trade.exitIndex);
          const exitY = getY(trade.exitPrice);
          const isProfitable = (trade.pnlPercent ?? 0) >= 0;
          const exitColor = isProfitable ? '#00d4ff' : '#ff6b9d';
          
          // White outline circle
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(exitX, exitY, 7, 0, Math.PI * 2);
          ctx.fill();
          
          // Exit circle
          ctx.fillStyle = exitColor;
          ctx.beginPath();
          ctx.arc(exitX, exitY, 5, 0, Math.PI * 2);
          ctx.fill();
          
          // Cross inside
          ctx.strokeStyle = '#000000';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(exitX - 3, exitY - 3);
          ctx.lineTo(exitX + 3, exitY + 3);
          ctx.moveTo(exitX + 3, exitY - 3);
          ctx.lineTo(exitX - 3, exitY + 3);
          ctx.stroke();
          
          // Connecting line
          if (trade.entryIndex >= visibleStartIndex && trade.entryIndex <= visibleEndIndex) {
            const lineEntryX = getX(trade.entryIndex);
            const lineEntryY = getY(trade.entryPrice);
            ctx.strokeStyle = isProfitable ? 'rgba(0, 212, 255, 0.6)' : 'rgba(255, 107, 157, 0.6)';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([4, 2]);
            ctx.beginPath();
            ctx.moveTo(lineEntryX, lineEntryY);
            ctx.lineTo(exitX, exitY);
            ctx.stroke();
            ctx.setLineDash([]);
          }
          
          // PnL label
          if (trade.pnlPercent !== undefined) {
            const pnlText = `${isProfitable ? '+' : ''}${trade.pnlPercent.toFixed(1)}%`;
            ctx.font = 'bold 9px system-ui';
            const pnlWidth = ctx.measureText(pnlText).width;
            ctx.fillStyle = exitColor;
            ctx.beginPath();
            ctx.roundRect(exitX - pnlWidth / 2 - 4, exitY - 22, pnlWidth + 8, 12, 3);
            ctx.fill();
            ctx.fillStyle = '#000000';
            ctx.textAlign = 'center';
            ctx.fillText(pnlText, exitX, exitY - 14);
          }
        }
      });
    }

    // Draw current position line
    if (runner.currentPosition !== 'none' && runner.entryPrice) {
      const entryY = getY(runner.entryPrice);
      const posColor = runner.currentPosition === 'long' ? '#00d4ff' : '#ff9500';
      
      ctx.strokeStyle = posColor;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(padding.left, entryY);
      ctx.lineTo(width - padding.right, entryY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Entry label on right
      ctx.fillStyle = posColor;
      ctx.fillRect(width - padding.right + 2, entryY - 8, padding.right - 4, 16);
      ctx.fillStyle = '#000';
      ctx.font = 'bold 9px system-ui';
      ctx.textAlign = 'left';
      ctx.fillText(formatCompactPrice(runner.entryPrice), width - padding.right + 5, entryY + 3);
    }

    // Draw panel indicators (RSI, MACD, ADX)
    if (panelIndicators.length > 0 && panelHeight > 0) {
      const panelTop = mainChartHeight;
      const panelPadding = { top: 15, bottom: 5 };
      const panelChartHeight = panelHeight - panelPadding.top - panelPadding.bottom;
      
      // Panel separator
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, panelTop);
      ctx.lineTo(width, panelTop);
      ctx.stroke();
      
      panelIndicators.forEach((indicator) => {
        const values = indicator.values;
        const color = indicator.config.color;
        const type = indicator.config.type;
        
        let panelMin = 0;
        let panelMax = 100;
        
        if (type === 'rsi') {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
          ctx.setLineDash([4, 4]);
          [30, 70].forEach((level) => {
            const y = panelTop + panelPadding.top + panelChartHeight - ((level - panelMin) / (panelMax - panelMin)) * panelChartHeight;
            ctx.beginPath();
            ctx.moveTo(padding.left, y);
            ctx.lineTo(width - padding.right, y);
            ctx.stroke();
          });
          ctx.setLineDash([]);
        } else if (type === 'macd') {
          const visibleValues = values.slice(visibleStartIndex, visibleEndIndex + 1);
          const allValues = visibleValues.flatMap((v) => [v.value, v.signal, v.histogram].filter((x) => x !== null)) as number[];
          if (allValues.length > 0) {
            panelMin = Math.min(...allValues);
            panelMax = Math.max(...allValues);
            const range = panelMax - panelMin || 1;
            panelMin -= range * 0.1;
            panelMax += range * 0.1;
          }
        } else if (type === 'adx') {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
          ctx.setLineDash([4, 4]);
          [20, 40].forEach((level) => {
            const y = panelTop + panelPadding.top + panelChartHeight - ((level - panelMin) / (panelMax - panelMin)) * panelChartHeight;
            ctx.beginPath();
            ctx.moveTo(padding.left, y);
            ctx.lineTo(width - padding.right, y);
            ctx.stroke();
          });
          ctx.setLineDash([]);
        }
        
        const getPanelY = (val: number) => panelTop + panelPadding.top + panelChartHeight - ((val - panelMin) / (panelMax - panelMin)) * panelChartHeight;
        
        // Draw main line
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([]);
        ctx.beginPath();
        let started = false;
        for (let i = visibleStartIndex; i <= visibleEndIndex; i++) {
          const value = values[i];
          if (value && value.value !== null) {
            const x = getX(i);
            const y = getPanelY(value.value);
            if (!started) { ctx.moveTo(x, y); started = true; } else { ctx.lineTo(x, y); }
          }
        }
        ctx.stroke();
        
        // MACD signal line and histogram
        if (type === 'macd') {
          // Signal line
          ctx.strokeStyle = '#ff9500';
          ctx.beginPath();
          started = false;
          for (let i = visibleStartIndex; i <= visibleEndIndex; i++) {
            const value = values[i];
            if (value && value.signal !== undefined && value.signal !== null) {
              const x = getX(i);
              const y = getPanelY(value.signal);
              if (!started) { ctx.moveTo(x, y); started = true; } else { ctx.lineTo(x, y); }
            }
          }
          ctx.stroke();
          
          // Histogram
          const zeroY = getPanelY(0);
          for (let i = visibleStartIndex; i <= visibleEndIndex; i++) {
            const value = values[i];
            if (value && value.histogram !== undefined && value.histogram !== null) {
              const x = getX(i);
              const histY = getPanelY(value.histogram);
              ctx.fillStyle = value.histogram >= 0 ? 'rgba(34, 197, 94, 0.5)' : 'rgba(239, 68, 68, 0.5)';
              const barWidth = candleWidth * 0.8;
              ctx.fillRect(x - barWidth / 2, Math.min(zeroY, histY), barWidth, Math.abs(histY - zeroY));
            }
          }
        }
      });
    }

  }, [ohlcData, runner.currentPosition, runner.entryPrice, runner.interval, historicalTrades, indicatorResults, viewState]);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/95 flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-white/10">
        <div className="flex items-center gap-4">
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/10 rounded-lg transition-colors"
          >
            <BiCollapse className="w-5 h-5 text-white/60" />
          </button>
          <div className="flex items-center gap-3">
            {coinInfo?.image && (
              <img src={coinInfo.image} alt={coinInfo.name} className="w-10 h-10 rounded-full" />
            )}
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl font-bold text-white">{runner.coinSymbol.toUpperCase()}</span>
                <span className="text-sm text-white/40 bg-slate-700/50 px-2 py-0.5 rounded">{runner.interval}</span>
                {runner.isRunning && (
                  <div className="flex items-center gap-1 px-2 py-0.5 bg-green-500/20 rounded text-xs text-green-400">
                    <div className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" />
                    {countdown}
                  </div>
                )}
              </div>
              <div className="text-sm text-white/60">
                {strategy?.name || 'Unknown Strategy'}
                {strategy && (
                  <span className={cn(
                    'ml-2 px-1.5 py-0.5 rounded text-xs',
                    strategy.direction === 'long' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
                  )}>
                    {strategy.direction.toUpperCase()}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {/* Price display */}
          {currentPrice && (
            <div className="text-right">
              <div className="text-2xl font-bold text-white">{formatPrice(currentPrice)}</div>
              <div className={cn('text-sm', isPositive ? 'text-green-400' : 'text-red-400')}>
                {isPositive ? '+' : ''}{priceChangePercent.toFixed(2)}%
              </div>
            </div>
          )}

          {/* Controls */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => refetch()}
              disabled={isFetching}
              className="flex items-center gap-1.5 px-3 py-2 bg-slate-700/50 hover:bg-slate-700 rounded-lg text-sm text-white/80 transition-colors disabled:opacity-50"
            >
              <BiRefresh className={cn('w-4 h-4', isFetching && 'animate-spin')} />
              Refresh
            </button>
            <button
              onClick={onToggle}
              className={cn(
                'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors',
                runner.isRunning
                  ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30'
                  : 'bg-green-500/20 text-green-400 hover:bg-green-500/30'
              )}
            >
              {runner.isRunning ? (
                <>
                  <BiStop className="w-4 h-4" />
                  Stop
                </>
              ) : (
                <>
                  <BiPlay className="w-4 h-4" />
                  Start
                </>
              )}
            </button>
            <button
              onClick={onRemove}
              className="flex items-center gap-1.5 px-3 py-2 bg-red-500/20 hover:bg-red-500/30 rounded-lg text-sm text-red-400 transition-colors"
            >
              <BiTrash className="w-4 h-4" />
              Remove
            </button>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 flex gap-4 p-4 min-h-0">
        {/* Chart with indicator sidebar */}
        <div className="flex-1 bg-slate-800/50 rounded-xl border border-white/10 flex overflow-hidden min-w-0">
          {/* Left Sidebar - Indicator Panel */}
          <div className="w-48 flex-shrink-0 border-r border-white/10 p-3 flex flex-col">
            <div className="flex flex-col gap-2 flex-1 overflow-y-auto">
              {/* Header */}
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-white/60">Indicators</span>
                <div className="flex items-center gap-1">
                  {indicators.length > 0 && (
                    <button
                      type="button"
                      onClick={clearAllIndicators}
                      className="p-1 text-white/40 hover:text-red-400 transition-colors"
                      title="Clear All"
                    >
                      <BiTrash size={14} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); setIsIndicatorMenuOpen(!isIndicatorMenuOpen); }}
                    className={cn(
                      'p-1 rounded transition-colors',
                      isIndicatorMenuOpen ? 'bg-blue-500 text-white' : 'text-white/60 hover:text-white hover:bg-white/10'
                    )}
                    title="Add Indicator"
                  >
                    <BiPlus size={16} />
                  </button>
                </div>
              </div>

              {/* Add indicator menu */}
              {isIndicatorMenuOpen && (
                <div className="bg-slate-700/50 rounded-lg border border-white/10 overflow-hidden">
                  {INDICATOR_LIST.map((item) => (
                    <button
                      key={item.type}
                      type="button"
                      onClick={() => addIndicator(item.type)}
                      className="w-full flex items-center gap-2 px-3 py-2 hover:bg-white/5 transition-colors text-left"
                    >
                      <div 
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: INDICATOR_DEFAULTS[item.type].color }}
                      />
                      <div className="flex-1">
                        <div className="text-xs font-medium text-white">{item.label}</div>
                        <div className="text-[10px] text-white/40">{item.description}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {/* Active indicators */}
              {indicators.length > 0 && (
                <div className="space-y-1">
                  {indicators.map((indicator) => (
                    <ExpandedIndicatorItem
                      key={indicator.id}
                      indicator={indicator}
                      onUpdate={updateIndicatorParams}
                      onUpdateColor={updateIndicatorColor}
                      onToggleVisibility={toggleIndicatorVisibility}
                      onRemove={removeIndicator}
                    />
                  ))}
                </div>
              )}
              
              {/* Empty state */}
              {indicators.length === 0 && !isIndicatorMenuOpen && (
                <div className="text-[10px] text-white/30 text-center py-2">
                  Click + to add indicators
                </div>
              )}
            </div>
          </div>

          {/* Chart Area */}
          <div className="flex-1 flex flex-col min-w-0">
            {/* Position display */}
            {runner.currentPosition !== 'none' && (
              <div className={cn(
                'mx-4 mt-4 p-3 rounded-lg',
                runner.currentPosition === 'long' ? 'bg-green-500/10 border border-green-500/30' : 'bg-red-500/10 border border-red-500/30'
              )}>
                <div className="flex items-center justify-between">
                  <div>
                    <span className={cn('font-medium', runner.currentPosition === 'long' ? 'text-green-400' : 'text-red-400')}>
                      {runner.currentPosition.toUpperCase()} POSITION
                    </span>
                    <span className="text-white/60 ml-2">
                      Entry: {formatPrice(runner.entryPrice!)}
                    </span>
                  </div>
                  {pnl !== null && (
                    <span className={cn('text-lg font-bold', pnl >= 0 ? 'text-green-400' : 'text-red-400')}>
                      {pnl >= 0 ? '+' : ''}{pnl.toFixed(2)}%
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Backtest stats */}
            {historicalBacktest?.stats && (
              <div className="mx-4 mt-2 flex gap-4 text-xs">
                <div className="px-2 py-1 bg-slate-700/30 rounded">
                  <span className="text-white/40">Trades:</span>
                  <span className="text-white ml-1">{historicalBacktest.stats.totalTrades}</span>
                </div>
                <div className="px-2 py-1 bg-slate-700/30 rounded">
                  <span className="text-white/40">Win Rate:</span>
                  <span className={cn('ml-1', historicalBacktest.stats.winRate >= 50 ? 'text-green-400' : 'text-red-400')}>
                    {historicalBacktest.stats.winRate.toFixed(1)}%
                  </span>
                </div>
                <div className="px-2 py-1 bg-slate-700/30 rounded">
                  <span className="text-white/40">Total PnL:</span>
                  <span className={cn('ml-1', historicalBacktest.stats.totalPnlPercent >= 0 ? 'text-green-400' : 'text-red-400')}>
                    {historicalBacktest.stats.totalPnlPercent >= 0 ? '+' : ''}{historicalBacktest.stats.totalPnlPercent.toFixed(2)}%
                  </span>
                </div>
              </div>
            )}

            {/* Canvas chart with zoom controls */}
            <div className="flex-1 p-4 min-h-0 relative">
              {isLoading ? (
                <div className="h-full flex items-center justify-center">
                  <Loader />
                </div>
              ) : (
                <>
                  <canvas
                    ref={canvasRef}
                    className="w-full h-full cursor-grab active:cursor-grabbing"
                    style={{ width: '100%', height: '100%' }}
                    onMouseDown={handleMouseDown}
                    onMouseMove={handleMouseMove}
                    onMouseUp={handleMouseUp}
                    onMouseLeave={handleMouseUp}
                    onWheel={handleWheel}
                  />
                  {/* Zoom controls */}
                  <div className="absolute top-2 right-2 flex items-center gap-1 bg-slate-800/80 rounded-lg p-1">
                    <button
                      type="button"
                      onClick={handleZoomIn}
                      className="p-1.5 hover:bg-white/10 rounded transition-colors text-white/60 hover:text-white"
                      title="Zoom In"
                    >
                      <BiZoomIn size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={handleZoomOut}
                      className="p-1.5 hover:bg-white/10 rounded transition-colors text-white/60 hover:text-white"
                      title="Zoom Out"
                    >
                      <BiZoomOut size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={handleReset}
                      className="p-1.5 hover:bg-white/10 rounded transition-colors text-white/60 hover:text-white"
                      title="Reset View"
                    >
                      <BiReset size={16} />
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Signals for this runner */}
        <div className="w-80 flex-shrink-0 bg-slate-800/50 rounded-xl border border-white/10 flex flex-col">
          <div className="p-3 border-b border-white/10">
            <span className="text-sm font-medium text-white">Signals for this runner</span>
          </div>
          <RunnerSignalsList runnerId={runner.id} />
        </div>
      </div>
    </div>
  );
};

// Indicator item for expanded view (local state version)
interface ExpandedIndicatorItemProps {
  indicator: IndicatorConfig;
  onUpdate: (id: string, params: Record<string, number>) => void;
  onUpdateColor: (id: string, color: string) => void;
  onToggleVisibility: (id: string) => void;
  onRemove: (id: string) => void;
}

const ExpandedIndicatorItem: React.FC<ExpandedIndicatorItemProps> = ({
  indicator,
  onUpdate,
  onUpdateColor,
  onToggleVisibility,
  onRemove,
}) => {
  const [showSettings, setShowSettings] = useState(false);
  const defaults = INDICATOR_DEFAULTS[indicator.type];

  return (
    <div className="bg-slate-700/30 rounded-lg overflow-hidden">
      <div className="flex items-center gap-2 px-2 py-1.5">
        <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: indicator.color }} />
        <span className="text-xs font-medium text-white flex-1 truncate">
          {defaults.label}
          <span className="text-white/40 ml-1">({Object.values(indicator.params).join(', ')})</span>
        </span>
        <button type="button" onClick={() => onToggleVisibility(indicator.id)} className="p-1 text-white/40 hover:text-white transition-colors">
          {indicator.visible ? <BiShow size={14} /> : <BiHide size={14} />}
        </button>
        <button type="button" onClick={() => setShowSettings(!showSettings)} className={cn('p-1 transition-colors', showSettings ? 'text-blue-400' : 'text-white/40 hover:text-white')}>
          <BiCog size={14} />
        </button>
        <button type="button" onClick={() => onRemove(indicator.id)} className="p-1 text-white/40 hover:text-red-400 transition-colors">
          <BiX size={14} />
        </button>
      </div>
      {showSettings && (
        <div className="px-2 pb-2 pt-1 border-t border-white/5 space-y-2">
          {Object.entries(indicator.params).map(([key, value]) => (
            <div key={key} className="flex items-center gap-2">
              <label className="text-[10px] text-white/50 w-16 capitalize">{key}</label>
              <input
                type="number"
                value={value}
                onChange={(e) => onUpdate(indicator.id, { [key]: Number(e.target.value) })}
                className="flex-1 px-2 py-0.5 text-xs bg-slate-600/50 text-white rounded border border-white/10 focus:border-blue-500/50 outline-none"
                min={1}
              />
            </div>
          ))}
          <div className="flex items-center gap-2">
            <label className="text-[10px] text-white/50 w-16">Color</label>
            <div className="flex gap-1 flex-wrap">
              {INDICATOR_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => onUpdateColor(indicator.id, color)}
                  className={cn('w-4 h-4 rounded-full transition-transform', indicator.color === color && 'ring-2 ring-white ring-offset-1 ring-offset-slate-800')}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Helper component for runner-specific signals
const RunnerSignalsList: React.FC<{ runnerId: string }> = ({ runnerId }) => {
  const { signals } = useStrategyRunnerStore();
  const storeFn = useStrategyRunnerStoreFn();
  
  const runnerSignals = useMemo(() => 
    signals.filter(s => s.runnerId === runnerId),
    [signals, runnerId]
  );

  return (
    <div className="flex-1 overflow-y-auto p-3 space-y-2">
      {runnerSignals.length === 0 ? (
        <div className="text-center py-8 text-white/40 text-sm">
          No signals yet
        </div>
      ) : (
        runnerSignals.map(signal => (
          <div
            key={signal.id}
            className={cn(
              'flex items-center gap-2 p-2 rounded-lg border text-xs',
              signal.dismissed && 'opacity-50',
              signal.type === 'buy'
                ? 'bg-green-500/10 border-green-500/30'
                : 'bg-red-500/10 border-red-500/30'
            )}
          >
            <div className={cn(
              'p-1 rounded-full',
              signal.type === 'buy' ? 'bg-green-500/20' : 'bg-red-500/20'
            )}>
              {signal.type === 'buy' ? (
                <BiTrendingUp className="w-3 h-3 text-green-400" />
              ) : (
                <BiTrendingDown className="w-3 h-3 text-red-400" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <span className={signal.type === 'buy' ? 'text-green-400' : 'text-red-400'}>
                {signal.type.toUpperCase()}
              </span>
              <div className="text-white/40">{formatCompactPrice(signal.price)}</div>
            </div>
            <div className="text-white/30 text-right">
              {new Date(signal.timestamp).toLocaleTimeString()}
            </div>
            {!signal.dismissed && (
              <button
                onClick={() => storeFn.dismissSignal(signal.id)}
                className="p-0.5 hover:bg-white/10 rounded"
              >
                <BiX className="w-3 h-3 text-white/40" />
              </button>
            )}
          </div>
        ))
      )}
    </div>
  );
};

// ============= Main Component =============

// ============= Mode Type =============

type RunnerMode = 'signals' | 'grid' | 'customGrid';

export const StrategyRunner: React.FC = () => {
  const { strategies } = useTradingStrategyStore();
  const store = useStrategyRunnerStore();
  const storeFn = useStrategyRunnerStoreFn();
  const gridStore = useGridStrategyStore();
  const customGridStore = useCustomGridStrategyStore();
  
  const { runningStrategies, signals, selectedRunnerId } = store;
  
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [mode, setMode] = useState<RunnerMode>('signals');
  
  // Grid trading state
  const [gridCoin, setGridCoin] = useState('BTC');
  const [gridInterval, setGridInterval] = useState<BinanceInterval>('1h');
  
  // Fetch coin list and OHLC data for grid trading
  const { data: coinList = [] } = useCoinListQuery();
  const { data: gridOhlcData = [] } = useOHLCQuery(gridCoin, gridInterval);
  
  // Get coin ID from symbol for CoinGecko API (e.g., BTC -> bitcoin)
  const gridCoinId = useMemo(() => {
    const coin = coinList.find(c => c.symbol.toUpperCase() === gridCoin.toUpperCase());
    return coin?.id ?? null;
  }, [coinList, gridCoin]);
  
  // Fetch market data with ATH for Custom Grid
  const { data: gridCoinMarketData } = useCoinMarketDataQuery(gridCoinId);
  
  const gridCoinAth = gridCoinMarketData?.ath ?? null;
  
  const currentPrice = useMemo(() => {
    if (gridOhlcData.length === 0) return 0;
    return gridOhlcData[gridOhlcData.length - 1].close;
  }, [gridOhlcData]);

  // Get active grid config and backtest result
  const activeGridConfig = useMemo(() => {
    if (!gridStore.activeGridId) return null;
    return gridStore.gridConfigs.find(g => g.id === gridStore.activeGridId) ?? null;
  }, [gridStore.gridConfigs, gridStore.activeGridId]);

  const activeGridBacktestResult = useMemo(() => {
    if (!gridStore.activeGridId) return null;
    return gridStore.backtestResults.get(gridStore.activeGridId) ?? null;
  }, [gridStore.activeGridId, gridStore.backtestResults]);

  // Get active custom grid config and backtest result
  const activeCustomGridConfig = useMemo(() => {
    if (!customGridStore.activeCustomGridId) return null;
    return customGridStore.customGridConfigs.find(g => g.id === customGridStore.activeCustomGridId) ?? null;
  }, [customGridStore.customGridConfigs, customGridStore.activeCustomGridId]);

  const activeCustomGridBacktestResult = useMemo(() => {
    if (!customGridStore.activeCustomGridId) return null;
    return customGridStore.customBacktestResults.get(customGridStore.activeCustomGridId) ?? null;
  }, [customGridStore.activeCustomGridId, customGridStore.customBacktestResults]);

  // Request notification permission on mount
  useEffect(() => {
    if (Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  // Get active signals (non-dismissed)
  const activeSignals = useMemo(() => signals.filter(s => !s.dismissed), [signals]);

  // Running count
  const runningCount = useMemo(() => runningStrategies.filter(r => r.isRunning).length, [runningStrategies]);

  // Handlers
  const handleAddRunner = useCallback((strategyId: string, coinSymbol: string, interval: BinanceInterval) => {
    storeFn.addRunningStrategy(strategyId, coinSymbol, interval);
  }, [storeFn]);

  const handleRemoveRunner = useCallback((runnerId: string) => {
    storeFn.removeRunningStrategy(runnerId);
  }, [storeFn]);

  const handleToggleRunner = useCallback((runnerId: string) => {
    const runner = runningStrategies.find(r => r.id === runnerId);
    if (runner?.isRunning) {
      storeFn.stopRunner(runnerId);
    } else {
      storeFn.startRunner(runnerId);
    }
  }, [runningStrategies, storeFn]);

  const handleStartAll = useCallback(() => {
    storeFn.startAllRunners();
  }, [storeFn]);

  const handleStopAll = useCallback(() => {
    storeFn.stopAllRunners();
  }, [storeFn]);

  return (
    <div className="h-full flex flex-col p-4 gap-4 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-4">
          <div>
            <h1 className="text-xl font-bold text-white">Strategy Runner</h1>
            <p className="text-sm text-white/50">
              {mode === 'signals' 
                ? `${runningStrategies.length} runner${runningStrategies.length !== 1 ? 's' : ''} ${runningCount > 0 ? `• ${runningCount} active` : ''}`
                : 'Grid Trading - Profit from volatility'
              }
            </p>
          </div>
          
          {/* Mode Tabs */}
          <div className="flex bg-slate-700/50 rounded-lg p-1">
            <button
              onClick={() => setMode('signals')}
              className={cn(
                'px-4 py-1.5 rounded-md text-sm font-medium transition-colors flex items-center gap-2',
                mode === 'signals' ? 'bg-blue-500 text-white' : 'text-white/60 hover:text-white'
              )}
            >
              <BiTrendingUp size={16} />
              Signals
            </button>
            <button
              onClick={() => setMode('grid')}
              className={cn(
                'px-4 py-1.5 rounded-md text-sm font-medium transition-colors flex items-center gap-2',
                mode === 'grid' ? 'bg-blue-500 text-white' : 'text-white/60 hover:text-white'
              )}
            >
              <BiGrid size={16} />
              Grid
            </button>
            <button
              onClick={() => setMode('customGrid')}
              className={cn(
                'px-4 py-1.5 rounded-md text-sm font-medium transition-colors flex items-center gap-2',
                mode === 'customGrid' ? 'bg-blue-500 text-white' : 'text-white/60 hover:text-white'
              )}
            >
              <BiSlider size={16} />
              Custom Grid
            </button>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          {mode === 'signals' && runningStrategies.length > 0 && (
            <>
              <button
                onClick={handleStartAll}
                disabled={runningCount === runningStrategies.length}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-green-500/20 text-green-400 rounded-lg text-sm hover:bg-green-500/30 transition-colors disabled:opacity-50"
              >
                <BiPlay className="w-4 h-4" />
                Start All
              </button>
              <button
                onClick={handleStopAll}
                disabled={runningCount === 0}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-red-500/20 text-red-400 rounded-lg text-sm hover:bg-red-500/30 transition-colors disabled:opacity-50"
              >
                <BiStop className="w-4 h-4" />
                Stop All
              </button>
            </>
          )}
          {mode === 'signals' && (
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-500 text-white rounded-lg text-sm hover:bg-blue-600 transition-colors"
            >
              <BiPlus className="w-4 h-4" />
              Add Runner
            </button>
          )}
          {(mode === 'grid' || mode === 'customGrid') && (
            <div className="flex items-center gap-2">
              <select
                value={gridCoin}
                onChange={(e) => setGridCoin(e.target.value)}
                className="px-3 py-1.5 bg-slate-700 text-white rounded-lg text-sm border border-white/10 outline-none"
              >
                {coinList.slice(0, 50).map((coin) => (
                  <option key={coin.id} value={coin.symbol.toUpperCase()}>
                    {coin.symbol.toUpperCase()}
                  </option>
                ))}
              </select>
              <select
                value={gridInterval}
                onChange={(e) => setGridInterval(e.target.value as BinanceInterval)}
                className="px-3 py-1.5 bg-slate-700 text-white rounded-lg text-sm border border-white/10 outline-none"
              >
                {INTERVALS.map((int) => (
                  <option key={int.value} value={int.value}>
                    {int.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Main Content */}
      {mode === 'signals' ? (
        // Signal-based strategies view
        <div className="flex-1 flex gap-4 min-h-0 overflow-hidden">
          {/* Runners Grid */}
          <div className="flex-1 overflow-y-auto">
            {runningStrategies.length === 0 ? (
              <div className="h-full flex items-center justify-center">
                <div className="text-center">
                  <div className="text-white/40 text-lg mb-2">No runners configured</div>
                  <p className="text-white/30 text-sm mb-4">Add a strategy runner to start monitoring</p>
                  <button
                    onClick={() => setIsAddModalOpen(true)}
                    className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors mx-auto"
                  >
                    <BiPlus className="w-4 h-4" />
                    Add Your First Runner
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {runningStrategies.map(runner => (
                  <RunnerCard
                    key={runner.id}
                    runner={runner}
                    strategy={strategies.find(s => s.id === runner.strategyId)}
                    onRemove={() => handleRemoveRunner(runner.id)}
                    onToggle={() => handleToggleRunner(runner.id)}
                    onExpand={() => storeFn.setSelectedRunner(runner.id)}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Signals Panel */}
          <div className="w-80 flex-shrink-0">
            <SignalsPanel
              signals={signals}
              onDismiss={storeFn.dismissSignal}
              onClear={storeFn.clearSignals}
            />
          </div>
        </div>
      ) : mode === 'grid' ? (
        // Grid Trading view
        <div className="flex-1 flex gap-4 min-h-0 overflow-hidden">
          {/* Grid Strategy Panel */}
          <div className="w-96 flex-shrink-0 bg-slate-800/50 rounded-xl border border-white/10 overflow-hidden">
            <GridStrategyPanel 
              ohlcData={gridOhlcData}
              currentPrice={currentPrice}
            />
          </div>
          
          {/* Grid Chart Visualization */}
          <div className="flex-1 bg-slate-800/50 rounded-xl border border-white/10 p-4 flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-white font-medium">{gridCoin}/USDT Grid Backtest</h3>
                <p className="text-white/50 text-sm">
                  {gridOhlcData.length > 0 
                    ? `${gridOhlcData.length} candles • Current: $${currentPrice.toLocaleString()}`
                    : 'Loading data...'}
                  {activeGridBacktestResult && (
                    <span className="text-green-400 ml-2">
                      • {activeGridBacktestResult.trades.filter(t => t.status === 'closed').length} trades
                    </span>
                  )}
                </p>
              </div>
            </div>
            
            {gridOhlcData.length === 0 ? (
              <div className="flex-1 flex items-center justify-center">
                <Loader />
              </div>
            ) : activeGridConfig && activeGridBacktestResult ? (
              <GridChart
                ohlcData={gridOhlcData}
                gridConfig={activeGridConfig}
                backtestResult={activeGridBacktestResult}
                className="flex-1"
              />
            ) : (
              <div className="flex-1 flex items-center justify-center text-white/40">
                <div className="text-center">
                  <BiGrid size={48} className="mx-auto mb-4 opacity-40" />
                  <p>Create a grid strategy to see the chart</p>
                  <p className="text-sm mt-2 text-white/30">
                    Grid trading captures profit from price oscillations
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* Custom Grid Trading view */}
      {mode === 'customGrid' && (
        <div className="flex-1 flex gap-4 min-h-0 overflow-hidden">
          {/* Custom Grid Strategy Panel */}
          <div className="w-[450px] flex-shrink-0 bg-slate-800/50 rounded-xl border border-white/10 p-4 overflow-y-auto">
            <CustomGridPanel ohlcData={gridOhlcData} athPrice={gridCoinAth} />
          </div>
          
          {/* Custom Grid Chart */}
          <div className="flex-1 bg-slate-800/50 rounded-xl border border-white/10 p-4 flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-white font-medium">{gridCoin}/USDT Custom Grid Backtest</h3>
                <p className="text-white/50 text-sm">
                  {gridOhlcData.length > 0 
                    ? `${gridOhlcData.length} candles • Current: $${currentPrice.toLocaleString()}`
                    : 'Loading data...'}
                  {activeCustomGridBacktestResult && (
                    <span className="text-green-400 ml-2">
                      • {activeCustomGridBacktestResult.trades.filter(t => t.status === 'closed').length} trades
                      • {activeCustomGridBacktestResult.computedGridCount} niveaux
                    </span>
                  )}
                </p>
              </div>
            </div>
            
            {gridOhlcData.length === 0 ? (
              <div className="flex-1 flex items-center justify-center">
                <Loader />
              </div>
            ) : activeCustomGridConfig && activeCustomGridBacktestResult ? (
              <GridChart
                ohlcData={gridOhlcData}
                customGridConfig={activeCustomGridConfig}
                backtestResult={activeCustomGridBacktestResult}
                className="flex-1"
              />
            ) : (
              <div className="flex-1 flex items-center justify-center text-white/40">
                <div className="text-center max-w-md">
                  <BiSlider size={48} className="mx-auto mb-4 opacity-40" />
                  <h3 className="text-white font-medium text-lg mb-2">Custom Grid Strategy</h3>
                  <p className="text-sm mb-4">
                    Crée une stratégie Custom Grid pour voir le graphique avec les trades.
                  </p>
                  <div className="grid grid-cols-2 gap-4 text-left bg-slate-700/30 rounded-lg p-4">
                    <div>
                      <div className="text-white/50 text-xs">Grid Spacing</div>
                      <div className="text-white">Écart % entre les lignes</div>
                    </div>
                    <div>
                      <div className="text-white/50 text-xs">Stop At %</div>
                      <div className="text-white">Limite basse (% du max)</div>
                    </div>
                    <div>
                      <div className="text-white/50 text-xs">Investment</div>
                      <div className="text-white">Divisé par nombre de niveaux</div>
                    </div>
                    <div>
                      <div className="text-white/50 text-xs">Profit/Trade</div>
                      <div className="text-white">= Grid Spacing %</div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add Runner Modal */}
      <AddRunnerModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onAdd={handleAddRunner}
        strategies={strategies}
      />

      {/* Expanded View */}
      {selectedRunnerId && (() => {
        const selectedRunner = runningStrategies.find(r => r.id === selectedRunnerId);
        if (!selectedRunner) return null;
        return (
          <RunnerExpandedView
            runner={selectedRunner}
            strategy={strategies.find(s => s.id === selectedRunner.strategyId)}
            onClose={() => storeFn.setSelectedRunner(null)}
            onToggle={() => handleToggleRunner(selectedRunnerId)}
            onRemove={() => {
              handleRemoveRunner(selectedRunnerId);
              storeFn.setSelectedRunner(null);
            }}
          />
        );
      })()}

      {/* Signal Toasts */}
      <div className="fixed bottom-4 right-4 flex flex-col gap-2 z-50">
        {activeSignals.slice(0, 3).map(signal => (
          <SignalToast
            key={signal.id}
            signal={signal}
            onDismiss={() => storeFn.dismissSignal(signal.id)}
          />
        ))}
      </div>
    </div>
  );
};

export default StrategyRunner;
