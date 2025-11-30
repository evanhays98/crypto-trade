import { OHLCPoint } from '@/features/crypto/types/crypto';
import { IndicatorResult, IndicatorValue, IndicatorConfig, calculateIndicator } from '@/features/crypto/services/indicators';
import {
  Strategy,
  StrategyCondition,
  Trade,
  TradeSignal,
  TradeStatus,
  BacktestResult,
  BacktestStats,
  StrategyIndicatorConfig,
} from '@/features/strategy/types/strategyTypes';
import { v4 as uuidv4 } from 'uuid';

// ============= Helper Functions =============

// Generate a unique key for an indicator config
const getIndicatorKey = (config: StrategyIndicatorConfig): string => {
  return `${config.type}-${JSON.stringify(config.params)}`;
};

// Calculate all unique indicators needed for the strategy
const calculateStrategyIndicators = (
  strategy: Strategy,
  ohlcData: OHLCPoint[]
): Map<string, IndicatorValue[]> => {
  const indicatorMap = new Map<string, IndicatorValue[]>();
  
  // Collect all unique indicator configs from entry conditions
  const indicatorConfigs = new Map<string, StrategyIndicatorConfig>();
  
  strategy.entryConditions.forEach(condition => {
    if (condition.source.type === 'indicator' && condition.source.indicator) {
      const key = getIndicatorKey(condition.source.indicator);
      indicatorConfigs.set(key, condition.source.indicator);
    }
    if (condition.target.type === 'indicator' && condition.target.indicator) {
      const key = getIndicatorKey(condition.target.indicator);
      indicatorConfigs.set(key, condition.target.indicator);
    }
  });
  
  // Collect from exit conditions (signal-based)
  strategy.exitConditions.forEach(condition => {
    if (condition.source.type === 'indicator' && condition.source.indicator) {
      const key = getIndicatorKey(condition.source.indicator);
      indicatorConfigs.set(key, condition.source.indicator);
    }
    if (condition.target.type === 'indicator' && condition.target.indicator) {
      const key = getIndicatorKey(condition.target.indicator);
      indicatorConfigs.set(key, condition.target.indicator);
    }
  });
  
  // Calculate each indicator
  indicatorConfigs.forEach((strategyConfig, key) => {
    const config: IndicatorConfig = {
      id: key,
      type: strategyConfig.type,
      params: strategyConfig.params,
      color: '#ffffff',
      visible: true,
    };
    const result = calculateIndicator(ohlcData, config);
    indicatorMap.set(key, result.values);
  });
  
  return indicatorMap;
};

const getSourceValue = (
  condition: StrategyCondition,
  ohlc: OHLCPoint,
  indicatorResults: Map<string, IndicatorValue[]>,
  index: number
): number | null => {
  const { source } = condition;
  
  switch (source.type) {
    case 'price_close': return ohlc.close;
    case 'price_open': return ohlc.open;
    case 'price_high': return ohlc.high;
    case 'price_low': return ohlc.low;
    case 'indicator': {
      if (!source.indicator) return null;
      const key = getIndicatorKey(source.indicator);
      const values = indicatorResults.get(key);
      if (!values || !values[index]) return null;
      
      const indicatorValue = values[index];
      switch (source.indicatorField) {
        case 'upper': return indicatorValue.upper ?? null;
        case 'lower': return indicatorValue.lower ?? null;
        case 'signal': return indicatorValue.signal ?? null;
        case 'histogram': return indicatorValue.histogram ?? null;
        case 'direction': return indicatorValue.directionValue ?? null;
        case 'plusDI': return indicatorValue.plusDI ?? null;
        case 'minusDI': return indicatorValue.minusDI ?? null;
        case 'value':
        default: return indicatorValue.value;
      }
    }
    default: return null;
  }
};

const getTargetValue = (
  condition: StrategyCondition,
  ohlc: OHLCPoint,
  indicatorResults: Map<string, IndicatorValue[]>,
  index: number
): number | null => {
  const { target } = condition;
  
  switch (target.type) {
    case 'value': return target.value ?? null;
    case 'price': {
      switch (target.priceField) {
        case 'open': return ohlc.open;
        case 'high': return ohlc.high;
        case 'low': return ohlc.low;
        case 'close':
        default: return ohlc.close;
      }
    }
    case 'indicator': {
      if (!target.indicator) return null;
      const key = getIndicatorKey(target.indicator);
      const values = indicatorResults.get(key);
      if (!values || !values[index]) return null;
      const indicatorValue = values[index];
      switch (target.indicator.field) {
        case 'upper': return indicatorValue.upper ?? null;
        case 'lower': return indicatorValue.lower ?? null;
        case 'signal': return indicatorValue.signal ?? null;
        case 'histogram': return indicatorValue.histogram ?? null;
        case 'direction': return indicatorValue.directionValue ?? null;
        case 'plusDI': return indicatorValue.plusDI ?? null;
        case 'minusDI': return indicatorValue.minusDI ?? null;
        case 'value':
        default: return indicatorValue.value;
      }
    }
    default: return null;
  }
};

const evaluateCondition = (
  condition: StrategyCondition,
  ohlcData: OHLCPoint[],
  indicatorResults: Map<string, IndicatorValue[]>,
  currentIndex: number
): boolean => {
  if (!condition.enabled) return true; // Disabled conditions are always "true"
  
  const { operator } = condition;
  
  // Handle state-based operators (no target needed)
  if (operator === 'is_bullish' || operator === 'is_bearish' || 
      operator === 'turns_bullish' || operator === 'turns_bearish') {
    
    // Get direction value from source indicator
    const currentSource = getSourceValue(condition, ohlcData[currentIndex], indicatorResults, currentIndex);
    if (currentSource === null) return false;
    
    // For turns_* operators, we need previous value
    if (operator === 'turns_bullish' || operator === 'turns_bearish') {
      if (currentIndex === 0) return false;
      const prevSource = getSourceValue(condition, ohlcData[currentIndex - 1], indicatorResults, currentIndex - 1);
      if (prevSource === null) return false;
      
      if (operator === 'turns_bullish') {
        return prevSource === -1 && currentSource === 1;  // Was bearish, now bullish
      } else {
        return prevSource === 1 && currentSource === -1;  // Was bullish, now bearish
      }
    }
    
    // For is_* operators
    if (operator === 'is_bullish') {
      return currentSource === 1;
    } else {
      return currentSource === -1;
    }
  }
  
  // Handle slope-based operators (is_rising, is_falling)
  if (operator === 'is_rising' || operator === 'is_falling') {
    const lookback = condition.lookbackPeriod ?? 3;  // Default 3 candles
    if (currentIndex < lookback) return false;
    
    // Get values over the lookback period
    const values: number[] = [];
    for (let i = currentIndex - lookback; i <= currentIndex; i++) {
      const val = getSourceValue(condition, ohlcData[i], indicatorResults, i);
      if (val === null) return false;
      values.push(val);
    }
    
    // Check if consistently rising or falling
    if (operator === 'is_rising') {
      // Each value should be greater than the previous
      for (let i = 1; i < values.length; i++) {
        if (values[i] <= values[i - 1]) return false;
      }
      return true;
    } else {
      // Each value should be less than the previous
      for (let i = 1; i < values.length; i++) {
        if (values[i] >= values[i - 1]) return false;
      }
      return true;
    }
  }
  
  // Standard operators that need source and target values
  const currentSource = getSourceValue(condition, ohlcData[currentIndex], indicatorResults, currentIndex);
  const currentTarget = getTargetValue(condition, ohlcData[currentIndex], indicatorResults, currentIndex);
  
  if (currentSource === null || currentTarget === null) return false;
  
  // For crossing conditions, we need the previous values
  if (operator === 'crosses_above' || operator === 'crosses_below') {
    if (currentIndex === 0) return false;
    
    const prevSource = getSourceValue(condition, ohlcData[currentIndex - 1], indicatorResults, currentIndex - 1);
    const prevTarget = getTargetValue(condition, ohlcData[currentIndex - 1], indicatorResults, currentIndex - 1);
    
    if (prevSource === null || prevTarget === null) return false;
    
    if (operator === 'crosses_above') {
      return prevSource <= prevTarget && currentSource > currentTarget;
    } else {
      return prevSource >= prevTarget && currentSource < currentTarget;
    }
  }
  
  // Simple comparisons
  switch (operator) {
    case 'greater_than': return currentSource > currentTarget;
    case 'less_than': return currentSource < currentTarget;
    case 'equals': return Math.abs(currentSource - currentTarget) < 0.0001;
    default: return false;
  }
};

// Check if a reset condition has been met since the last trade
const checkResetCondition = (
  resetCondition: StrategyCondition['resetCondition'],
  ohlcData: OHLCPoint[],
  indicatorResults: Map<string, IndicatorValue[]>,
  fromIndex: number,
  toIndex: number
): boolean => {
  if (!resetCondition?.enabled || !resetCondition.condition) return true;  // No reset condition = always allowed
  
  // Create a temporary condition object for evaluation
  const tempCondition: StrategyCondition = {
    id: 'reset-check',
    source: resetCondition.condition.source,
    operator: resetCondition.condition.operator,
    target: resetCondition.condition.target,
    enabled: true,
    lookbackPeriod: resetCondition.condition.lookbackPeriod,
  };
  
  // Check each candle between fromIndex and toIndex to see if reset condition was met
  for (let i = fromIndex; i <= toIndex; i++) {
    if (evaluateCondition(tempCondition, ohlcData, indicatorResults, i)) {
      return true;  // Reset condition was met
    }
  }
  
  return false;  // Reset condition was never met
};

const checkEntryConditions = (
  strategy: Strategy,
  ohlcData: OHLCPoint[],
  indicatorResults: Map<string, IndicatorValue[]>,
  index: number,
  lastTradeExitIndex: number | null  // Track when last trade exited for cooldown
): boolean => {
  if (strategy.entryConditions.length === 0) return false;
  
  const enabledConditions = strategy.entryConditions.filter(c => c.enabled);
  
  // Check all conditions (AND logic)
  for (const condition of enabledConditions) {
    // First check the main condition
    if (!evaluateCondition(condition, ohlcData, indicatorResults, index)) {
      return false;
    }
    
    // Then check reset condition (cooldown) if present
    if (condition.resetCondition?.enabled && lastTradeExitIndex !== null) {
      // Must have seen the reset condition since the last trade
      if (!checkResetCondition(condition.resetCondition, ohlcData, indicatorResults, lastTradeExitIndex, index)) {
        return false;  // Reset condition not met, can't enter
      }
    }
  }
  
  return true;
};

interface ExitCheckResult {
  shouldExit: boolean;
  reason: Trade['exitReason'];
  exitPrice: number;
  isIndeterminate: boolean;
  exitConditionId?: string;
}

const checkExitConditions = (
  trade: Trade,
  strategy: Strategy,
  ohlcData: OHLCPoint[],
  indicatorResults: Map<string, IndicatorValue[]>,
  currentIndex: number
): ExitCheckResult => {
  const currentOhlc = ohlcData[currentIndex];
  const entryPrice = trade.entryPrice;
  
  // Get percentage-based exit values from strategy
  const tpPercent = strategy.takeProfitPercent;
  const slPercent = strategy.stopLossPercent;
  const tsPercent = strategy.trailingStopPercent;
  
  // Calculate TP and SL price levels
  let tpPrice: number | null = null;
  let slPrice: number | null = null;
  
  if (tpPercent !== null && tpPercent > 0) {
    if (strategy.direction === 'long') {
      tpPrice = entryPrice * (1 + tpPercent / 100);
    } else {
      tpPrice = entryPrice * (1 - tpPercent / 100);
    }
  }
  
  if (slPercent !== null && slPercent > 0) {
    if (strategy.direction === 'long') {
      slPrice = entryPrice * (1 - slPercent / 100);
    } else {
      slPrice = entryPrice * (1 + slPercent / 100);
    }
  }
  
  // Check if both TP and SL are hit on the same candle (indeterminate)
  let tpHit = false;
  let slHit = false;
  
  if (strategy.direction === 'long') {
    if (tpPrice !== null && currentOhlc.high >= tpPrice) tpHit = true;
    if (slPrice !== null && currentOhlc.low <= slPrice) slHit = true;
  } else {
    if (tpPrice !== null && currentOhlc.low <= tpPrice) tpHit = true;
    if (slPrice !== null && currentOhlc.high >= slPrice) slHit = true;
  }
  
  // If both TP and SL are hit on the same candle, it's indeterminate
  if (tpHit && slHit) {
    return {
      shouldExit: true,
      reason: 'indeterminate',
      exitPrice: currentOhlc.close,
      isIndeterminate: true,
    };
  }
  
  // Check TP hit
  if (tpHit && tpPrice !== null) {
    return {
      shouldExit: true,
      reason: 'take_profit',
      exitPrice: tpPrice,
      isIndeterminate: false,
    };
  }
  
  // Check SL hit
  if (slHit && slPrice !== null) {
    return {
      shouldExit: true,
      reason: 'stop_loss',
      exitPrice: slPrice,
      isIndeterminate: false,
    };
  }
  
  // Check trailing stop
  if (tsPercent !== null && tsPercent > 0) {
    const pricesSinceEntry = ohlcData.slice(trade.entryIndex, currentIndex + 1);
    
    if (strategy.direction === 'long') {
      const maxHigh = Math.max(...pricesSinceEntry.map(p => p.high));
      const trailingStopPrice = maxHigh * (1 - tsPercent / 100);
      if (currentOhlc.low <= trailingStopPrice) {
        return {
          shouldExit: true,
          reason: 'trailing_stop',
          exitPrice: trailingStopPrice,
          isIndeterminate: false,
        };
      }
    } else {
      const minLow = Math.min(...pricesSinceEntry.map(p => p.low));
      const trailingStopPrice = minLow * (1 + tsPercent / 100);
      if (currentOhlc.high >= trailingStopPrice) {
        return {
          shouldExit: true,
          reason: 'trailing_stop',
          exitPrice: trailingStopPrice,
          isIndeterminate: false,
        };
      }
    }
  }
  
  // Check signal-based exit conditions (OR logic - any one triggers exit)
  const enabledExitConditions = strategy.exitConditions.filter(c => c.enabled);
  for (const condition of enabledExitConditions) {
    if (evaluateCondition(condition, ohlcData, indicatorResults, currentIndex)) {
      return {
        shouldExit: true,
        reason: 'signal',
        exitPrice: currentOhlc.close,
        isIndeterminate: false,
        exitConditionId: condition.id,
      };
    }
  }
  
  return { shouldExit: false, reason: undefined, exitPrice: currentOhlc.close, isIndeterminate: false };
};

// ============= Main Backtest Function =============

export const runBacktest = (
  strategy: Strategy,
  ohlcData: OHLCPoint[],
): BacktestResult => {
  const trades: Trade[] = [];
  const signals: TradeSignal[] = [];
  const equityCurve: { timestamp: number; equity: number }[] = [];
  
  // Calculate all indicators needed for the strategy
  const indicatorMap = calculateStrategyIndicators(strategy, ohlcData);
  
  // Support for multiple open trades when allowMultipleOpenTrades is true
  const allowMultiple = strategy.allowMultipleOpenTrades ?? false;
  let openTrades: Trade[] = [];
  let equity = 100; // Start with 100%
  let lastTradeExitIndex: number | null = null;  // Track for cooldown
  
  // Iterate through each candle using for loop to avoid closure issues
  for (let index = 0; index < ohlcData.length; index++) {
    const ohlc = ohlcData[index];
    
    // Skip if not enough history for indicators
    if (index < 50) continue;
    
    // Track equity curve - calculate unrealized PnL from all open trades
    if (openTrades.length > 0) {
      const unrealizedPnl = openTrades.reduce((total, trade) => {
        const pnl = strategy.direction === 'long'
          ? ((ohlc.close - trade.entryPrice) / trade.entryPrice) * 100
          : ((trade.entryPrice - ohlc.close) / trade.entryPrice) * 100;
        return total + (equity * pnl / 100 / (allowMultiple ? openTrades.length : 1));
      }, 0);
      
      equityCurve.push({
        timestamp: ohlc.timestamp,
        equity: equity + unrealizedPnl,
      });
    } else {
      equityCurve.push({ timestamp: ohlc.timestamp, equity });
    }
    
    // Check for exits on all open trades
    const tradesToClose: { trade: Trade; exitCheck: ExitCheckResult }[] = [];
    
    openTrades.forEach(trade => {
      const exitCheck = checkExitConditions(trade, strategy, ohlcData, indicatorMap, index);
      if (exitCheck.shouldExit) {
        tradesToClose.push({ trade, exitCheck });
      }
    });
    
    // Process closed trades
    tradesToClose.forEach(({ trade, exitCheck }) => {
      const pnlPercent = strategy.direction === 'long'
        ? ((exitCheck.exitPrice - trade.entryPrice) / trade.entryPrice) * 100
        : ((trade.entryPrice - exitCheck.exitPrice) / trade.entryPrice) * 100;
      
      // Determine trade status - indeterminate if both TP and SL could be hit on same candle
      const tradeStatus: TradeStatus = exitCheck.isIndeterminate
        ? 'indeterminate'
        : pnlPercent >= 0 ? 'closed_profit' : 'closed_loss';
      
      const closedTrade: Trade = {
        ...trade,
        exitIndex: index,
        exitTimestamp: ohlc.timestamp,
        exitPrice: exitCheck.exitPrice,
        exitReason: exitCheck.reason,
        exitConditionId: exitCheck.exitConditionId,
        pnlPercent: exitCheck.isIndeterminate ? undefined : pnlPercent,
        pnlAbsolute: exitCheck.isIndeterminate ? undefined : exitCheck.exitPrice - trade.entryPrice,
        status: tradeStatus,
      };
      
      trades.push(closedTrade);
      // Adjust equity proportionally when multiple trades are allowed
      const equityAdjustment = allowMultiple && openTrades.length > 1
        ? (equity * pnlPercent / 100) / openTrades.length
        : equity * pnlPercent / 100;
      equity = equity + equityAdjustment;
      lastTradeExitIndex = index;  // Track for cooldown
      
      // Add exit signal
      signals.push({
        index,
        timestamp: ohlc.timestamp,
        price: exitCheck.exitPrice,
        type: strategy.direction === 'long' ? 'exit_long' : 'exit_short',
        strategyName: strategy.name,
      });
    });
    
    // Remove closed trades from open trades array
    const closedTradeIds = new Set(tradesToClose.map(({ trade }) => trade.id));
    openTrades = openTrades.filter(trade => !closedTradeIds.has(trade.id));
    
    // Check for entry - allow if no open trades OR if multiple trades are allowed
    const canOpenNewTrade = openTrades.length === 0 || allowMultiple;
    if (canOpenNewTrade && checkEntryConditions(strategy, ohlcData, indicatorMap, index, lastTradeExitIndex)) {
      const newTrade: Trade = {
        id: uuidv4(),
        strategyId: strategy.id,
        direction: strategy.direction,
        entryIndex: index,
        entryTimestamp: ohlc.timestamp,
        entryPrice: ohlc.close,
        status: 'open',
      };
      
      openTrades = [...openTrades, newTrade];
      
      // Add entry signal
      signals.push({
        index,
        timestamp: ohlc.timestamp,
        price: ohlc.close,
        type: strategy.direction === 'long' ? 'entry_long' : 'entry_short',
        strategyName: strategy.name,
      });
    }
  }
  
  // Close any remaining open trades at end of data
  openTrades.forEach(trade => {
    const lastOhlc = ohlcData[ohlcData.length - 1];
    const pnlPercent = strategy.direction === 'long'
      ? ((lastOhlc.close - trade.entryPrice) / trade.entryPrice) * 100
      : ((trade.entryPrice - lastOhlc.close) / trade.entryPrice) * 100;
    
    trades.push({
      ...trade,
      exitIndex: ohlcData.length - 1,
      exitTimestamp: lastOhlc.timestamp,
      exitPrice: lastOhlc.close,
      exitReason: 'end_of_data',
      pnlPercent,
      pnlAbsolute: lastOhlc.close - trade.entryPrice,
      status: pnlPercent >= 0 ? 'closed_profit' : 'closed_loss',
    });
    
    signals.push({
      index: ohlcData.length - 1,
      timestamp: lastOhlc.timestamp,
      price: lastOhlc.close,
      type: strategy.direction === 'long' ? 'exit_long' : 'exit_short',
      strategyName: strategy.name,
    });
  });
  
  // Calculate stats
  const stats = calculateStats(trades);
  
  return {
    strategyId: strategy.id,
    trades,
    signals,
    stats,
    equityCurve,
  };
};

// ============= Stats Calculation =============

const calculateStats = (trades: Trade[]): BacktestStats => {
  if (trades.length === 0) {
    return {
      totalTrades: 0,
      winningTrades: 0,
      losingTrades: 0,
      indeterminateTrades: 0,
      winRate: 0,
      totalPnlPercent: 0,
      averagePnlPercent: 0,
      maxDrawdownPercent: 0,
      profitFactor: 0,
    };
  }
  
  // Separate indeterminate trades from determinable trades
  const indeterminateTrades = trades.filter(t => t.status === 'indeterminate');
  const determinableTrades = trades.filter(t => t.status !== 'indeterminate');
  
  const winningTrades = determinableTrades.filter(t => (t.pnlPercent ?? 0) > 0);
  const losingTrades = determinableTrades.filter(t => (t.pnlPercent ?? 0) < 0);
  
  const grossProfit = winningTrades.reduce((sum, t) => sum + (t.pnlPercent ?? 0), 0);
  const grossLoss = Math.abs(losingTrades.reduce((sum, t) => sum + (t.pnlPercent ?? 0), 0));
  
  // Only count PnL from determinable trades
  const totalPnl = determinableTrades.reduce((sum, t) => sum + (t.pnlPercent ?? 0), 0);
  
  // Calculate max drawdown (only from determinable trades)
  let peak = 100;
  let maxDrawdown = 0;
  let equity = 100;
  
  determinableTrades.forEach(trade => {
    equity = equity * (1 + (trade.pnlPercent ?? 0) / 100);
    if (equity > peak) peak = equity;
    const drawdown = ((peak - equity) / peak) * 100;
    if (drawdown > maxDrawdown) maxDrawdown = drawdown;
  });
  
  // Win rate calculated only from determinable trades
  const winRate = determinableTrades.length > 0 
    ? (winningTrades.length / determinableTrades.length) * 100 
    : 0;
  
  return {
    totalTrades: trades.length,
    winningTrades: winningTrades.length,
    losingTrades: losingTrades.length,
    indeterminateTrades: indeterminateTrades.length,
    winRate,
    totalPnlPercent: totalPnl,
    averagePnlPercent: determinableTrades.length > 0 ? totalPnl / determinableTrades.length : 0,
    maxDrawdownPercent: maxDrawdown,
    profitFactor: grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? Infinity : 0,
  };
};
