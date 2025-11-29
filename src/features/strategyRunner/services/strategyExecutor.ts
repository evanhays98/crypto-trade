import { OHLCPoint } from '@/features/crypto/types/crypto';
import { Strategy, StrategyCondition, StrategyIndicatorConfig } from '@/features/strategy/types/strategyTypes';
import { calculateIndicator, IndicatorConfig, IndicatorValue } from '@/features/crypto/services/indicators';
import { SignalType } from '@/features/strategyRunner/store/StrategyRunnerStore';

// ============= Types =============

export interface ExecutionResult {
  hasSignal: boolean;
  signalType: SignalType | null;
  price: number;
  timestamp: number;
  candleTimestamp: number;
}

// ============= Helper Functions =============

const getIndicatorKey = (config: StrategyIndicatorConfig): string => {
  return `${config.type}-${JSON.stringify(config.params)}`;
};

const calculateStrategyIndicators = (
  strategy: Strategy,
  ohlcData: OHLCPoint[]
): Map<string, IndicatorValue[]> => {
  const indicatorMap = new Map<string, IndicatorValue[]>();
  const indicatorConfigs = new Map<string, StrategyIndicatorConfig>();

  // Collect from entry conditions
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

  // Collect from exit conditions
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
  if (!condition.enabled) return true;

  const { operator } = condition;

  // Handle state-based operators
  if (operator === 'is_bullish' || operator === 'is_bearish' ||
      operator === 'turns_bullish' || operator === 'turns_bearish') {
    const currentSource = getSourceValue(condition, ohlcData[currentIndex], indicatorResults, currentIndex);
    if (currentSource === null) return false;

    if (operator === 'turns_bullish' || operator === 'turns_bearish') {
      if (currentIndex === 0) return false;
      const prevSource = getSourceValue(condition, ohlcData[currentIndex - 1], indicatorResults, currentIndex - 1);
      if (prevSource === null) return false;

      if (operator === 'turns_bullish') {
        return prevSource === -1 && currentSource === 1;
      } else {
        return prevSource === 1 && currentSource === -1;
      }
    }

    if (operator === 'is_bullish') {
      return currentSource === 1;
    } else {
      return currentSource === -1;
    }
  }

  // Handle slope-based operators
  if (operator === 'is_rising' || operator === 'is_falling') {
    const lookback = condition.lookbackPeriod ?? 3;
    if (currentIndex < lookback) return false;

    const values: number[] = [];
    for (let i = currentIndex - lookback; i <= currentIndex; i++) {
      const val = getSourceValue(condition, ohlcData[i], indicatorResults, i);
      if (val === null) return false;
      values.push(val);
    }

    if (operator === 'is_rising') {
      for (let i = 1; i < values.length; i++) {
        if (values[i] <= values[i - 1]) return false;
      }
      return true;
    } else {
      for (let i = 1; i < values.length; i++) {
        if (values[i] >= values[i - 1]) return false;
      }
      return true;
    }
  }

  // Standard operators
  const currentSource = getSourceValue(condition, ohlcData[currentIndex], indicatorResults, currentIndex);
  const currentTarget = getTargetValue(condition, ohlcData[currentIndex], indicatorResults, currentIndex);

  if (currentSource === null || currentTarget === null) return false;

  // Crossing conditions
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

// ============= Main Execution Function =============

/**
 * Evaluate strategy conditions on the latest candle
 * Returns a signal if entry or exit conditions are met
 */
export const evaluateStrategyLive = (
  strategy: Strategy,
  ohlcData: OHLCPoint[],
  currentPosition: 'none' | 'long' | 'short',
  entryPrice: number | null
): ExecutionResult => {
  if (ohlcData.length < 2) {
    return {
      hasSignal: false,
      signalType: null,
      price: 0,
      timestamp: Date.now(),
      candleTimestamp: 0,
    };
  }

  const lastIndex = ohlcData.length - 1;
  const currentCandle = ohlcData[lastIndex];
  const indicatorResults = calculateStrategyIndicators(strategy, ohlcData);

  // If we have no position, check entry conditions
  if (currentPosition === 'none') {
    const enabledEntryConditions = strategy.entryConditions.filter(c => c.enabled);
    
    if (enabledEntryConditions.length === 0) {
      return {
        hasSignal: false,
        signalType: null,
        price: currentCandle.close,
        timestamp: Date.now(),
        candleTimestamp: currentCandle.timestamp,
      };
    }

    // All conditions must be true (AND logic)
    const allConditionsMet = enabledEntryConditions.every(condition =>
      evaluateCondition(condition, ohlcData, indicatorResults, lastIndex)
    );

    if (allConditionsMet) {
      const signalType: SignalType = strategy.direction === 'long' ? 'buy' : 'sell';
      return {
        hasSignal: true,
        signalType,
        price: currentCandle.close,
        timestamp: Date.now(),
        candleTimestamp: currentCandle.timestamp,
      };
    }
  }

  // If we have a position, check exit conditions
  if (currentPosition !== 'none' && entryPrice !== null) {
    // Check signal-based exit conditions (OR logic - any one triggers exit)
    const enabledExitConditions = strategy.exitConditions.filter(c => c.enabled);
    
    for (const condition of enabledExitConditions) {
      if (evaluateCondition(condition, ohlcData, indicatorResults, lastIndex)) {
        const signalType: SignalType = currentPosition === 'long' ? 'sell' : 'buy';
        return {
          hasSignal: true,
          signalType,
          price: currentCandle.close,
          timestamp: Date.now(),
          candleTimestamp: currentCandle.timestamp,
        };
      }
    }

    // Check percentage-based exits (TP/SL)
    const { takeProfitPercent, stopLossPercent, trailingStopPercent } = strategy;
    
    // Calculate TP/SL prices
    let tpPrice: number | null = null;
    let slPrice: number | null = null;

    if (takeProfitPercent !== null && takeProfitPercent > 0) {
      if (strategy.direction === 'long') {
        tpPrice = entryPrice * (1 + takeProfitPercent / 100);
      } else {
        tpPrice = entryPrice * (1 - takeProfitPercent / 100);
      }
    }

    if (stopLossPercent !== null && stopLossPercent > 0) {
      if (strategy.direction === 'long') {
        slPrice = entryPrice * (1 - stopLossPercent / 100);
      } else {
        slPrice = entryPrice * (1 + stopLossPercent / 100);
      }
    }

    // Check if TP or SL hit
    let tpHit = false;
    let slHit = false;

    if (strategy.direction === 'long') {
      if (tpPrice !== null && currentCandle.high >= tpPrice) tpHit = true;
      if (slPrice !== null && currentCandle.low <= slPrice) slHit = true;
    } else {
      if (tpPrice !== null && currentCandle.low <= tpPrice) tpHit = true;
      if (slPrice !== null && currentCandle.high >= slPrice) slHit = true;
    }

    if (tpHit || slHit) {
      const signalType: SignalType = currentPosition === 'long' ? 'sell' : 'buy';
      const exitPrice = tpHit ? (tpPrice ?? currentCandle.close) : (slPrice ?? currentCandle.close);
      return {
        hasSignal: true,
        signalType,
        price: exitPrice,
        timestamp: Date.now(),
        candleTimestamp: currentCandle.timestamp,
      };
    }

    // Check trailing stop
    if (trailingStopPercent !== null && trailingStopPercent > 0) {
      const maxPrice = strategy.direction === 'long'
        ? Math.max(...ohlcData.map(c => c.high))
        : Math.min(...ohlcData.map(c => c.low));
      
      const trailingStopPrice = strategy.direction === 'long'
        ? maxPrice * (1 - trailingStopPercent / 100)
        : maxPrice * (1 + trailingStopPercent / 100);

      const trailingHit = strategy.direction === 'long'
        ? currentCandle.low <= trailingStopPrice
        : currentCandle.high >= trailingStopPrice;

      if (trailingHit) {
        const signalType: SignalType = currentPosition === 'long' ? 'sell' : 'buy';
        return {
          hasSignal: true,
          signalType,
          price: trailingStopPrice,
          timestamp: Date.now(),
          candleTimestamp: currentCandle.timestamp,
        };
      }
    }
  }

  return {
    hasSignal: false,
    signalType: null,
    price: currentCandle.close,
    timestamp: Date.now(),
    candleTimestamp: currentCandle.timestamp,
  };
};

/**
 * Check only entry conditions (for when we don't have a position)
 * Useful to show when a strategy would enter
 */
export const checkEntrySignal = (
  strategy: Strategy,
  ohlcData: OHLCPoint[]
): ExecutionResult => {
  return evaluateStrategyLive(strategy, ohlcData, 'none', null);
};

/**
 * Check only exit conditions (for when we have a position)
 */
export const checkExitSignal = (
  strategy: Strategy,
  ohlcData: OHLCPoint[],
  positionType: 'long' | 'short',
  entryPrice: number
): ExecutionResult => {
  return evaluateStrategyLive(strategy, ohlcData, positionType, entryPrice);
};
