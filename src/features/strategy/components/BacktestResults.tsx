import React, { useState } from 'react';
import { cn } from '@/shared/utils/cn';
import { useStrategyStore } from '@/features/strategy/store/strategyStoreHooks';
import { Trade } from '@/features/strategy/types/strategy';
import { BiChevronDown, BiChevronUp } from 'react-icons/bi';

interface Props {
  className?: string;
}

const formatDate = (timestamp: number): string => {
  return new Date(timestamp).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatCurrency = (value: number): string => {
  return value.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
};

const formatPercent = (value: number): string => {
  const sign = value >= 0 ? '+' : '';
  return `${sign}${value.toFixed(2)}%`;
};

interface StatCardProps {
  label: string;
  value: string | number;
  subValue?: string;
  positive?: boolean;
  negative?: boolean;
}

const StatCard: React.FC<StatCardProps> = ({ label, value, subValue, positive, negative }) => (
  <div className="p-2 bg-slate-700/30 rounded-lg">
    <div className="text-xs text-white/50 mb-0.5">{label}</div>
    <div
      className={cn(
        'text-sm font-semibold',
        positive && 'text-green-400',
        negative && 'text-red-400',
        !positive && !negative && 'text-white'
      )}
    >
      {value}
    </div>
    {subValue && <div className="text-xs text-white/40">{subValue}</div>}
  </div>
);

interface TradeRowProps {
  trade: Trade;
}

const TradeRow: React.FC<TradeRowProps> = ({ trade }) => (
  <div
    className={cn(
      'flex items-center gap-2 p-2 rounded-md text-xs',
      trade.result === 'win' ? 'bg-green-500/10' : 'bg-red-500/10'
    )}
  >
    <span className={cn('font-bold', trade.result === 'win' ? 'text-green-400' : 'text-red-400')}>
      {trade.result === 'win' ? '✓' : '✗'}
    </span>
    <span
      className={cn(
        'font-medium w-16',
        trade.result === 'win' ? 'text-green-400' : 'text-red-400'
      )}
    >
      {formatPercent(trade.profitLossPercent)}
    </span>
    <span className="text-white/60 flex-1 truncate">
      {formatDate(trade.entryDate)} → {formatDate(trade.exitDate)}
    </span>
    <span className="text-white/40 text-[10px] uppercase">{trade.exitReason}</span>
  </div>
);

export const BacktestResults: React.FC<Props> = ({ className }) => {
  const { backtestResults, isCalculating } = useStrategyStore();
  const [showTrades, setShowTrades] = useState(true);

  if (isCalculating) {
    return (
      <div className={cn('flex items-center justify-center py-8', className)}>
        <div className="animate-spin w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!backtestResults) {
    return (
      <div className={cn('text-center py-8', className)}>
        <p className="text-white/40 text-sm">Select a coin to run backtest</p>
      </div>
    );
  }

  const {
    totalReturnPercent,
    totalReturnAmount,
    winRate,
    totalTrades,
    winningTrades,
    losingTrades,
    averageWinPercent,
    averageLossPercent,
    maxDrawdownPercent,
    profitFactor,
    trades,
  } = backtestResults;

  const isPositive = totalReturnPercent >= 0;

  return (
    <div className={cn('space-y-4', className)}>
      <h3 className="text-xs font-semibold text-white/40 uppercase tracking-wider">Results</h3>

      {/* Main Stats */}
      <div className="p-3 rounded-lg bg-gradient-to-r from-slate-700/50 to-slate-800/50 border border-white/10">
        <div className="text-xs text-white/50 mb-1">Total Return</div>
        <div className={cn('text-2xl font-bold', isPositive ? 'text-green-400' : 'text-red-400')}>
          {formatPercent(totalReturnPercent)}
        </div>
        <div className="text-sm text-white/60">{formatCurrency(totalReturnAmount)}</div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-2">
        <StatCard
          label="Win Rate"
          value={`${winRate.toFixed(1)}%`}
          positive={winRate >= 50}
          negative={winRate < 50}
        />
        <StatCard
          label="Total Trades"
          value={totalTrades}
          subValue={`${winningTrades}W / ${losingTrades}L`}
        />
        <StatCard
          label="Avg Win"
          value={formatPercent(averageWinPercent)}
          positive
        />
        <StatCard
          label="Avg Loss"
          value={formatPercent(-averageLossPercent)}
          negative
        />
        <StatCard
          label="Max Drawdown"
          value={formatPercent(-maxDrawdownPercent)}
          negative
        />
        <StatCard
          label="Profit Factor"
          value={profitFactor === Infinity ? '∞' : profitFactor.toFixed(2)}
          positive={profitFactor >= 1.5}
          negative={profitFactor < 1}
        />
      </div>

      {/* Trade History */}
      <div>
        <button
          type="button"
          onClick={() => setShowTrades(!showTrades)}
          className="flex items-center justify-between w-full text-xs font-semibold text-white/40 uppercase tracking-wider mb-2"
        >
          <span>Trade History ({trades.length})</span>
          {showTrades ? <BiChevronUp size={16} /> : <BiChevronDown size={16} />}
        </button>

        {showTrades && (
          <div className="space-y-1 max-h-48 overflow-y-auto">
            {trades.length === 0 ? (
              <p className="text-xs text-white/40 text-center py-4">No trades executed</p>
            ) : (
              trades.slice().reverse().map((trade) => (
                <TradeRow key={trade.id} trade={trade} />
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
