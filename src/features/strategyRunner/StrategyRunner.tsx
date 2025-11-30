import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/shared/utils/cn';
import { useOHLCQuery, useCoinListQuery } from '@/features/crypto/hooks/useCryptoQueries';
import { useTradingStrategyStore } from '@/features/strategy/store/tradingStrategyStoreHooks';
import {
  useStrategyRunnerStore,
  useStrategyRunnerStoreFn,
  RunnerSignal,
} from '@/features/strategyRunner/store/StrategyRunnerStore';
import { evaluateStrategyLive } from '@/features/strategyRunner/services/strategyExecutor';
import { BinanceInterval, Coin, OHLCPoint } from '@/features/crypto/types/crypto';
import { BINANCE_INTERVAL_CONFIG } from '@/features/crypto/config/coingeckoConfig';
import { Strategy, Trade, TradeSignal } from '@/features/strategy/types/strategyTypes';
import { runBacktest } from '@/features/strategy/services/strategyBacktest';
import { calculateIndicator, IndicatorResult, IndicatorConfig, INDICATOR_DEFAULTS, IndicatorType, getNextColor, INDICATOR_COLORS } from '@/features/crypto/services/indicators';
import { Loader } from '@/shared/components/Loader';
import { BiPlay, BiStop, BiTrendingUp, BiTrendingDown, BiTime, BiRefresh, BiX, BiBell, BiZoomIn, BiZoomOut, BiReset, BiHistory, BiLineChart, BiPlus, BiTrash, BiShow, BiHide, BiCog } from 'react-icons/bi';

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

// ============= Helper Functions =============

const formatPrice = (price: number): string => {
  if (price >= 1000) return `$${price.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
  if (price >= 1) return `$${price.toFixed(2)}`;
  return `$${price.toFixed(6)}`;
};

const formatDate = (timestamp: number, interval: BinanceInterval): string => {
  const date = new Date(timestamp);
  if (['1m', '5m', '15m', '30m', '1h', '4h'].includes(interval)) {
    return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

const formatFullDate = (timestamp: number): string => {
  const date = new Date(timestamp);
  return date.toLocaleString('en-US', { 
    month: 'short', 
    day: 'numeric',
    hour: '2-digit', 
    minute: '2-digit' 
  });
};

// ============= Chart Constants =============

interface ChartViewState {
  visibleStartIndex: number;
  visibleEndIndex: number;
  candleWidth: number;
}

const MIN_CANDLE_WIDTH = 3;
const MAX_CANDLE_WIDTH = 30;
const DEFAULT_CANDLE_WIDTH = 10;
const MIN_VISIBLE_CANDLES = 20;

// ============= Indicator Item Component =============

interface IndicatorItemProps {
  indicator: IndicatorConfig;
  onUpdate: (id: string, params: Record<string, number>) => void;
  onUpdateColor: (id: string, color: string) => void;
  onToggleVisibility: (id: string) => void;
  onRemove: (id: string) => void;
}

const IndicatorItem: React.FC<IndicatorItemProps> = ({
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
        {/* Color indicator */}
        <div 
          className="w-3 h-3 rounded-full flex-shrink-0"
          style={{ backgroundColor: indicator.color }}
        />
        
        {/* Label */}
        <span className="text-xs font-medium text-white flex-1 truncate">
          {defaults.label}
          <span className="text-white/40 ml-1">
            ({Object.values(indicator.params).join(', ')})
          </span>
        </span>
        
        {/* Actions */}
        <button
          type="button"
          onClick={() => onToggleVisibility(indicator.id)}
          className="p-1 text-white/40 hover:text-white transition-colors"
          title={indicator.visible ? 'Hide' : 'Show'}
        >
          {indicator.visible ? <BiShow size={14} /> : <BiHide size={14} />}
        </button>
        
        <button
          type="button"
          onClick={() => setShowSettings(!showSettings)}
          className={cn(
            'p-1 transition-colors',
            showSettings ? 'text-blue-400' : 'text-white/40 hover:text-white'
          )}
          title="Settings"
        >
          <BiCog size={14} />
        </button>
        
        <button
          type="button"
          onClick={() => onRemove(indicator.id)}
          className="p-1 text-white/40 hover:text-red-400 transition-colors"
          title="Remove"
        >
          <BiX size={14} />
        </button>
      </div>
      
      {/* Settings panel */}
      {showSettings && (
        <div className="px-2 pb-2 pt-1 border-t border-white/5 space-y-2">
          {/* Parameters */}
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
          
          {/* Color picker */}
          <div className="flex items-center gap-2">
            <label className="text-[10px] text-white/50 w-16">Color</label>
            <div className="flex gap-1 flex-wrap">
              {INDICATOR_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => onUpdateColor(indicator.id, color)}
                  className={cn(
                    'w-4 h-4 rounded-full transition-transform',
                    indicator.color === color && 'ring-2 ring-white ring-offset-1 ring-offset-slate-800'
                  )}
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

// ============= Notification Toast Component =============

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
        isBuy
          ? 'bg-green-500/20 border-green-500/50'
          : 'bg-red-500/20 border-red-500/50'
      )}
    >
      <div className={cn('p-2 rounded-full', isBuy ? 'bg-green-500/30' : 'bg-red-500/30')}>
        {isBuy ? (
          <BiTrendingUp className="w-5 h-5 text-green-400" />
        ) : (
          <BiTrendingDown className="w-5 h-5 text-red-400" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className={cn('text-sm font-semibold', isBuy ? 'text-green-400' : 'text-red-400')}>
          {isBuy ? 'BUY SIGNAL' : 'SELL SIGNAL'}
        </div>
        <div className="text-xs text-white/60 truncate">{signal.strategyName}</div>
        <div className="text-xs text-white/40">
          Price: ${signal.price.toLocaleString(undefined, { maximumFractionDigits: 2 })}
        </div>
      </div>
      <button
        onClick={onDismiss}
        className="p-1 hover:bg-white/10 rounded transition-colors"
      >
        <BiX className="w-4 h-4 text-white/40" />
      </button>
    </div>
  );
};

// ============= Strategy Selector Component =============

interface StrategySelectorProps {
  strategies: Strategy[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  disabled?: boolean;
}

const StrategySelector: React.FC<StrategySelectorProps> = ({
  strategies,
  selectedId,
  onSelect,
  disabled,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const selectedStrategy = strategies.find((s) => s.id === selectedId);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled}
        className={cn(
          'flex items-center gap-2 px-3 py-2 bg-slate-700/50 rounded-lg border border-white/10 min-w-[200px]',
          disabled ? 'opacity-50 cursor-not-allowed' : 'hover:border-white/20 transition-colors'
        )}
      >
        <span className={cn('text-sm', selectedStrategy ? 'text-white' : 'text-white/40')}>
          {selectedStrategy?.name || 'Select Strategy'}
        </span>
        {selectedStrategy && (
          <span
            className={cn(
              'text-xs px-1.5 py-0.5 rounded',
              selectedStrategy.direction === 'long' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
            )}
          >
            {selectedStrategy.direction.toUpperCase()}
          </span>
        )}
        <svg
          className={cn('ml-auto w-3.5 h-3.5 text-white/40 transition-transform', isOpen && 'rotate-180')}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-slate-800 rounded-lg border border-white/10 overflow-hidden z-50 max-h-64 overflow-y-auto">
          {strategies.length === 0 ? (
            <div className="py-3 px-4 text-sm text-white/40">No strategies available</div>
          ) : (
            strategies.map((strategy) => (
              <button
                key={strategy.id}
                type="button"
                onClick={() => {
                  onSelect(strategy.id);
                  setIsOpen(false);
                }}
                className={cn(
                  'w-full flex items-center gap-2 px-3 py-2 hover:bg-white/5 transition-colors text-left',
                  selectedId === strategy.id && 'bg-white/10'
                )}
              >
                <span className="text-sm text-white flex-1">{strategy.name}</span>
                <span
                  className={cn(
                    'text-xs px-1.5 py-0.5 rounded',
                    strategy.direction === 'long' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
                  )}
                >
                  {strategy.direction.toUpperCase()}
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
};

// ============= Coin Selector Component (with icons from CoinGecko) =============

interface CoinSelectorProps {
  selectedCoinSymbol: string | null;
  onSelect: (symbol: string) => void;
  disabled?: boolean;
}

const CoinSelectorRunner: React.FC<CoinSelectorProps> = ({ selectedCoinSymbol, onSelect, disabled }) => {
  const { data: coinList = [], isLoading } = useCoinListQuery();
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const filteredCoins = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return coinList.filter(
      (coin) =>
        coin.name.toLowerCase().includes(term) ||
        coin.symbol.toLowerCase().includes(term)
    );
  }, [coinList, searchTerm]);

  const selectedCoin = useMemo(
    () => coinList.find((c) => c.symbol.toLowerCase() === selectedCoinSymbol?.toLowerCase()),
    [coinList, selectedCoinSymbol]
  );

  const handleSelect = (coin: Coin) => {
    onSelect(coin.symbol);
    setIsOpen(false);
    setSearchTerm('');
  };

  return (
    <div className="relative w-56">
      <button
        type="button"
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled}
        className={cn(
          'w-full flex items-center gap-2 px-3 py-2 bg-slate-700/50 rounded-lg border border-white/10',
          disabled ? 'opacity-50 cursor-not-allowed' : 'hover:border-white/20 transition-colors'
        )}
      >
        {selectedCoin ? (
          <>
            {selectedCoin.image && (
              <img src={selectedCoin.image} alt={selectedCoin.name} className="w-5 h-5 rounded-full" />
            )}
            <span className="font-medium text-sm text-white truncate">{selectedCoin.name}</span>
            <span className="text-white/40 uppercase text-xs">{selectedCoin.symbol}</span>
          </>
        ) : selectedCoinSymbol ? (
          <span className="font-medium text-sm text-white">{selectedCoinSymbol.toUpperCase()}</span>
        ) : (
          <span className="text-white/40 text-sm">Select crypto</span>
        )}
        <svg
          className={cn('ml-auto w-3.5 h-3.5 text-white/40 transition-transform flex-shrink-0', isOpen && 'rotate-180')}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-slate-800 rounded-lg border border-white/10 overflow-hidden z-50">
          <div className="p-2 border-b border-white/10">
            <input
              type="text"
              placeholder="Search coins..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full px-2.5 py-1.5 text-sm bg-slate-700/50 text-white placeholder-white/30 rounded-md outline-none focus:ring-2 focus:ring-blue-500/50"
              autoFocus
            />
          </div>

          <div className="max-h-64 overflow-y-auto">
            {isLoading ? (
              <div className="flex items-center justify-center py-6">
                <Loader />
              </div>
            ) : filteredCoins.length === 0 ? (
              <div className="py-3 text-center text-white/40 text-sm">No coins found</div>
            ) : (
              filteredCoins.map((coin) => (
                <button
                  key={coin.id}
                  type="button"
                  onClick={() => handleSelect(coin)}
                  className={cn(
                    'w-full flex items-center gap-2 px-3 py-2 hover:bg-white/5 transition-colors text-left',
                    selectedCoinSymbol?.toLowerCase() === coin.symbol.toLowerCase() && 'bg-white/10'
                  )}
                >
                  {coin.image && (
                    <img src={coin.image} alt={coin.name} className="w-5 h-5 rounded-full flex-shrink-0" />
                  )}
                  <span className="font-medium text-sm text-white truncate">{coin.name}</span>
                  <span className="text-white/40 uppercase text-xs flex-shrink-0">{coin.symbol}</span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

// ============= Interval Selector Component =============

interface IntervalSelectorProps {
  selectedInterval: BinanceInterval;
  onSelect: (interval: BinanceInterval) => void;
  disabled?: boolean;
}

const IntervalSelector: React.FC<IntervalSelectorProps> = ({ selectedInterval, onSelect, disabled }) => {
  return (
    <div className="flex items-center gap-1 bg-slate-700/50 rounded-lg p-1">
      {INTERVALS.map((interval) => (
        <button
          key={interval.value}
          type="button"
          onClick={() => !disabled && onSelect(interval.value)}
          disabled={disabled}
          className={cn(
            'px-3 py-1.5 text-sm font-medium rounded-md transition-colors',
            selectedInterval === interval.value
              ? 'bg-blue-500 text-white'
              : disabled
              ? 'text-white/20 cursor-not-allowed'
              : 'text-white/50 hover:text-white/80'
          )}
        >
          {interval.label}
        </button>
      ))}
    </div>
  );
};

// ============= Countdown Timer Component =============

interface CountdownProps {
  targetTime: number | null;
  onComplete: () => void;
}

const Countdown: React.FC<CountdownProps> = ({ targetTime, onComplete }) => {
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const completedRef = useRef(false);

  useEffect(() => {
    if (!targetTime) {
      setTimeLeft(null);
      return;
    }

    completedRef.current = false;

    const updateCountdown = () => {
      const remaining = Math.max(0, targetTime - Date.now());
      setTimeLeft(remaining);

      if (remaining <= 0 && !completedRef.current) {
        completedRef.current = true;
        onComplete();
      }
    };

    updateCountdown();
    const intervalId = setInterval(updateCountdown, 100);
    return () => clearInterval(intervalId);
  }, [targetTime, onComplete]);

  if (timeLeft === null) return null;

  const seconds = Math.ceil(timeLeft / 1000);
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  return (
    <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-700/50 rounded-lg">
      <BiTime className="w-4 h-4 text-blue-400" />
      <span className="text-sm text-white/80 font-mono">
        {minutes > 0 ? `${minutes}:${remainingSeconds.toString().padStart(2, '0')}` : `${seconds}s`}
      </span>
      <span className="text-xs text-white/40">until refresh</span>
    </div>
  );
};

// ============= Signal History Component =============

interface SignalHistoryProps {
  signals: RunnerSignal[];
  onDismiss: (id: string) => void;
}

const SignalHistory: React.FC<SignalHistoryProps> = ({ signals, onDismiss }) => {
  if (signals.length === 0) {
    return (
      <div className="text-center py-8 text-white/40 text-sm">
        No signals yet. Start running a strategy to see signals.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {signals.map((signal) => (
        <div
          key={signal.id}
          className={cn(
            'flex items-center gap-3 px-3 py-2 rounded-lg border',
            signal.dismissed && 'opacity-50',
            signal.type === 'buy'
              ? 'bg-green-500/10 border-green-500/30'
              : 'bg-red-500/10 border-red-500/30'
          )}
        >
          <div className={cn('p-1.5 rounded-full', signal.type === 'buy' ? 'bg-green-500/20' : 'bg-red-500/20')}>
            {signal.type === 'buy' ? (
              <BiTrendingUp className="w-4 h-4 text-green-400" />
            ) : (
              <BiTrendingDown className="w-4 h-4 text-red-400" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className={cn('text-sm font-medium', signal.type === 'buy' ? 'text-green-400' : 'text-red-400')}>
                {signal.type.toUpperCase()}
              </span>
              <span className="text-xs text-white/40">{signal.strategyName}</span>
            </div>
            <div className="text-xs text-white/50">
              ${signal.price.toLocaleString(undefined, { maximumFractionDigits: 2 })} •{' '}
              {new Date(signal.timestamp).toLocaleTimeString()}
            </div>
          </div>
          {!signal.dismissed && (
            <button
              onClick={() => onDismiss(signal.id)}
              className="p-1 hover:bg-white/10 rounded transition-colors"
            >
              <BiX className="w-4 h-4 text-white/40" />
            </button>
          )}
        </div>
      ))}
    </div>
  );
};

// ============= Signals Panel Component (with tabs for Live/Historical) =============

interface SignalsPanelProps {
  liveSignals: RunnerSignal[];
  historicalTrades: Trade[];
  onDismissSignal: (id: string) => void;
  onClearSignals: () => void;
  activeSignalsCount: number;
  backtestStats?: {
    totalTrades: number;
    winRate: number;
    totalPnlPercent: number;
  } | null;
}

const SignalsPanel: React.FC<SignalsPanelProps> = ({
  liveSignals,
  historicalTrades,
  onDismissSignal,
  onClearSignals,
  activeSignalsCount,
  backtestStats,
}) => {
  const [activeTab, setActiveTab] = useState<'live' | 'history'>('history');

  return (
    <div className="w-80 flex flex-col bg-slate-800/30 rounded-lg border border-white/10 overflow-hidden">
      {/* Header with tabs */}
      <div className="flex items-center border-b border-white/10">
        <button
          type="button"
          onClick={() => setActiveTab('live')}
          className={cn(
            'flex-1 flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium transition-colors',
            activeTab === 'live'
              ? 'text-white bg-white/5 border-b-2 border-blue-500'
              : 'text-white/50 hover:text-white/70'
          )}
        >
          <BiBell className="w-4 h-4" />
          Live
          {activeSignalsCount > 0 && (
            <span className="px-1.5 py-0.5 text-xs bg-blue-500/20 text-blue-400 rounded-full">
              {activeSignalsCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={cn(
            'flex-1 flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium transition-colors',
            activeTab === 'history'
              ? 'text-white bg-white/5 border-b-2 border-blue-500'
              : 'text-white/50 hover:text-white/70'
          )}
        >
          <BiHistory className="w-4 h-4" />
          History
          {historicalTrades.length > 0 && (
            <span className="px-1.5 py-0.5 text-xs bg-white/10 text-white/60 rounded-full">
              {historicalTrades.length}
            </span>
          )}
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-3">
        {activeTab === 'live' ? (
          <SignalHistory signals={liveSignals} onDismiss={onDismissSignal} />
        ) : (
          <>
            {/* Stats Summary */}
            {backtestStats && backtestStats.totalTrades > 0 && (
              <div className="mb-3 p-3 bg-slate-700/30 rounded-lg border border-white/10">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div>
                    <div className="text-xs text-white/40">Trades</div>
                    <div className="text-sm font-semibold text-white">{backtestStats.totalTrades}</div>
                  </div>
                  <div>
                    <div className="text-xs text-white/40">Win Rate</div>
                    <div className={cn(
                      'text-sm font-semibold',
                      backtestStats.winRate >= 50 ? 'text-green-400' : 'text-red-400'
                    )}>
                      {backtestStats.winRate.toFixed(0)}%
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-white/40">PnL</div>
                    <div className={cn(
                      'text-sm font-semibold',
                      backtestStats.totalPnlPercent >= 0 ? 'text-green-400' : 'text-red-400'
                    )}>
                      {backtestStats.totalPnlPercent >= 0 ? '+' : ''}{backtestStats.totalPnlPercent.toFixed(1)}%
                    </div>
                  </div>
                </div>
              </div>
            )}
            <HistoricalTradesList trades={historicalTrades} />
          </>
        )}
      </div>

      {/* Footer */}
      {activeTab === 'live' && liveSignals.length > 0 && (
        <div className="px-4 py-2 border-t border-white/10">
          <button
            type="button"
            onClick={onClearSignals}
            className="text-xs text-white/40 hover:text-white/60 transition-colors"
          >
            Clear all signals
          </button>
        </div>
      )}
    </div>
  );
};

// ============= Historical Trades List Component =============

interface HistoricalTradesListProps {
  trades: Trade[];
}

const HistoricalTradesList: React.FC<HistoricalTradesListProps> = ({ trades }) => {
  if (trades.length === 0) {
    return (
      <div className="text-center py-8 text-white/40 text-sm">
        No historical trades. Select a strategy to see past signals on the chart.
      </div>
    );
  }

  // Sort trades by entry timestamp descending (most recent first)
  const sortedTrades = [...trades].sort((a, b) => b.entryTimestamp - a.entryTimestamp);

  return (
    <div className="space-y-2">
      {sortedTrades.map((trade) => {
        const isProfitable = (trade.pnlPercent ?? 0) >= 0;
        const isLong = trade.direction === 'long';
        const isClosed = trade.exitPrice !== undefined;

        return (
          <div
            key={trade.id}
            className={cn(
              'px-3 py-2 rounded-lg border',
              isProfitable
                ? 'bg-green-500/10 border-green-500/30'
                : 'bg-red-500/10 border-red-500/30'
            )}
          >
            {/* Header: Direction + PnL */}
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-2">
                <div className={cn('p-1 rounded', isLong ? 'bg-green-500/20' : 'bg-red-500/20')}>
                  {isLong ? (
                    <BiTrendingUp className="w-3.5 h-3.5 text-green-400" />
                  ) : (
                    <BiTrendingDown className="w-3.5 h-3.5 text-red-400" />
                  )}
                </div>
                <span className={cn('text-xs font-medium', isLong ? 'text-green-400' : 'text-red-400')}>
                  {isLong ? 'LONG' : 'SHORT'}
                </span>
              </div>
              {isClosed && trade.pnlPercent !== undefined && (
                <span className={cn('text-xs font-semibold', isProfitable ? 'text-green-400' : 'text-red-400')}>
                  {isProfitable ? '+' : ''}{trade.pnlPercent.toFixed(2)}%
                </span>
              )}
              {!isClosed && (
                <span className="text-xs text-yellow-400 font-medium">OPEN</span>
              )}
            </div>

            {/* Entry info */}
            <div className="text-xs text-white/50 space-y-0.5">
              <div className="flex justify-between">
                <span>Entry:</span>
                <span className="text-white/70">${trade.entryPrice.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
              </div>
              {isClosed && trade.exitPrice && (
                <div className="flex justify-between">
                  <span>Exit:</span>
                  <span className="text-white/70">${trade.exitPrice.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Time:</span>
                <span className="text-white/50">
                  {new Date(trade.entryTimestamp).toLocaleString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              {isClosed && trade.exitReason && (
                <div className="flex justify-between">
                  <span>Reason:</span>
                  <span className={cn(
                    'text-xs capitalize',
                    trade.exitReason === 'take_profit' ? 'text-green-400' :
                    trade.exitReason === 'stop_loss' ? 'text-red-400' : 'text-white/50'
                  )}>
                    {trade.exitReason.replace(/_/g, ' ')}
                  </span>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

// ============= Position Display Component =============

interface PositionDisplayProps {
  position: 'none' | 'long' | 'short';
  entryPrice: number | null;
  currentPrice: number | null;
  entryTimestamp: number | null;
}

const PositionDisplay: React.FC<PositionDisplayProps> = ({ position, entryPrice, currentPrice, entryTimestamp }) => {
  if (position === 'none') {
    return null;
  }

  const pnl = entryPrice && currentPrice ? ((currentPrice - entryPrice) / entryPrice) * 100 : 0;
  const adjustedPnl = position === 'short' ? -pnl : pnl;
  const isProfitable = adjustedPnl >= 0;

  return (
    <div
      className={cn(
        'px-4 py-3 rounded-lg border',
        position === 'long' ? 'bg-green-500/10 border-green-500/30' : 'bg-red-500/10 border-red-500/30'
      )}
    >
      <div className="flex items-center justify-between">
        <div>
          <div className={cn('text-sm font-semibold', position === 'long' ? 'text-green-400' : 'text-red-400')}>
            {position.toUpperCase()} POSITION
          </div>
          <div className="text-xs text-white/50">
            Entry: ${entryPrice?.toLocaleString(undefined, { maximumFractionDigits: 2 })}
          </div>
          {entryTimestamp && (
            <div className="text-xs text-white/40">
              Opened: {new Date(entryTimestamp).toLocaleTimeString()}
            </div>
          )}
        </div>
        <div className="text-right">
          <div className={cn('text-lg font-semibold', isProfitable ? 'text-green-400' : 'text-red-400')}>
            {isProfitable ? '+' : ''}{adjustedPnl.toFixed(2)}%
          </div>
          {currentPrice && (
            <div className="text-xs text-white/40">
              Current: ${currentPrice.toLocaleString(undefined, { maximumFractionDigits: 2 })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============= Candlestick Chart Component =============

interface CandlestickChartProps {
  ohlcData: OHLCPoint[];
  interval: BinanceInterval;
  isLoading: boolean;
  historicalTrades?: Trade[];
  currentPosition?: 'none' | 'long' | 'short';
  entryPrice?: number | null;
  entryTimestamp?: number | null;
  indicatorResults?: IndicatorResult[];
}

const drawCandlestickChart = (
  ctx: CanvasRenderingContext2D,
  ohlcData: OHLCPoint[],
  width: number,
  height: number,
  interval: BinanceInterval,
  viewState: ChartViewState,
  crosshair: { x: number; y: number } | null,
  historicalTrades?: Trade[],
  currentPosition?: 'none' | 'long' | 'short',
  entryPrice?: number | null,
  entryTimestamp?: number | null,
  indicatorResults?: IndicatorResult[]
) => {
  // Separate overlay vs panel indicators
  const overlayIndicators = (indicatorResults || []).filter((r) => r.isOverlay && r.config.visible);
  const panelIndicators = (indicatorResults || []).filter((r) => !r.isOverlay && r.config.visible);
  
  // Calculate panel heights for non-overlay indicators (RSI, MACD, etc.)
  const panelHeight = panelIndicators.length > 0 ? 100 : 0;
  const mainChartHeight = height - panelHeight;

  const padding = { top: 20, right: 70, bottom: 30, left: 10 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = mainChartHeight - padding.top - padding.bottom;

  const { visibleStartIndex, visibleEndIndex, candleWidth } = viewState;
  const visibleData = ohlcData.slice(visibleStartIndex, visibleEndIndex + 1);

  if (visibleData.length === 0) return;

  // Calculate price range including overlay indicators
  const visiblePrices = visibleData.flatMap((c) => [c.high, c.low]);
  
  // Include overlay indicator values in price range
  overlayIndicators.forEach((indicator) => {
    const visibleValues = indicator.values.slice(visibleStartIndex, visibleEndIndex + 1);
    visibleValues.forEach((v) => {
      if (v.value !== null) visiblePrices.push(v.value);
      if (v.upper !== undefined && v.upper !== null) visiblePrices.push(v.upper);
      if (v.lower !== undefined && v.lower !== null) visiblePrices.push(v.lower);
    });
  });
  const minPrice = Math.min(...visiblePrices);
  const maxPrice = Math.max(...visiblePrices);
  const priceRange = maxPrice - minPrice || 1;
  const pricePadding = priceRange * 0.05;
  const paddedMinPrice = minPrice - pricePadding;
  const paddedMaxPrice = maxPrice + pricePadding;
  const paddedPriceRange = paddedMaxPrice - paddedMinPrice;

  const gap = Math.max(1, candleWidth * 0.3);
  const totalCandleWidth = candleWidth + gap;

  const getX = (index: number) => padding.left + (index - visibleStartIndex) * totalCandleWidth + candleWidth / 2;
  const getY = (price: number) => padding.top + chartHeight - ((price - paddedMinPrice) / paddedPriceRange) * chartHeight;

  // Clear canvas
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, width, height);

  // Draw grid lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 1;
  const gridLines = 6;
  Array.from({ length: gridLines }).forEach((_, i) => {
    const y = padding.top + (chartHeight / (gridLines - 1)) * i;
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(width - padding.right, y);
    ctx.stroke();

    const price = paddedMaxPrice - (paddedPriceRange / (gridLines - 1)) * i;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.font = '10px system-ui';
    ctx.textAlign = 'left';
    ctx.fillText(formatPrice(price), width - padding.right + 8, y + 3);
  });

  // Draw overlay indicators BEFORE candlesticks (so candles are on top)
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
        
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
    }
    ctx.stroke();
    
    // Draw upper/lower bands (Bollinger)
    if (values[0]?.upper !== undefined) {
      // Upper band
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      started = false;
      for (let i = visibleStartIndex; i <= visibleEndIndex; i++) {
        const value = values[i];
        if (value && value.upper !== undefined && value.upper !== null) {
          const x = getX(i);
          const y = getY(value.upper);
          if (!started) { ctx.moveTo(x, y); started = true; } else { ctx.lineTo(x, y); }
        }
      }
      ctx.stroke();
      
      // Lower band
      ctx.beginPath();
      started = false;
      for (let i = visibleStartIndex; i <= visibleEndIndex; i++) {
        const value = values[i];
        if (value && value.lower !== undefined && value.lower !== null) {
          const x = getX(i);
          const y = getY(value.lower);
          if (!started) { ctx.moveTo(x, y); started = true; } else { ctx.lineTo(x, y); }
        }
      }
      ctx.stroke();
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

  // Draw candlesticks
  visibleData.forEach((candle, i) => {
    const actualIndex = visibleStartIndex + i;
    const x = getX(actualIndex);
    const isGreen = candle.close >= candle.open;
    const color = isGreen ? '#22c55e' : '#ef4444';

    // Draw wick
    ctx.beginPath();
    ctx.moveTo(x, getY(candle.high));
    ctx.lineTo(x, getY(candle.low));
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Draw body
    const bodyTop = getY(Math.max(candle.open, candle.close));
    const bodyBottom = getY(Math.min(candle.open, candle.close));
    const bodyHeight = Math.max(1, bodyBottom - bodyTop);

    ctx.fillStyle = color;
    ctx.fillRect(x - candleWidth / 2, bodyTop, candleWidth, bodyHeight);
  });

  // Draw historical trades (entry/exit markers)
  if (historicalTrades && historicalTrades.length > 0) {
    historicalTrades.forEach((trade) => {
      // Draw entry marker
      if (trade.entryIndex >= visibleStartIndex && trade.entryIndex <= visibleEndIndex) {
        const entryX = getX(trade.entryIndex);
        const entryY = getY(trade.entryPrice);
        const isLong = trade.direction === 'long';
        
        // Entry triangle with white outline for visibility
        // Use cyan for BUY (long), orange for SELL (short) - contrasts with green/red candles
        const entryColor = isLong ? '#00d4ff' : '#ff9500';
        
        // Draw white outline first (larger triangle)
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
        
        // Draw colored triangle on top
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
        
        // Entry label with background for visibility
        const labelY = isLong ? entryY + 28 : entryY - 22;
        const labelText = isLong ? 'BUY' : 'SELL';
        ctx.font = 'bold 9px system-ui';
        const textWidth = ctx.measureText(labelText).width;
        
        // Background pill
        ctx.fillStyle = entryColor;
        ctx.beginPath();
        ctx.roundRect(entryX - textWidth / 2 - 4, labelY - 8, textWidth + 8, 12, 3);
        ctx.fill();
        
        // Text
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
        
        // Use contrasting colors: cyan for profit, magenta for loss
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
        
        // Exit cross inside
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(exitX - 3, exitY - 3);
        ctx.lineTo(exitX + 3, exitY + 3);
        ctx.moveTo(exitX + 3, exitY - 3);
        ctx.lineTo(exitX - 3, exitY + 3);
        ctx.stroke();
        
        // Draw line connecting entry to exit
        if (trade.entryIndex >= visibleStartIndex && trade.entryIndex <= visibleEndIndex) {
          const lineEntryX = getX(trade.entryIndex);
          const lineEntryY = getY(trade.entryPrice);
          // Use white/light color for connection line for visibility
          ctx.strokeStyle = isProfitable ? 'rgba(0, 212, 255, 0.6)' : 'rgba(255, 107, 157, 0.6)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 2]);
          ctx.beginPath();
          ctx.moveTo(lineEntryX, lineEntryY);
          ctx.lineTo(exitX, exitY);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        
        // PnL label with background
        if (trade.pnlPercent !== undefined) {
          const pnlText = `${isProfitable ? '+' : ''}${trade.pnlPercent.toFixed(1)}%`;
          ctx.font = 'bold 9px system-ui';
          const pnlWidth = ctx.measureText(pnlText).width;
          
          // Background pill
          ctx.fillStyle = exitColor;
          ctx.beginPath();
          ctx.roundRect(exitX - pnlWidth / 2 - 4, exitY - 22, pnlWidth + 8, 12, 3);
          ctx.fill();
          
          // Text
          ctx.fillStyle = '#000000';
          ctx.textAlign = 'center';
          ctx.fillText(pnlText, exitX, exitY - 14);
        }
      }
    });
  }

  // Draw current open position line
  if (currentPosition !== 'none' && entryPrice && entryTimestamp) {
    const entryIndex = ohlcData.findIndex((c) => c.timestamp >= (entryTimestamp ?? 0));
    if (entryIndex !== -1) {
      const entryY = getY(entryPrice);
      
      // Use contrasting colors: cyan for long, orange for short
      const posColor = currentPosition === 'long' ? '#00d4ff' : '#ff9500';
      
      // Draw horizontal dashed line from entry to right edge
      ctx.strokeStyle = posColor;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 3]);
      ctx.beginPath();
      
      const lineStartX = entryIndex >= visibleStartIndex ? getX(Math.max(visibleStartIndex, entryIndex)) : padding.left;
      ctx.moveTo(lineStartX, entryY);
      ctx.lineTo(width - padding.right, entryY);
      ctx.stroke();
      ctx.setLineDash([]);
      
      // Entry price label on right
      ctx.fillStyle = posColor;
      ctx.fillRect(width - padding.right + 2, entryY - 10, padding.right - 4, 20);
      ctx.fillStyle = '#000';
      ctx.font = 'bold 10px system-ui';
      ctx.textAlign = 'left';
      ctx.fillText(formatPrice(entryPrice), width - padding.right + 5, entryY + 4);
    }
  }

  // Draw time labels
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.font = '10px system-ui';
  ctx.textAlign = 'center';
  const visibleCount = visibleData.length;
  const labelCount = Math.min(8, Math.floor(visibleCount / 10) + 1);
  const labelStep = Math.max(1, Math.floor(visibleCount / labelCount));

  Array.from({ length: labelCount + 1 }).forEach((_, i) => {
    const localIndex = Math.min(i * labelStep, visibleCount - 1);
    const actualIndex = visibleStartIndex + localIndex;
    if (actualIndex < ohlcData.length) {
      const x = getX(actualIndex);
      if (x >= padding.left && x <= width - padding.right) {
        ctx.fillText(formatDate(ohlcData[actualIndex].timestamp, interval), x, mainChartHeight - 8);
      }
    }
  });

  // Draw panel indicators (RSI, MACD, ADX, etc.) in separate panel below main chart
  if (panelIndicators.length > 0 && panelHeight > 0) {
    const panelTop = mainChartHeight;
    const panelPadding = { top: 15, bottom: 5 };
    const panelChartHeight = panelHeight - panelPadding.top - panelPadding.bottom;
    
    // Panel background
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, panelTop, width, panelHeight);
    
    // Panel separator line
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
      
      // Determine Y range for this indicator
      let minVal = Infinity, maxVal = -Infinity;
      
      for (let i = visibleStartIndex; i <= visibleEndIndex; i++) {
        const v = values[i];
        if (v) {
          if (v.value !== null) { minVal = Math.min(minVal, v.value); maxVal = Math.max(maxVal, v.value); }
          if (v.signal !== undefined && v.signal !== null) { minVal = Math.min(minVal, v.signal); maxVal = Math.max(maxVal, v.signal); }
          if (v.plusDI !== undefined && v.plusDI !== null) { minVal = Math.min(minVal, v.plusDI); maxVal = Math.max(maxVal, v.plusDI); }
          if (v.minusDI !== undefined && v.minusDI !== null) { minVal = Math.min(minVal, v.minusDI); maxVal = Math.max(maxVal, v.minusDI); }
        }
      }
      
      // Special handling for RSI (0-100 range)
      if (type === 'rsi') { minVal = 0; maxVal = 100; }
      
      const valRange = maxVal - minVal || 1;
      const getPanelY = (val: number) => panelTop + panelPadding.top + panelChartHeight - ((val - minVal) / valRange) * panelChartHeight;
      
      // Draw RSI overbought/oversold lines
      if (type === 'rsi') {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        
        // 70 line (overbought)
        ctx.beginPath();
        ctx.moveTo(padding.left, getPanelY(70));
        ctx.lineTo(width - padding.right, getPanelY(70));
        ctx.stroke();
        
        // 30 line (oversold)
        ctx.beginPath();
        ctx.moveTo(padding.left, getPanelY(30));
        ctx.lineTo(width - padding.right, getPanelY(30));
        ctx.stroke();
        
        // 50 line (middle)
        ctx.beginPath();
        ctx.moveTo(padding.left, getPanelY(50));
        ctx.lineTo(width - padding.right, getPanelY(50));
        ctx.stroke();
        ctx.setLineDash([]);
      }
      
      // Draw ADX reference lines
      if (type === 'adx') {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        
        // 25 line (trend threshold)
        if (maxVal >= 25) {
          ctx.beginPath();
          ctx.moveTo(padding.left, getPanelY(25));
          ctx.lineTo(width - padding.right, getPanelY(25));
          ctx.stroke();
        }
        ctx.setLineDash([]);
      }
      
      // Draw main line
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      let started = false;
      
      for (let i = visibleStartIndex; i <= visibleEndIndex; i++) {
        const v = values[i];
        if (v && v.value !== null) {
          const x = getX(i);
          const y = getPanelY(v.value);
          if (!started) { ctx.moveTo(x, y); started = true; } else { ctx.lineTo(x, y); }
        }
      }
      ctx.stroke();
      
      // Draw signal line for MACD
      if (type === 'macd' && values[0]?.signal !== undefined) {
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 1;
        ctx.beginPath();
        started = false;
        for (let i = visibleStartIndex; i <= visibleEndIndex; i++) {
          const v = values[i];
          if (v && v.signal !== null) {
            const x = getX(i);
            const y = getPanelY(v.signal!);
            if (!started) { ctx.moveTo(x, y); started = true; } else { ctx.lineTo(x, y); }
          }
        }
        ctx.stroke();
        
        // Draw histogram
        const zeroY = getPanelY(0);
        for (let i = visibleStartIndex; i <= visibleEndIndex; i++) {
          const v = values[i];
          if (v && v.histogram !== null && v.histogram !== undefined) {
            const x = getX(i);
            const y = getPanelY(v.histogram);
            ctx.fillStyle = v.histogram >= 0 ? 'rgba(34, 197, 94, 0.5)' : 'rgba(239, 68, 68, 0.5)';
            const barWidth = Math.max(1, candleWidth * 0.6);
            ctx.fillRect(x - barWidth / 2, Math.min(y, zeroY), barWidth, Math.abs(y - zeroY));
          }
        }
      }
      
      // Draw +DI/-DI lines for ADX
      if (type === 'adx' && values[0]?.plusDI !== undefined) {
        // +DI (green)
        ctx.strokeStyle = '#22c55e';
        ctx.lineWidth = 1;
        ctx.beginPath();
        started = false;
        for (let i = visibleStartIndex; i <= visibleEndIndex; i++) {
          const v = values[i];
          if (v && v.plusDI !== null) {
            const x = getX(i);
            const y = getPanelY(v.plusDI!);
            if (!started) { ctx.moveTo(x, y); started = true; } else { ctx.lineTo(x, y); }
          }
        }
        ctx.stroke();
        
        // -DI (red)
        ctx.strokeStyle = '#ef4444';
        ctx.beginPath();
        started = false;
        for (let i = visibleStartIndex; i <= visibleEndIndex; i++) {
          const v = values[i];
          if (v && v.minusDI !== null) {
            const x = getX(i);
            const y = getPanelY(v.minusDI!);
            if (!started) { ctx.moveTo(x, y); started = true; } else { ctx.lineTo(x, y); }
          }
        }
        ctx.stroke();
      }
      
      // Indicator label
      ctx.fillStyle = color;
      ctx.font = 'bold 10px system-ui';
      ctx.textAlign = 'left';
      const label = INDICATOR_DEFAULTS[type]?.label || type.toUpperCase();
      ctx.fillText(label, padding.left + 5, panelTop + 12);
      
      // Current value
      const lastValue = values[visibleEndIndex];
      if (lastValue && lastValue.value !== null) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
        ctx.font = '10px system-ui';
        ctx.fillText(lastValue.value.toFixed(2), padding.left + 50, panelTop + 12);
      }
    });
  }

  // Draw crosshair
  if (crosshair && crosshair.x >= padding.left && crosshair.x <= width - padding.right) {
    const candleIndex = Math.round((crosshair.x - padding.left) / totalCandleWidth) + visibleStartIndex;
    const clampedIndex = Math.max(visibleStartIndex, Math.min(visibleEndIndex, candleIndex));

    if (clampedIndex >= 0 && clampedIndex < ohlcData.length) {
      const candle = ohlcData[clampedIndex];
      const candleX = getX(clampedIndex);

      // Vertical line
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(candleX, padding.top);
      ctx.lineTo(candleX, height - padding.bottom);
      ctx.stroke();

      // Horizontal line
      ctx.beginPath();
      ctx.moveTo(padding.left, crosshair.y);
      ctx.lineTo(width - padding.right, crosshair.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Price label
      const hoverPrice = paddedMaxPrice - ((crosshair.y - padding.top) / chartHeight) * paddedPriceRange;
      ctx.fillStyle = '#3b82f6';
      ctx.fillRect(width - padding.right + 2, crosshair.y - 10, padding.right - 4, 20);
      ctx.fillStyle = '#fff';
      ctx.font = '10px system-ui';
      ctx.textAlign = 'left';
      ctx.fillText(formatPrice(hoverPrice), width - padding.right + 6, crosshair.y + 4);

      // OHLC tooltip
      const tooltipY = 12;
      ctx.font = '11px system-ui';
      ctx.textAlign = 'left';
      const isGreen = candle.close >= candle.open;

      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.fillText(formatFullDate(candle.timestamp), padding.left, tooltipY);

      const ohlcStartX = padding.left + 140;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.fillText('O:', ohlcStartX, tooltipY);
      ctx.fillStyle = isGreen ? '#22c55e' : '#ef4444';
      ctx.fillText(formatPrice(candle.open), ohlcStartX + 15, tooltipY);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.fillText('H:', ohlcStartX + 90, tooltipY);
      ctx.fillStyle = '#22c55e';
      ctx.fillText(formatPrice(candle.high), ohlcStartX + 105, tooltipY);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.fillText('L:', ohlcStartX + 180, tooltipY);
      ctx.fillStyle = '#ef4444';
      ctx.fillText(formatPrice(candle.low), ohlcStartX + 193, tooltipY);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.fillText('C:', ohlcStartX + 268, tooltipY);
      ctx.fillStyle = isGreen ? '#22c55e' : '#ef4444';
      ctx.fillText(formatPrice(candle.close), ohlcStartX + 283, tooltipY);
    }
  }
};

const CandlestickChart: React.FC<CandlestickChartProps> = ({ 
  ohlcData, 
  interval, 
  isLoading,
  historicalTrades,
  currentPosition,
  entryPrice,
  entryTimestamp,
  indicatorResults,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [viewState, setViewState] = useState<ChartViewState>({
    visibleStartIndex: 0,
    visibleEndIndex: 0,
    candleWidth: DEFAULT_CANDLE_WIDTH,
  });
  const [crosshair, setCrosshair] = useState<{ x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState<{ x: number; startIndex: number } | null>(null);

  // Initialize view when data changes
  useEffect(() => {
    if (ohlcData.length > 0) {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const chartWidth = rect.width - 80;
      const visibleCandles = Math.floor(chartWidth / (viewState.candleWidth + viewState.candleWidth * 0.3));
      const clampedVisible = Math.max(MIN_VISIBLE_CANDLES, Math.min(ohlcData.length, visibleCandles));

      setViewState((prev) => ({
        ...prev,
        visibleStartIndex: Math.max(0, ohlcData.length - clampedVisible),
        visibleEndIndex: ohlcData.length - 1,
      }));
    }
  }, [ohlcData.length, interval]);

  // Draw chart
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || ohlcData.length === 0) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    drawCandlestickChart(
      ctx, 
      ohlcData, 
      rect.width, 
      rect.height, 
      interval, 
      viewState, 
      crosshair,
      historicalTrades,
      currentPosition,
      entryPrice,
      entryTimestamp,
      indicatorResults
    );
  }, [ohlcData, interval, viewState, crosshair, historicalTrades, currentPosition, entryPrice, entryTimestamp, indicatorResults]);

  // Zoom handler
  const handleZoom = useCallback((delta: number) => {
    setViewState((prev) => {
      const zoomFactor = delta > 0 ? 0.9 : 1.1;
      const newWidth = Math.max(MIN_CANDLE_WIDTH, Math.min(MAX_CANDLE_WIDTH, prev.candleWidth * zoomFactor));

      if (newWidth === prev.candleWidth) return prev;

      const canvas = canvasRef.current;
      const chartWidth = canvas ? canvas.getBoundingClientRect().width - 80 : 800;
      const totalCandleWidth = newWidth + newWidth * 0.3;
      const visibleCandles = Math.floor(chartWidth / totalCandleWidth);
      const clampedVisible = Math.max(MIN_VISIBLE_CANDLES, visibleCandles);

      const centerIndex = Math.floor((prev.visibleStartIndex + prev.visibleEndIndex) / 2);
      const halfVisible = Math.floor(clampedVisible / 2);

      let newStart = centerIndex - halfVisible;
      let newEnd = centerIndex + halfVisible;

      if (newStart < 0) {
        newStart = 0;
        newEnd = Math.min(ohlcData.length - 1, clampedVisible - 1);
      }
      if (newEnd >= ohlcData.length) {
        newEnd = ohlcData.length - 1;
        newStart = Math.max(0, ohlcData.length - clampedVisible);
      }

      return {
        candleWidth: newWidth,
        visibleStartIndex: newStart,
        visibleEndIndex: newEnd,
      };
    });
  }, [ohlcData.length]);

  // Reset view
  const handleResetView = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || ohlcData.length === 0) return;

    const rect = canvas.getBoundingClientRect();
    const chartWidth = rect.width - 80;
    const totalCandleWidth = DEFAULT_CANDLE_WIDTH + DEFAULT_CANDLE_WIDTH * 0.3;
    const visibleCandles = Math.floor(chartWidth / totalCandleWidth);
    const clampedVisible = Math.max(MIN_VISIBLE_CANDLES, Math.min(ohlcData.length, visibleCandles));

    setViewState({
      candleWidth: DEFAULT_CANDLE_WIDTH,
      visibleStartIndex: Math.max(0, ohlcData.length - clampedVisible),
      visibleEndIndex: ohlcData.length - 1,
    });
  }, [ohlcData.length]);

  // Mouse handlers
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX, startIndex: viewState.visibleStartIndex });
  }, [viewState.visibleStartIndex]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    setCrosshair({ x: e.clientX - rect.left, y: e.clientY - rect.top });

    if (isDragging && dragStart) {
      const deltaX = dragStart.x - e.clientX;
      const totalCandleWidth = viewState.candleWidth + viewState.candleWidth * 0.3;
      const deltaCandles = Math.round(deltaX / totalCandleWidth);

      if (deltaCandles !== 0) {
        const newStart = dragStart.startIndex + deltaCandles;
        const visibleCount = viewState.visibleEndIndex - viewState.visibleStartIndex;

        const clampedStart = Math.max(0, Math.min(ohlcData.length - 1 - visibleCount, newStart));
        const clampedEnd = clampedStart + visibleCount;

        setViewState((prev) => ({
          ...prev,
          visibleStartIndex: clampedStart,
          visibleEndIndex: clampedEnd,
        }));
      }
    }
  }, [isDragging, dragStart, viewState, ohlcData.length]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
    setDragStart(null);
  }, []);

  const handleMouseLeave = useCallback(() => {
    setCrosshair(null);
    setIsDragging(false);
    setDragStart(null);
  }, []);

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      handleZoom(e.deltaY);
    } else {
      const totalCandleWidth = viewState.candleWidth + viewState.candleWidth * 0.3;
      const deltaCandles = Math.round(e.deltaX / totalCandleWidth) || (e.deltaY > 0 ? 3 : -3);
      
      setViewState((prev) => {
        const visibleCount = prev.visibleEndIndex - prev.visibleStartIndex;
        let newStart = prev.visibleStartIndex + deltaCandles;
        let newEnd = prev.visibleEndIndex + deltaCandles;

        if (newStart < 0) {
          newStart = 0;
          newEnd = visibleCount;
        }
        if (newEnd >= ohlcData.length) {
          newEnd = ohlcData.length - 1;
          newStart = Math.max(0, ohlcData.length - 1 - visibleCount);
        }

        return { ...prev, visibleStartIndex: newStart, visibleEndIndex: newEnd };
      });
    }
  }, [handleZoom, viewState, ohlcData.length]);

  if (isLoading) {
    return (
      <div className="flex-1 bg-slate-800/50 rounded-lg border border-white/10 flex items-center justify-center min-h-[400px]">
        <Loader />
      </div>
    );
  }

  if (ohlcData.length === 0) {
    return (
      <div className="flex-1 bg-slate-800/50 rounded-lg border border-white/10 flex items-center justify-center min-h-[400px]">
        <div className="text-white/40 text-sm">Select a coin to view chart</div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-slate-800/50 rounded-lg border border-white/10 overflow-hidden min-h-[400px]">
      {/* Chart controls */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-white/10">
        <div className="text-xs text-white/40">
          {ohlcData.length} candles • Showing {viewState.visibleEndIndex - viewState.visibleStartIndex + 1}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => handleZoom(100)}
            className="p-1.5 text-white/50 hover:text-white hover:bg-white/10 rounded transition-colors"
            title="Zoom Out"
          >
            <BiZoomOut size={16} />
          </button>
          <button
            type="button"
            onClick={() => handleZoom(-100)}
            className="p-1.5 text-white/50 hover:text-white hover:bg-white/10 rounded transition-colors"
            title="Zoom In"
          >
            <BiZoomIn size={16} />
          </button>
          <button
            type="button"
            onClick={handleResetView}
            className="p-1.5 text-white/50 hover:text-white hover:bg-white/10 rounded transition-colors"
            title="Reset View"
          >
            <BiReset size={16} />
          </button>
        </div>
      </div>

      {/* Canvas */}
      <div
        ref={containerRef}
        className="relative flex-1 cursor-crosshair"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseLeave}
        onWheel={handleWheel}
      >
        <canvas ref={canvasRef} className="w-full h-full" style={{ width: '100%', height: '100%' }} />
      </div>

      {/* Hint */}
      <div className="px-4 py-1.5 text-[10px] text-white/30 text-center border-t border-white/10">
        Drag to pan • Scroll to navigate • Ctrl+Scroll to zoom
      </div>
    </div>
  );
};

// ============= Main Component =============

export const StrategyRunner: React.FC = () => {
  const { strategies } = useTradingStrategyStore();
  const { data: coinList = [] } = useCoinListQuery();
  const runnerStore = useStrategyRunnerStore();
  const runnerFn = useStrategyRunnerStoreFn();

  const {
    isRunning,
    selectedStrategyId,
    selectedCoin,
    selectedInterval,
    signals,
    nextRefetchTime,
    currentPosition,
    entryPrice,
    entryTimestamp,
  } = runnerStore;

  // Indicator state
  const [indicators, setIndicators] = useState<IndicatorConfig[]>([]);
  const [isIndicatorMenuOpen, setIsIndicatorMenuOpen] = useState(false);

  // Close indicator menu when clicking outside
  useEffect(() => {
    if (!isIndicatorMenuOpen) return;
    const handleClickOutside = () => setIsIndicatorMenuOpen(false);
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [isIndicatorMenuOpen]);

  // OHLC data query
  const { data: ohlcData = [], refetch, isLoading, isFetching } = useOHLCQuery(selectedCoin, selectedInterval);

  // Calculate indicator results
  const indicatorResults = useMemo<IndicatorResult[]>(() => {
    if (!ohlcData || ohlcData.length === 0) return [];
    return indicators.map((config) => calculateIndicator(ohlcData, config));
  }, [ohlcData, indicators]);

  // Indicator management functions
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

  // Get selected strategy
  const selectedStrategy = useMemo(
    () => strategies.find((s) => s.id === selectedStrategyId) || null,
    [strategies, selectedStrategyId]
  );

  // Get selected coin info for display
  const selectedCoinInfo = useMemo(
    () => coinList.find((c) => c.symbol.toLowerCase() === selectedCoin?.toLowerCase()),
    [coinList, selectedCoin]
  );

  // Current price and price change
  const { currentPrice, priceChange, priceChangePercent } = useMemo(() => {
    if (!ohlcData || ohlcData.length === 0) {
      return { currentPrice: null, priceChange: 0, priceChangePercent: 0 };
    }
    const current = ohlcData[ohlcData.length - 1].close;
    const first = ohlcData[0].open;
    const change = current - first;
    const changePercent = (change / first) * 100;
    return { currentPrice: current, priceChange: change, priceChangePercent: changePercent };
  }, [ohlcData]);

  const isPositive = priceChangePercent >= 0;

  // Active (non-dismissed) signals
  const activeSignals = useMemo(() => signals.filter((s) => !s.dismissed), [signals]);

  // Historical trades from backtest
  const historicalBacktest = useMemo(() => {
    if (!selectedStrategy || !ohlcData || ohlcData.length < 10) return null;
    try {
      return runBacktest(selectedStrategy, ohlcData);
    } catch (error) {
      console.error('Backtest failed:', error);
      return null;
    }
  }, [selectedStrategy, ohlcData]);

  // Historical trades (closed trades from backtest)
  const historicalTrades = useMemo(() => {
    if (!historicalBacktest) return [];
    // Return all trades except the last open one (which we track live)
    return historicalBacktest.trades.filter(t => t.status !== 'open' || t.exitPrice !== undefined);
  }, [historicalBacktest]);

  // Find current open position from historical backtest
  const backtestOpenTrade = useMemo(() => {
    if (!historicalBacktest) return null;
    const openTrade = historicalBacktest.trades.find(t => t.status === 'open' && t.exitPrice === undefined);
    return openTrade || null;
  }, [historicalBacktest]);

  // Sync backtest open position with runner state (only when not running)
  useEffect(() => {
    if (isRunning) return; // Don't overwrite while running
    
    if (backtestOpenTrade && currentPosition === 'none') {
      // If backtest found an open position and runner doesn't have one, sync it
      const pos = backtestOpenTrade.direction === 'long' ? 'long' : 'short';
      runnerFn.setPosition(pos, backtestOpenTrade.entryPrice, backtestOpenTrade.entryTimestamp);
    }
  }, [backtestOpenTrade, isRunning, currentPosition, runnerFn]);

  // Last checked candle timestamp to avoid duplicate signals
  const lastCheckedCandleRef = useRef<number | null>(null);

  // Handle strategy execution
  const executeStrategy = useCallback(() => {
    if (!selectedStrategy || !ohlcData || ohlcData.length < 2) return;

    const lastCandle = ohlcData[ohlcData.length - 1];

    // Avoid duplicate signals for the same candle
    if (lastCheckedCandleRef.current === lastCandle.timestamp) return;
    lastCheckedCandleRef.current = lastCandle.timestamp;

    const result = evaluateStrategyLive(selectedStrategy, ohlcData, currentPosition, entryPrice);

    if (result.hasSignal && result.signalType) {
      runnerFn.addSignal({
        strategyId: selectedStrategy.id,
        strategyName: selectedStrategy.name,
        type: result.signalType,
        timestamp: result.timestamp,
        price: result.price,
        candleTimestamp: result.candleTimestamp,
      });

      if (result.signalType === 'buy') {
        runnerFn.setPosition('long', result.price, result.timestamp);
      } else {
        runnerFn.setPosition('none', null, null);
      }

      if (Notification.permission === 'granted') {
        new Notification(`${result.signalType.toUpperCase()} Signal - ${selectedStrategy.name}`, {
          body: `Price: $${result.price.toLocaleString()}`,
          icon: result.signalType === 'buy' ? '📈' : '📉',
        });
      }
    }
  }, [selectedStrategy, ohlcData, currentPosition, entryPrice, runnerFn]);

  // Handle refetch completion
  const handleRefetchComplete = useCallback(async () => {
    if (!isRunning) return;
    await refetch();
    runnerFn.setLastRefetchTime(Date.now());
  }, [isRunning, refetch, runnerFn]);

  // Execute strategy when data changes
  useEffect(() => {
    if (isRunning && ohlcData && selectedStrategy) {
      executeStrategy();
    }
  }, [isRunning, ohlcData, selectedStrategy, executeStrategy]);

  // Request notification permission
  useEffect(() => {
    if (Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  // Start/Stop runner
  const handleToggleRunner = useCallback(() => {
    if (isRunning) {
      runnerFn.stopRunner();
    } else {
      if (!selectedStrategyId || !selectedCoin) {
        alert('Please select a strategy and coin first');
        return;
      }
      lastCheckedCandleRef.current = null;
      runnerFn.startRunner();
    }
  }, [isRunning, selectedStrategyId, selectedCoin, runnerFn]);

  // Manual refetch
  const handleManualRefetch = useCallback(async () => {
    await refetch();
    runnerFn.setLastRefetchTime(Date.now());
  }, [refetch, runnerFn]);

  return (
    <div className="h-full flex flex-col p-4 gap-4 overflow-hidden">
      {/* Main Content */}
      <div className="flex-1 flex gap-4 min-h-0">
        {/* Chart Area - with left sidebar for indicators */}
        <div className="flex-1 bg-slate-800/50 rounded-xl border border-white/10 flex overflow-hidden min-w-0">
          {/* Left Sidebar - Indicator Panel */}
          <div className="w-48 flex-shrink-0 border-r border-white/10 p-3 flex flex-col">
            <div className="flex flex-col gap-2 flex-1 overflow-y-auto">
              {/* Header with Add button */}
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

              {/* Active indicators list */}
              {indicators.length > 0 && (
                <div className="space-y-1">
                  {indicators.map((indicator) => (
                    <IndicatorItem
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

          {/* Main Chart Area */}
          <div className="flex-1 flex flex-col p-5 min-w-0">
            {/* Header with coin info and controls */}
            <div className="flex items-start justify-between mb-4">
            <div>
              <div className="flex items-center gap-3 mb-2">
                {selectedCoinInfo?.image && (
                  <img src={selectedCoinInfo.image} alt={selectedCoinInfo.name} className="w-8 h-8 rounded-full" />
                )}
                <CoinSelectorRunner
                  selectedCoinSymbol={selectedCoin}
                  onSelect={runnerFn.setSelectedCoin}
                  disabled={isRunning}
                />
              </div>
              {currentPrice && (
                <div className="flex items-baseline gap-3">
                  <span className="text-3xl font-bold text-white">{formatPrice(currentPrice)}</span>
                  <span className={cn('text-sm font-medium', isPositive ? 'text-green-400' : 'text-red-400')}>
                    {isPositive ? '+' : ''}{priceChangePercent.toFixed(2)}%
                  </span>
                  {isRunning && (
                    <div className="flex items-center gap-2 px-2 py-1 bg-green-500/20 rounded">
                      <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
                      <span className="text-xs text-green-400">Running</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-col items-end gap-2">
              <IntervalSelector
                selectedInterval={selectedInterval}
                onSelect={runnerFn.setSelectedInterval}
                disabled={isRunning}
              />
              <div className="flex items-center gap-2">
                {isRunning && <Countdown targetTime={nextRefetchTime} onComplete={handleRefetchComplete} />}
                <button
                  onClick={handleManualRefetch}
                  disabled={isFetching}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-700/50 hover:bg-slate-700 rounded-lg text-xs text-white/80 transition-colors disabled:opacity-50"
                >
                  <BiRefresh className={cn('w-3.5 h-3.5', isFetching && 'animate-spin')} />
                  Refresh
                </button>
              </div>
            </div>
          </div>

          {/* Strategy selector and controls */}
          <div className="flex items-center justify-between mb-4">
            <StrategySelector
              strategies={strategies}
              selectedId={selectedStrategyId}
              onSelect={runnerFn.setSelectedStrategy}
              disabled={isRunning}
            />
            <button
              onClick={handleToggleRunner}
              className={cn(
                'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors',
                isRunning
                  ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30'
                  : 'bg-green-500/20 text-green-400 hover:bg-green-500/30'
              )}
            >
              {isRunning ? (
                <>
                  <BiStop className="w-4 h-4" />
                  Stop Strategy
                </>
              ) : (
                <>
                  <BiPlay className="w-4 h-4" />
                  Start Strategy
                </>
              )}
            </button>
          </div>

          {/* Position Display */}
          {currentPosition !== 'none' && (
            <div className="mb-4">
              <PositionDisplay
                position={currentPosition}
                entryPrice={entryPrice}
                currentPrice={currentPrice}
                entryTimestamp={entryTimestamp}
              />
            </div>
          )}

          {/* Chart */}
          <CandlestickChart 
            ohlcData={ohlcData} 
            interval={selectedInterval} 
            isLoading={isLoading}
            historicalTrades={historicalTrades}
            currentPosition={currentPosition}
            entryPrice={entryPrice}
            entryTimestamp={entryTimestamp}
            indicatorResults={indicatorResults}
          />
          </div>
        </div>

        {/* Signals Panel */}
        <SignalsPanel 
          liveSignals={signals}
          historicalTrades={historicalTrades}
          onDismissSignal={runnerFn.dismissSignal}
          onClearSignals={runnerFn.clearSignals}
          activeSignalsCount={activeSignals.length}
          backtestStats={historicalBacktest?.stats ? {
            totalTrades: historicalBacktest.stats.totalTrades,
            winRate: historicalBacktest.stats.winRate,
            totalPnlPercent: historicalBacktest.stats.totalPnlPercent,
          } : null}
        />
      </div>

      {/* Active Signal Toasts */}
      <div className="fixed bottom-4 right-4 flex flex-col gap-2 z-50">
        {activeSignals.slice(0, 3).map((signal) => (
          <SignalToast key={signal.id} signal={signal} onDismiss={() => runnerFn.dismissSignal(signal.id)} />
        ))}
      </div>
    </div>
  );
};
