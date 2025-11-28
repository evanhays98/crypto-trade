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
  
  const currentSource = getSourceValue(condition, ohlcData[currentIndex], indicatorResults, currentIndex);
  const currentTarget = getTargetValue(condition, ohlcData[currentIndex], indicatorResults, currentIndex);
  
  if (currentSource === null || currentTarget === null) return false;
  
  // For crossing conditions, we need the previous values
  if (condition.operator === 'crosses_above' || condition.operator === 'crosses_below') {
    if (currentIndex === 0) return false;
    
    const prevSource = getSourceValue(condition, ohlcData[currentIndex - 1], indicatorResults, currentIndex - 1);
    const prevTarget = getTargetValue(condition, ohlcData[currentIndex - 1], indicatorResults, currentIndex - 1);
    
    if (prevSource === null || prevTarget === null) return false;
    
    if (condition.operator === 'crosses_above') {
      return prevSource <= prevTarget && currentSource > currentTarget;
    } else {
      return prevSource >= prevTarget && currentSource < currentTarget;
    }
  }
  
  // Simple comparisons
  switch (condition.operator) {
    case 'greater_than': return currentSource > currentTarget;
    case 'less_than': return currentSource < currentTarget;
    case 'equals': return Math.abs(currentSource - currentTarget) < 0.0001;
    default: return false;
  }
};

const checkEntryConditions = (
  strategy: Strategy,
  ohlcData: OHLCPoint[],
  indicatorResults: Map<string, IndicatorValue[]>,
  index: number
): boolean => {
  if (strategy.entryConditions.length === 0) return false;
  
  // All enabled conditions must be true (AND logic)
  return strategy.entryConditions
    .filter(c => c.enabled)
    .every(condition => evaluateCondition(condition, ohlcData, indicatorResults, index));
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
  
  let openTrade: Trade | null = null;
  let equity = 100; // Start with 100%
  
  // Iterate through each candle using for loop to avoid closure issues
  for (let index = 0; index < ohlcData.length; index++) {
    const ohlc = ohlcData[index];
    
    // Skip if not enough history for indicators
    if (index < 50) continue;
    
    // Track equity curve
    if (openTrade) {
      const currentPnl = strategy.direction === 'long'
        ? ((ohlc.close - openTrade.entryPrice) / openTrade.entryPrice) * 100
        : ((openTrade.entryPrice - ohlc.close) / openTrade.entryPrice) * 100;
      
      equityCurve.push({
        timestamp: ohlc.timestamp,
        equity: equity + (equity * currentPnl / 100),
      });
    } else {
      equityCurve.push({ timestamp: ohlc.timestamp, equity });
    }
    
    // Check for exit first if we have an open trade
    if (openTrade) {
      const exitCheck = checkExitConditions(openTrade, strategy, ohlcData, indicatorMap, index);
      
      if (exitCheck.shouldExit) {
        // Close the trade
        const pnlPercent = strategy.direction === 'long'
          ? ((exitCheck.exitPrice - openTrade.entryPrice) / openTrade.entryPrice) * 100
          : ((openTrade.entryPrice - exitCheck.exitPrice) / openTrade.entryPrice) * 100;
        
        // Determine trade status - indeterminate if both TP and SL could be hit on same candle
        const tradeStatus: TradeStatus = exitCheck.isIndeterminate
          ? 'indeterminate'
          : pnlPercent >= 0 ? 'closed_profit' : 'closed_loss';
        
        const closedTrade: Trade = {
          ...openTrade,
          exitIndex: index,
          exitTimestamp: ohlc.timestamp,
          exitPrice: exitCheck.exitPrice,
          exitReason: exitCheck.reason,
          exitConditionId: exitCheck.exitConditionId,
          pnlPercent: exitCheck.isIndeterminate ? undefined : pnlPercent,
          pnlAbsolute: exitCheck.isIndeterminate ? undefined : exitCheck.exitPrice - openTrade.entryPrice,
          status: tradeStatus,
        };
        
        trades.push(closedTrade);
        equity = equity + (equity * pnlPercent / 100);
        
        // Add exit signal
        signals.push({
          index,
          timestamp: ohlc.timestamp,
          price: exitCheck.exitPrice,
          type: strategy.direction === 'long' ? 'exit_long' : 'exit_short',
          strategyName: strategy.name,
        });
        
        openTrade = null;
      }
    }
    
    // Check for entry if no open trade
    if (!openTrade && checkEntryConditions(strategy, ohlcData, indicatorMap, index)) {
      openTrade = {
        id: uuidv4(),
        strategyId: strategy.id,
        direction: strategy.direction,
        entryIndex: index,
        entryTimestamp: ohlc.timestamp,
        entryPrice: ohlc.close,
        status: 'open',
      };
      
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
  
  // Close any remaining open trade at end of data
  if (openTrade) {
    const lastOhlc = ohlcData[ohlcData.length - 1];
    const pnlPercent = strategy.direction === 'long'
      ? ((lastOhlc.close - openTrade.entryPrice) / openTrade.entryPrice) * 100
      : ((openTrade.entryPrice - lastOhlc.close) / openTrade.entryPrice) * 100;
    
    trades.push({
      ...openTrade,
      exitIndex: ohlcData.length - 1,
      exitTimestamp: lastOhlc.timestamp,
      exitPrice: lastOhlc.close,
      exitReason: 'end_of_data',
      pnlPercent,
      pnlAbsolute: lastOhlc.close - openTrade.entryPrice,
      status: pnlPercent >= 0 ? 'closed_profit' : 'closed_loss',
    });
    
    signals.push({
      index: ohlcData.length - 1,
      timestamp: lastOhlc.timestamp,
      price: lastOhlc.close,
      type: strategy.direction === 'long' ? 'exit_long' : 'exit_short',
      strategyName: strategy.name,
    });
  }
  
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
