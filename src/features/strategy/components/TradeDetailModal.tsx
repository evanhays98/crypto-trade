import React from 'react';
import { cn } from '@/shared/utils/cn';
import { Dialog } from '@/shared/components/dialog/Dialog';
import {
  useTradingStrategyStore,
  useTradingStrategyStoreFn,
} from '@/features/strategy/store/tradingStrategyStoreHooks';
import {
  Trade,
  Strategy,
  StrategyCondition,
  StrategyIndicatorConfig,
} from '@/features/strategy/types/strategyTypes';
import { IndicatorType } from '@/features/crypto/services/indicators';
import {
  BiTrendingUp,
  BiTrendingDown,
  BiTargetLock,
  BiX,
  BiTime,
  BiCrosshair,
} from 'react-icons/bi';

// ============= Helpers =============

const formatDate = (timestamp: number) => {
  return new Date(timestamp).toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatIndicatorLabel = (indicator: StrategyIndicatorConfig): string => {
  const typeLabels: Record<IndicatorType, string> = {
    sma: 'SMA',
    ema: 'EMA',
    bollinger: 'Bollinger',
    supertrend: 'Supertrend',
    rsi: 'RSI',
    macd: 'MACD',
    adx: 'ADX',
    volumeSma: 'Volume SMA',
  };
  
  const fieldLabels: Record<string, string> = {
    value: '',
    upper: ' Upper',
    lower: ' Lower',
    signal: ' Signal',
    histogram: ' Histogram',
    direction: ' Direction',
    plusDI: ' +DI',
    minusDI: ' -DI',
    volumeRatio: ' Ratio',
  };
  
  const label = typeLabels[indicator.type] || indicator.type;
  const period = indicator.params.period || indicator.params.fast || '';
  const fieldSuffix = indicator.field ? fieldLabels[indicator.field] || '' : '';
  
  return `${label}(${period})${fieldSuffix}`;
};

const formatCondition = (condition: StrategyCondition): string => {
  const operatorLabels: Record<string, string> = {
    crosses_above: 'crosses above',
    crosses_below: 'crosses below',
    greater_than: '>',
    less_than: '<',
    equals: '=',
    is_bullish: 'is Bullish',
    is_bearish: 'is Bearish',
    turns_bullish: 'turns Bullish',
    turns_bearish: 'turns Bearish',
    is_rising: 'is Rising',
    is_falling: 'is Falling',
  };
  
  // State-based operators don't need a target
  const stateOperators = ['is_bullish', 'is_bearish', 'turns_bullish', 'turns_bearish', 'is_rising', 'is_falling'];
  const isStateOperator = stateOperators.includes(condition.operator);
  
  // Format source
  let sourcePart = '';
  if (condition.source.type === 'indicator' && condition.source.indicator) {
    sourcePart = formatIndicatorLabel(condition.source.indicator);
  } else {
    sourcePart = condition.source.type.replace('price_', '').toUpperCase();
  }
  
  // Format operator
  const operatorPart = operatorLabels[condition.operator] || condition.operator;
  
  // For state operators, just return source + operator
  if (isStateOperator) {
    const lookbackSuffix = condition.lookbackPeriod ? ` (${condition.lookbackPeriod} candles)` : '';
    return `${sourcePart} ${operatorPart}${lookbackSuffix}`;
  }
  
  // Format target
  let targetPart = '';
  if (condition.target.type === 'indicator' && condition.target.indicator) {
    targetPart = formatIndicatorLabel(condition.target.indicator);
  } else if (condition.target.type === 'value') {
    targetPart = String(condition.target.value ?? 0);
  } else if (condition.target.type === 'price') {
    targetPart = `Price ${(condition.target.priceField ?? 'close').toUpperCase()}`;
  }
  
  return `${sourcePart} ${operatorPart} ${targetPart}`;
};

const getExitReasonLabel = (exitReason?: string, exitCondition?: StrategyCondition): string => {
  switch (exitReason) {
    case 'take_profit':
      return 'Take Profit hit';
    case 'stop_loss':
      return 'Stop Loss hit';
    case 'trailing_stop':
      return 'Trailing Stop hit';
    case 'signal':
      return exitCondition 
        ? `Signal: ${formatCondition(exitCondition)}`
        : 'Signal condition triggered';
    case 'end_of_data':
      return 'End of data (position still open)';
    case 'indeterminate':
      return 'Indeterminate (TP & SL both hit on same candle)';
    default:
      return 'Unknown';
  }
};

const getStatusColor = (status: string) => {
  switch (status) {
    case 'closed_profit':
      return 'text-green-400';
    case 'closed_loss':
      return 'text-red-400';
    case 'indeterminate':
      return 'text-orange-400';
    default:
      return 'text-white/60';
  }
};

const getStatusLabel = (status: string) => {
  switch (status) {
    case 'closed_profit':
      return 'Profit';
    case 'closed_loss':
      return 'Loss';
    case 'indeterminate':
      return 'Indeterminate';
    case 'open':
      return 'Open';
    default:
      return status;
  }
};

// ============= Component =============

interface TradeDetailModalProps {
  trade: Trade;
  strategy: Strategy;
  open: boolean;
  onClose: () => void;
}

export const TradeDetailModal: React.FC<TradeDetailModalProps> = ({
  trade,
  strategy,
  open,
  onClose,
}) => {
  const { setFocusTradeTimestamp } = useTradingStrategyStoreFn();

  const exitCondition = trade.exitConditionId
    ? strategy.exitConditions.find((c) => c.id === trade.exitConditionId)
    : undefined;

  const handleFocusChart = () => {
    setFocusTradeTimestamp({
      entryTimestamp: trade.entryTimestamp,
      exitTimestamp: trade.exitTimestamp ?? null,
    });
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      className="max-w-md bg-slate-800/95 border-slate-700/50"
    >
      <div className="p-4 pt-0 space-y-4">
        {/* Header */}
        <div className="flex items-center gap-3 pb-3 border-b border-white/10">
          <div
            className={cn(
              'p-2 rounded-lg',
              trade.direction === 'long' ? 'bg-green-500/20' : 'bg-red-500/20'
            )}
          >
            {trade.direction === 'long' ? (
              <BiTrendingUp className="text-green-400" size={24} />
            ) : (
              <BiTrendingDown className="text-red-400" size={24} />
            )}
          </div>
          <div className="flex-1">
            <div className="text-white font-medium">{strategy.name}</div>
            <div className="text-xs text-white/40">
              {trade.direction.toUpperCase()} Trade
            </div>
          </div>
          <div className="text-right">
            <div className={cn('text-lg font-bold', getStatusColor(trade.status))}>
              {trade.status === 'indeterminate' ? (
                '?'
              ) : trade.pnlPercent !== undefined ? (
                `${trade.pnlPercent >= 0 ? '+' : ''}${trade.pnlPercent.toFixed(2)}%`
              ) : (
                '-'
              )}
            </div>
            <div className={cn('text-xs', getStatusColor(trade.status))}>
              {getStatusLabel(trade.status)}
            </div>
          </div>
        </div>

        {/* Trade Info */}
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-slate-700/30 rounded-lg p-3">
            <div className="flex items-center gap-1.5 text-[10px] text-white/40 mb-1">
              <BiTime size={12} />
              Entry
            </div>
            <div className="text-white text-sm font-medium">
              ${trade.entryPrice.toFixed(2)}
            </div>
            <div className="text-[10px] text-white/40">
              {formatDate(trade.entryTimestamp)}
            </div>
          </div>

          <div className="bg-slate-700/30 rounded-lg p-3">
            <div className="flex items-center gap-1.5 text-[10px] text-white/40 mb-1">
              <BiTargetLock size={12} />
              Exit
            </div>
            {trade.status === 'indeterminate' ? (
              <>
                <div className="text-orange-400 text-sm font-medium">?</div>
                <div className="text-[10px] text-orange-400/60">Unknown</div>
              </>
            ) : trade.exitPrice !== undefined ? (
              <>
                <div className="text-white text-sm font-medium">
                  ${trade.exitPrice.toFixed(2)}
                </div>
                <div className="text-[10px] text-white/40">
                  {trade.exitTimestamp ? formatDate(trade.exitTimestamp) : '-'}
                </div>
              </>
            ) : (
              <>
                <div className="text-white/40 text-sm">-</div>
                <div className="text-[10px] text-white/40">Still open</div>
              </>
            )}
          </div>
        </div>

        {/* Entry Conditions */}
        <div className="bg-slate-700/20 rounded-lg p-3">
          <div className="text-xs text-white/60 font-medium mb-2 flex items-center gap-1.5">
            <BiTrendingUp size={14} className="text-green-400" />
            Entry Conditions (All must be true)
          </div>
          <div className="space-y-1.5">
            {strategy.entryConditions.map((condition, idx) => (
              <div
                key={condition.id}
                className="flex items-center gap-2 text-xs"
              >
                <span className="w-4 h-4 rounded bg-green-500/20 text-green-400 flex items-center justify-center text-[10px]">
                  {idx + 1}
                </span>
                <span className="text-white/80">{formatCondition(condition)}</span>
              </div>
            ))}
            {strategy.entryConditions.length === 0 && (
              <div className="text-xs text-white/40 italic">No entry conditions defined</div>
            )}
          </div>
        </div>

        {/* Exit Reason */}
        <div className="bg-slate-700/20 rounded-lg p-3">
          <div className="text-xs text-white/60 font-medium mb-2 flex items-center gap-1.5">
            <BiX size={14} className="text-red-400" />
            Exit Reason
          </div>
          <div className={cn(
            'text-sm',
            trade.exitReason === 'take_profit' && 'text-green-400',
            trade.exitReason === 'stop_loss' && 'text-red-400',
            trade.exitReason === 'trailing_stop' && 'text-yellow-400',
            trade.exitReason === 'indeterminate' && 'text-orange-400',
            !trade.exitReason && 'text-white/60'
          )}>
            {getExitReasonLabel(trade.exitReason, exitCondition)}
          </div>
          
          {/* Show exit settings if TP/SL */}
          {trade.exitReason === 'take_profit' && strategy.takeProfitPercent !== null && (
            <div className="text-[10px] text-white/40 mt-1">
              Take Profit was set at {strategy.takeProfitPercent}%
            </div>
          )}
          {trade.exitReason === 'stop_loss' && strategy.stopLossPercent !== null && (
            <div className="text-[10px] text-white/40 mt-1">
              Stop Loss was set at {strategy.stopLossPercent}%
            </div>
          )}
          {trade.exitReason === 'trailing_stop' && strategy.trailingStopPercent !== null && (
            <div className="text-[10px] text-white/40 mt-1">
              Trailing Stop was set at {strategy.trailingStopPercent}%
            </div>
          )}
        </div>

        {/* Exit Conditions List (if any) */}
        {strategy.exitConditions.length > 0 && (
          <div className="bg-slate-700/20 rounded-lg p-3">
            <div className="text-xs text-white/60 font-medium mb-2">
              Exit Signal Conditions (Any can trigger exit)
            </div>
            <div className="space-y-1.5">
              {strategy.exitConditions.map((condition, idx) => (
                <div
                  key={condition.id}
                  className={cn(
                    'flex items-center gap-2 text-xs',
                    trade.exitConditionId === condition.id && 'bg-red-500/10 rounded px-1 -mx-1'
                  )}
                >
                  <span className={cn(
                    'w-4 h-4 rounded flex items-center justify-center text-[10px]',
                    trade.exitConditionId === condition.id 
                      ? 'bg-red-500/30 text-red-400'
                      : 'bg-white/10 text-white/40'
                  )}>
                    {idx + 1}
                  </span>
                  <span className={cn(
                    trade.exitConditionId === condition.id 
                      ? 'text-red-400 font-medium'
                      : 'text-white/60'
                  )}>
                    {formatCondition(condition)}
                    {trade.exitConditionId === condition.id && (
                      <span className="ml-1 text-[10px]">(triggered)</span>
                    )}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Focus Chart Button */}
        <button
          onClick={handleFocusChart}
          className={cn(
            'w-full py-2.5 rounded-lg flex items-center justify-center gap-2',
            'bg-blue-500/20 hover:bg-blue-500/30 text-blue-400',
            'transition-colors text-sm font-medium'
          )}
        >
          <BiCrosshair size={18} />
          Focus Chart on Trade
        </button>
      </div>
    </Dialog>
  );
};
