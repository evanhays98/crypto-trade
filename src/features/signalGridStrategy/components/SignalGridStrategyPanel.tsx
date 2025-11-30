import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { cn } from '@/shared/utils/cn';
import {
  BiPlus,
  BiTrash,
  BiRefresh,
  BiTrendingUp,
  BiTrendingDown,
  BiInfoCircle,
} from 'react-icons/bi';
import {
  useSignalGridStrategyStore,
  useSignalGridStrategyStoreFn,
} from '@/features/signalGridStrategy/store/signalGridStrategyStoreHooks';
import {
  SignalGridConfig,
  SignalGridBacktestResult,
  SignalGridTrade,
} from '@/features/signalGridStrategy/types/signalGridTypes';
import { runSignalGridBacktest } from '@/features/signalGridStrategy/services/signalGridBacktest';
import { SignalGridChart } from './SignalGridChart';
import { OHLCPoint } from '@/features/crypto/types/crypto';
import { Loader } from '@/shared/components/Loader';

// ============= Helper Functions =============

const formatPrice = (price: number): string => {
  if (price >= 1000) return `$${price.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
  if (price >= 1) return `$${price.toFixed(2)}`;
  return `$${price.toFixed(6)}`;
};

const formatPercent = (value: number): string => {
  const sign = value >= 0 ? '+' : '';
  return `${sign}${value.toFixed(2)}%`;
};

const formatMoney = (value: number): string => {
  const sign = value >= 0 ? '+' : '';
  return `${sign}$${Math.abs(value).toFixed(2)}`;
};

// ============= How It Works Explanation =============

const HowItWorksExplanation: React.FC = () => {
  return (
    <div className="space-y-4 text-sm">
      {/* Visual Diagram */}
      <div className="bg-slate-700/30 rounded-lg p-4">
        <div className="text-white/60 text-xs mb-3 text-center">Signal Grid Trading</div>
        <div className="relative h-32 border border-white/10 rounded bg-slate-800/50 p-2">
          <div className="text-[10px] text-white/50 mb-2">
            When SuperTrend turns <span className="text-green-400">bullish</span> → Open trade
          </div>
          <div className="flex items-center gap-2 text-[10px]">
            <div className="w-3 h-3 bg-green-500 rounded-full" />
            <span className="text-white/60">Entry at signal price</span>
          </div>
          <div className="flex items-center gap-2 text-[10px] mt-1">
            <div className="w-3 h-0.5 bg-green-400" />
            <span className="text-white/60">Take Profit: +1%</span>
          </div>
          <div className="flex items-center gap-2 text-[10px] mt-1">
            <div className="w-3 h-0.5 bg-red-400" />
            <span className="text-white/60">Stop Loss: -10%</span>
          </div>
          <div className="mt-2 text-[10px] text-orange-400">
            ⚠️ New trade only if last open trade is 0.5% higher
          </div>
        </div>
      </div>

      {/* Step by step */}
      <div className="space-y-3">
        <div className="flex gap-3">
          <div className="w-6 h-6 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center text-xs font-bold shrink-0">
            1
          </div>
          <div>
            <div className="text-white font-medium">SuperTrend Signal</div>
            <div className="text-white/50 text-xs">
              Opens a trade when SuperTrend indicator flips from bearish to bullish.
            </div>
          </div>
        </div>

        <div className="flex gap-3">
          <div className="w-6 h-6 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center text-xs font-bold shrink-0">
            2
          </div>
          <div>
            <div className="text-white font-medium">Fixed Trade Size</div>
            <div className="text-white/50 text-xs">
              Each trade uses a fixed amount (e.g., €10), making risk predictable.
            </div>
          </div>
        </div>

        <div className="flex gap-3">
          <div className="w-6 h-6 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center text-xs font-bold shrink-0">
            3
          </div>
          <div>
            <div className="text-white font-medium">TP/SL Management</div>
            <div className="text-white/50 text-xs">
              Each trade has Take Profit (1%) and Stop Loss (10%) levels.
            </div>
          </div>
        </div>

        <div className="flex gap-3">
          <div className="w-6 h-6 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center text-xs font-bold shrink-0">
            4
          </div>
          <div>
            <div className="text-white font-medium">Spacing Rule</div>
            <div className="text-white/50 text-xs">
              New trades only open if the last open trade's entry is 0.5% higher, preventing
              clustering.
            </div>
          </div>
        </div>
      </div>

      {/* Key points */}
      <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-3">
        <div className="text-green-400 font-medium text-xs mb-1">✓ Best For</div>
        <div className="text-white/60 text-xs">
          Volatile markets with clear trend reversals, accumulating positions during dips.
        </div>
      </div>

      <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3">
        <div className="text-red-400 font-medium text-xs mb-1">✗ Avoid When</div>
        <div className="text-white/60 text-xs">
          Strong continuous downtrends (multiple stop losses), very low volatility.
        </div>
      </div>
    </div>
  );
};

// ============= Config Editor =============

interface ConfigEditorProps {
  config: SignalGridConfig;
  onRunBacktest: () => void;
}

const ConfigEditor: React.FC<ConfigEditorProps> = ({ config, onRunBacktest }) => {
  const {
    updateConfigName,
    updateAmountPerTrade,
    updateTakeProfitPercent,
    updateStopLossPercent,
    updateMinSpacingPercent,
    updateSupertrendPeriod,
    updateSupertrendMultiplier,
    updateFeePercent,
    deleteConfig,
  } = useSignalGridStrategyStoreFn();

  const [localConfig, setLocalConfig] = useState({
    name: config.name,
    amountPerTrade: config.amountPerTrade.toString(),
    takeProfitPercent: config.takeProfitPercent.toString(),
    stopLossPercent: config.stopLossPercent.toString(),
    minSpacingPercent: config.minSpacingPercent.toString(),
    supertrendPeriod: config.supertrendPeriod.toString(),
    supertrendMultiplier: config.supertrendMultiplier.toString(),
    feePercent: config.feePercent.toString(),
  });

  useEffect(() => {
    setLocalConfig({
      name: config.name,
      amountPerTrade: config.amountPerTrade.toString(),
      takeProfitPercent: config.takeProfitPercent.toString(),
      stopLossPercent: config.stopLossPercent.toString(),
      minSpacingPercent: config.minSpacingPercent.toString(),
      supertrendPeriod: config.supertrendPeriod.toString(),
      supertrendMultiplier: config.supertrendMultiplier.toString(),
      feePercent: config.feePercent.toString(),
    });
  }, [config]);

  const handleApply = () => {
    const amount = parseFloat(localConfig.amountPerTrade);
    const tp = parseFloat(localConfig.takeProfitPercent);
    const sl = parseFloat(localConfig.stopLossPercent);
    const spacing = parseFloat(localConfig.minSpacingPercent);
    const period = parseInt(localConfig.supertrendPeriod);
    const multiplier = parseFloat(localConfig.supertrendMultiplier);
    const fee = parseFloat(localConfig.feePercent);

    if (!isNaN(amount) && amount > 0) {
      updateAmountPerTrade(config.id, amount);
    }
    if (!isNaN(tp) && tp > 0) {
      updateTakeProfitPercent(config.id, tp);
    }
    if (!isNaN(sl) && sl > 0) {
      updateStopLossPercent(config.id, sl);
    }
    if (!isNaN(spacing) && spacing >= 0) {
      updateMinSpacingPercent(config.id, spacing);
    }
    if (!isNaN(period) && period > 0) {
      updateSupertrendPeriod(config.id, period);
    }
    if (!isNaN(multiplier) && multiplier > 0) {
      updateSupertrendMultiplier(config.id, multiplier);
    }
    if (!isNaN(fee) && fee >= 0) {
      updateFeePercent(config.id, fee);
    }
    if (localConfig.name.trim()) {
      updateConfigName(config.id, localConfig.name.trim());
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BiTrendingUp className="text-green-400" size={20} />
          <input
            type="text"
            value={localConfig.name}
            onChange={(e) => setLocalConfig((prev) => ({ ...prev, name: e.target.value }))}
            className="bg-transparent text-white font-medium text-lg outline-none border-b border-transparent hover:border-white/20 focus:border-blue-500"
          />
        </div>
        <button
          onClick={() => deleteConfig(config.id)}
          className="p-2 text-white/40 hover:text-red-400 transition-colors"
        >
          <BiTrash size={18} />
        </button>
      </div>

      {/* Trade Settings */}
      <div className="space-y-3">
        <h4 className="text-white/60 text-xs uppercase tracking-wider">Trade Settings</h4>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-white/50 text-xs mb-1 block">Amount per Trade ($)</label>
            <input
              type="number"
              value={localConfig.amountPerTrade}
              onChange={(e) => setLocalConfig((prev) => ({ ...prev, amountPerTrade: e.target.value }))}
              className="w-full px-3 py-2 bg-slate-700/50 text-white rounded-lg border border-white/10 outline-none focus:border-blue-500"
              min={1}
            />
          </div>
          <div>
            <label className="text-white/50 text-xs mb-1 block">Trading Fee (%)</label>
            <input
              type="number"
              value={localConfig.feePercent}
              onChange={(e) => setLocalConfig((prev) => ({ ...prev, feePercent: e.target.value }))}
              className="w-full px-3 py-2 bg-slate-700/50 text-white rounded-lg border border-white/10 outline-none focus:border-blue-500"
              min={0}
              max={5}
              step={0.01}
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="text-white/50 text-xs mb-1 block">Take Profit (%)</label>
            <input
              type="number"
              value={localConfig.takeProfitPercent}
              onChange={(e) => setLocalConfig((prev) => ({ ...prev, takeProfitPercent: e.target.value }))}
              className="w-full px-3 py-2 bg-slate-700/50 text-white rounded-lg border border-white/10 outline-none focus:border-blue-500"
              min={0.1}
              step={0.1}
            />
          </div>
          <div>
            <label className="text-white/50 text-xs mb-1 block">Stop Loss (%)</label>
            <input
              type="number"
              value={localConfig.stopLossPercent}
              onChange={(e) => setLocalConfig((prev) => ({ ...prev, stopLossPercent: e.target.value }))}
              className="w-full px-3 py-2 bg-slate-700/50 text-white rounded-lg border border-white/10 outline-none focus:border-blue-500"
              min={0.1}
              step={0.1}
            />
          </div>
          <div>
            <label className="text-white/50 text-xs mb-1 block">Min Spacing (%)</label>
            <input
              type="number"
              value={localConfig.minSpacingPercent}
              onChange={(e) => setLocalConfig((prev) => ({ ...prev, minSpacingPercent: e.target.value }))}
              className="w-full px-3 py-2 bg-slate-700/50 text-white rounded-lg border border-white/10 outline-none focus:border-blue-500"
              min={0}
              step={0.1}
            />
          </div>
        </div>
      </div>

      {/* SuperTrend Settings */}
      <div className="space-y-3">
        <h4 className="text-white/60 text-xs uppercase tracking-wider">SuperTrend Indicator</h4>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-white/50 text-xs mb-1 block">Period</label>
            <input
              type="number"
              value={localConfig.supertrendPeriod}
              onChange={(e) => setLocalConfig((prev) => ({ ...prev, supertrendPeriod: e.target.value }))}
              className="w-full px-3 py-2 bg-slate-700/50 text-white rounded-lg border border-white/10 outline-none focus:border-blue-500"
              min={1}
            />
          </div>
          <div>
            <label className="text-white/50 text-xs mb-1 block">Multiplier</label>
            <input
              type="number"
              value={localConfig.supertrendMultiplier}
              onChange={(e) =>
                setLocalConfig((prev) => ({ ...prev, supertrendMultiplier: e.target.value }))
              }
              className="w-full px-3 py-2 bg-slate-700/50 text-white rounded-lg border border-white/10 outline-none focus:border-blue-500"
              min={0.1}
              step={0.1}
            />
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex gap-2">
        <button
          onClick={handleApply}
          className="flex-1 px-4 py-2 bg-slate-600 hover:bg-slate-500 text-white rounded-lg transition-colors"
        >
          Apply Changes
        </button>
        <button
          onClick={onRunBacktest}
          className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors flex items-center justify-center gap-2"
        >
          <BiRefresh size={18} />
          Run Backtest
        </button>
      </div>
    </div>
  );
};

// ============= Backtest Results Display =============

interface BacktestResultsProps {
  result: SignalGridBacktestResult;
  context: {
    coinName: string;
    coinSymbol: string;
    interval: string;
    candleCount: number;
    startDate: string;
    endDate: string;
  } | null;
}

const BacktestResults: React.FC<BacktestResultsProps> = ({ result, context }) => {
  const { stats, trades } = result;
  const [showAllTrades, setShowAllTrades] = useState(false);

  const displayTrades = showAllTrades ? trades : trades.slice(-20);

  return (
    <div className="space-y-4">
      {/* Backtest Context Banner */}
      {context && (
        <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg">
          <div className="text-blue-400 text-xs font-medium mb-1">Backtest Context</div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
            <span className="text-white">
              <span className="text-white/50">Token:</span>{' '}
              <span className="font-medium">{context.coinName}</span>
              <span className="text-white/40 uppercase ml-1">({context.coinSymbol})</span>
            </span>
            <span className="text-white">
              <span className="text-white/50">Timeframe:</span>{' '}
              <span className="font-medium text-blue-400">{context.interval}</span>
            </span>
            <span className="text-white">
              <span className="text-white/50">Period:</span>{' '}
              <span className="font-medium">{context.startDate} → {context.endDate}</span>
            </span>
            <span className="text-white">
              <span className="text-white/50">Candles:</span>{' '}
              <span className="font-medium">{context.candleCount}</span>
            </span>
          </div>
        </div>
      )}

      {/* Main Stats */}
      <div className="grid grid-cols-2 gap-3">
        <div className="p-4 bg-slate-700/30 rounded-lg">
          <div className="text-white/40 text-xs mb-1">Total Return</div>
          <div
            className={cn(
              'text-2xl font-bold',
              stats.totalReturn >= 0 ? 'text-green-400' : 'text-red-400'
            )}
          >
            {formatMoney(stats.totalReturn)}
          </div>
          <div
            className={cn(
              'text-sm',
              stats.totalReturnPercent >= 0 ? 'text-green-400/70' : 'text-red-400/70'
            )}
          >
            {formatPercent(stats.totalReturnPercent)}
          </div>
        </div>

        <div className="p-4 bg-slate-700/30 rounded-lg">
          <div className="text-white/40 text-xs mb-1">Win Rate <span className="text-white/30">(resolved only)</span></div>
          <div
            className={cn('text-2xl font-bold', stats.winRate >= 50 ? 'text-green-400' : 'text-red-400')}
          >
            {stats.closedTrades > 0 ? `${stats.winRate.toFixed(1)}%` : 'N/A'}
          </div>
          <div className="text-white/50 text-sm">
            {stats.winningTrades}W / {stats.losingTrades}L
          </div>
        </div>
      </div>

      {/* Secondary Stats */}
      <div className="grid grid-cols-4 gap-2">
        <div className="p-3 bg-slate-700/20 rounded-lg text-center">
          <div className="text-white/40 text-xs">Total Trades</div>
          <div className="text-white font-medium">{stats.totalTrades}</div>
        </div>
        <div className="p-3 bg-orange-500/10 border border-orange-500/20 rounded-lg text-center">
          <div className="text-orange-400/70 text-xs">Holding</div>
          <div className="text-orange-400 font-medium">{stats.openTrades}</div>
        </div>
        <div className="p-3 bg-slate-700/20 rounded-lg text-center">
          <div className="text-white/40 text-xs">Profit Factor</div>
          <div className="text-white font-medium">
            {stats.profitFactor === Infinity ? '∞' : stats.profitFactor.toFixed(2)}
          </div>
        </div>
        <div className="p-3 bg-slate-700/20 rounded-lg text-center">
          <div className="text-white/40 text-xs">Max Drawdown</div>
          <div className="text-red-400 font-medium">-{stats.maxDrawdownPercent.toFixed(2)}%</div>
        </div>
      </div>

      {/* Detailed Stats */}
      <div className="grid grid-cols-3 gap-2">
        <div className="p-3 bg-slate-700/20 rounded-lg">
          <div className="text-white/40 text-xs">Average Win</div>
          <div className="text-green-400 font-medium">{formatMoney(stats.averageWin)}</div>
        </div>
        <div className="p-3 bg-slate-700/20 rounded-lg">
          <div className="text-white/40 text-xs">Average Loss</div>
          <div className="text-red-400 font-medium">-{formatMoney(stats.averageLoss)}</div>
        </div>
        <div className="p-3 bg-slate-700/20 rounded-lg">
          <div className="text-white/40 text-xs">Blocked by Spacing</div>
          <div className="text-orange-400 font-medium">{stats.tradesBlockedBySpacing}</div>
        </div>
      </div>

      {/* Best/Worst */}
      <div className="grid grid-cols-2 gap-2">
        <div className="p-3 bg-green-500/10 border border-green-500/20 rounded-lg">
          <div className="text-green-400/60 text-xs">Best Trade</div>
          <div className="text-green-400 font-medium">{formatMoney(stats.bestTrade)}</div>
        </div>
        <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg">
          <div className="text-red-400/60 text-xs">Worst Trade</div>
          <div className="text-red-400 font-medium">{formatMoney(stats.worstTrade)}</div>
        </div>
      </div>

      {/* Fees */}
      <div className="p-3 bg-slate-700/20 rounded-lg">
        <div className="text-white/40 text-xs">Total Fees Paid</div>
        <div className="text-white/70 font-medium">${stats.totalFeesPaid.toFixed(2)}</div>
      </div>

      {/* Trade History */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="text-white/60 text-xs uppercase tracking-wider">Trade History</h4>
          {trades.length > 20 && (
            <button
              onClick={() => setShowAllTrades(!showAllTrades)}
              className="text-blue-400 text-xs hover:underline"
            >
              {showAllTrades ? 'Show Recent' : `Show All (${trades.length})`}
            </button>
          )}
        </div>
        <div className="max-h-64 overflow-y-auto space-y-1">
          {displayTrades.map((trade) => (
            <TradeRow key={trade.id} trade={trade} />
          ))}
        </div>
      </div>
    </div>
  );
};

// ============= Trade Row =============

interface TradeRowProps {
  trade: SignalGridTrade;
}

const TradeRow: React.FC<TradeRowProps> = ({ trade }) => {
  const isProfitable = (trade.pnlAbsolute ?? 0) >= 0;
  const isOpen = trade.status === 'open';

  return (
    <div
      className={cn(
        'flex items-center gap-2 px-3 py-2 rounded-lg text-xs',
        isOpen
          ? 'bg-orange-500/10 border border-orange-500/20'
          : isProfitable
          ? 'bg-green-500/5 border border-green-500/10'
          : 'bg-red-500/5 border border-red-500/10'
      )}
    >
      <div
        className={cn(
          'w-2 h-2 rounded-full',
          isOpen ? 'bg-orange-400' : isProfitable ? 'bg-green-400' : 'bg-red-400'
        )}
      />
      <div className="flex-1">
        <div className="text-white/80">
          Entry: {formatPrice(trade.entryPrice)}
          {trade.exitPrice && ` → Exit: ${formatPrice(trade.exitPrice)}`}
        </div>
        <div className="text-white/40">
          {new Date(trade.entryTimestamp).toLocaleString()}
          {isOpen && (
            <span className="ml-2 px-1.5 py-0.5 rounded text-[10px] bg-orange-500/20 text-orange-400">
              HOLDING
            </span>
          )}
          {trade.exitReason && (
            <span
              className={cn(
                'ml-2 px-1.5 py-0.5 rounded text-[10px]',
                trade.exitReason === 'take_profit'
                  ? 'bg-green-500/20 text-green-400'
                  : 'bg-red-500/20 text-red-400'
              )}
            >
              {trade.exitReason === 'take_profit' ? 'TP' : 'SL'}
            </span>
          )}
        </div>
      </div>
      <div className={cn('font-medium', isOpen ? 'text-orange-400' : isProfitable ? 'text-green-400' : 'text-red-400')}>
        {isOpen ? 'HOLDING' : formatMoney(trade.pnlAbsolute ?? 0)}
      </div>
    </div>
  );
};

// ============= Main Panel =============

interface SignalGridStrategyPanelProps {
  ohlcData: OHLCPoint[];
  coinName: string;
  coinSymbol: string;
  interval: string;
  className?: string;
}

export const SignalGridStrategyPanel: React.FC<SignalGridStrategyPanelProps> = ({
  ohlcData,
  coinName,
  coinSymbol,
  interval,
  className,
}) => {
  const { configs, activeConfigId, backtestResults, isBacktesting } = useSignalGridStrategyStore();
  const { createDefaultConfig, setActiveConfig, setBacktestResult, setIsBacktesting } =
    useSignalGridStrategyStoreFn();

  const [showHelp, setShowHelp] = useState(false);
  
  // Store backtest context when running
  const [backtestContext, setBacktestContext] = useState<{
    coinName: string;
    coinSymbol: string;
    interval: string;
    candleCount: number;
    startDate: string;
    endDate: string;
  } | null>(null);

  const activeConfig = useMemo(
    () => configs.find((c) => c.id === activeConfigId) ?? null,
    [configs, activeConfigId]
  );

  const activeResult = useMemo(
    () => (activeConfigId ? backtestResults.get(activeConfigId) : undefined),
    [activeConfigId, backtestResults]
  );

  const handleRunBacktest = useCallback(() => {
    if (!activeConfig || ohlcData.length === 0) return;

    setIsBacktesting(true);
    
    // Save backtest context
    const startDate = new Date(ohlcData[0].timestamp).toLocaleDateString();
    const endDate = new Date(ohlcData[ohlcData.length - 1].timestamp).toLocaleDateString();
    setBacktestContext({
      coinName,
      coinSymbol,
      interval,
      candleCount: ohlcData.length,
      startDate,
      endDate,
    });
    
    // Run in next tick to allow UI to update
    setTimeout(() => {
      const result = runSignalGridBacktest(ohlcData, activeConfig, 10000);
      setBacktestResult(activeConfig.id, result);
      setIsBacktesting(false);
    }, 10);
  }, [activeConfig, ohlcData, coinName, coinSymbol, interval, setBacktestResult, setIsBacktesting]);

  const handleCreateConfig = () => {
    createDefaultConfig();
  };

  return (
    <div className={cn('flex flex-col h-full', className)}>
      {/* Config List */}
      <div className="flex items-center gap-2 p-3 border-b border-white/10 overflow-x-auto">
        {configs.map((config) => (
          <button
            key={config.id}
            onClick={() => setActiveConfig(config.id)}
            className={cn(
              'px-3 py-1.5 rounded-lg text-sm whitespace-nowrap transition-colors',
              activeConfigId === config.id
                ? 'bg-blue-500 text-white'
                : 'bg-slate-700/50 text-white/60 hover:text-white hover:bg-slate-700'
            )}
          >
            {config.name}
          </button>
        ))}
        <button
          onClick={handleCreateConfig}
          className="p-1.5 rounded-lg bg-slate-700/50 text-white/60 hover:text-white hover:bg-slate-700 transition-colors"
        >
          <BiPlus size={18} />
        </button>
        <button
          onClick={() => setShowHelp(!showHelp)}
          className={cn(
            'ml-auto p-1.5 rounded-lg transition-colors',
            showHelp
              ? 'bg-blue-500 text-white'
              : 'bg-slate-700/50 text-white/60 hover:text-white hover:bg-slate-700'
          )}
          title="How it works"
        >
          <BiInfoCircle size={18} />
        </button>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Panel - Config & Results */}
        <div className="w-96 border-r border-white/10 overflow-y-auto p-4 space-y-6">
          {showHelp ? (
            <HowItWorksExplanation />
          ) : activeConfig ? (
            <>
              <ConfigEditor config={activeConfig} onRunBacktest={handleRunBacktest} />
              {isBacktesting && (
                <div className="flex items-center justify-center py-8">
                  <Loader />
                  <span className="ml-2 text-white/60">Running backtest...</span>
                </div>
              )}
              {activeResult && !isBacktesting && <BacktestResults result={activeResult} context={backtestContext} />}
            </>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <BiTrendingUp className="text-white/20 mb-4" size={48} />
              <p className="text-white/50 mb-4">No strategy configured</p>
              <button
                onClick={handleCreateConfig}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors flex items-center gap-2"
              >
                <BiPlus size={18} />
                Create Strategy
              </button>
            </div>
          )}
        </div>

        {/* Right Panel - Chart */}
        <div className="flex-1 flex flex-col">
          {activeResult ? (
            <SignalGridChart
              ohlcData={ohlcData}
              backtestResult={activeResult}
              className="flex-1"
            />
          ) : (
            <div className="flex-1 flex items-center justify-center bg-slate-800/50">
              <p className="text-white/40">Run a backtest to see the chart</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SignalGridStrategyPanel;
