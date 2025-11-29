import { Strategy, StrategyCondition } from '@/features/strategy/types/strategyTypes';
import { v4 as uuidv4 } from 'uuid';

// ============= Strategy Template Type =============

export interface StrategyTemplate {
  id: string;
  name: string;
  description: string;
  category: 'trend' | 'momentum' | 'mean-reversion' | 'breakout' | 'scalping' | 'swing';
  createStrategy: () => Strategy;
}

// ============= Helper Functions =============

const createIndicatorCondition = (
  indicatorType: string,
  params: Record<string, number>,
  operator: StrategyCondition['operator'],
  target: StrategyCondition['target'],
  field: StrategyCondition['source']['indicatorField'] = 'value'
): StrategyCondition => ({
  id: uuidv4(),
  source: {
    type: 'indicator',
    indicator: { type: indicatorType as any, params, field },
    indicatorField: field,
  },
  operator,
  target,
  enabled: true,
});

const createPriceCondition = (
  priceField: 'close' | 'open' | 'high' | 'low',
  operator: StrategyCondition['operator'],
  target: StrategyCondition['target']
): StrategyCondition => ({
  id: uuidv4(),
  source: { type: `price_${priceField}` as any },
  operator,
  target,
  enabled: true,
});

const indicatorTarget = (
  type: string,
  params: Record<string, number>,
  field?: 'value' | 'upper' | 'lower' | 'signal' | 'histogram' | 'direction' | 'plusDI' | 'minusDI' | 'volumeRatio'
): StrategyCondition['target'] => ({
  type: 'indicator',
  indicator: { type: type as any, params, field },
});

const valueTarget = (value: number): StrategyCondition['target'] => ({
  type: 'value',
  value,
});

const priceTarget = (field: 'close' | 'open' | 'high' | 'low' = 'close'): StrategyCondition['target'] => ({
  type: 'price',
  priceField: field,
});

const noneTarget = (): StrategyCondition['target'] => ({ type: 'none' });

// ============= Strategy Templates =============

export const STRATEGY_TEMPLATES: StrategyTemplate[] = [
  // ==================== TREND FOLLOWING ====================
  {
    id: 'supertrend-basic',
    name: 'Supertrend Basic',
    description: 'Enter when Supertrend turns bullish',
    category: 'trend',
    createStrategy: () => ({
      id: uuidv4(),
      name: 'Supertrend Basic',
      direction: 'long',
      entryConditions: [
        createIndicatorCondition('supertrend', { period: 10, multiplier: 3 }, 'turns_bullish', noneTarget(), 'direction'),
      ],
      exitConditions: [
        createIndicatorCondition('supertrend', { period: 10, multiplier: 3 }, 'turns_bearish', noneTarget(), 'direction'),
      ],
      takeProfitPercent: 5,
      stopLossPercent: 2,
      trailingStopPercent: null,
      enabled: true,
    }),
  },
  {
    id: 'supertrend-confirmation',
    name: 'Supertrend + EMA Confirmation',
    description: 'Supertrend bullish with price above EMA 50',
    category: 'trend',
    createStrategy: () => ({
      id: uuidv4(),
      name: 'Supertrend + EMA',
      direction: 'long',
      entryConditions: [
        createIndicatorCondition('supertrend', { period: 10, multiplier: 3 }, 'is_bullish', noneTarget(), 'direction'),
        createPriceCondition('close', 'greater_than', indicatorTarget('ema', { period: 50 })),
      ],
      exitConditions: [
        createIndicatorCondition('supertrend', { period: 10, multiplier: 3 }, 'turns_bearish', noneTarget(), 'direction'),
      ],
      takeProfitPercent: 6,
      stopLossPercent: 2.5,
      trailingStopPercent: null,
      enabled: true,
    }),
  },
  {
    id: 'ema-cross-8-21',
    name: 'EMA Cross 8/21',
    description: 'Enter on EMA 8 crossing above EMA 21',
    category: 'trend',
    createStrategy: () => ({
      id: uuidv4(),
      name: 'EMA Cross 8/21',
      direction: 'long',
      entryConditions: [
        createIndicatorCondition('ema', { period: 8 }, 'crosses_above', indicatorTarget('ema', { period: 21 })),
      ],
      exitConditions: [
        createIndicatorCondition('ema', { period: 8 }, 'crosses_below', indicatorTarget('ema', { period: 21 })),
      ],
      takeProfitPercent: 4,
      stopLossPercent: 2,
      trailingStopPercent: null,
      enabled: true,
    }),
  },
  {
    id: 'ema-cross-21-50',
    name: 'EMA Cross 21/50',
    description: 'Medium-term trend following with EMA 21/50',
    category: 'trend',
    createStrategy: () => ({
      id: uuidv4(),
      name: 'EMA Cross 21/50',
      direction: 'long',
      entryConditions: [
        createIndicatorCondition('ema', { period: 21 }, 'crosses_above', indicatorTarget('ema', { period: 50 })),
      ],
      exitConditions: [
        createIndicatorCondition('ema', { period: 21 }, 'crosses_below', indicatorTarget('ema', { period: 50 })),
      ],
      takeProfitPercent: 6,
      stopLossPercent: 3,
      trailingStopPercent: null,
      enabled: true,
    }),
  },
  {
    id: 'triple-ema',
    name: 'Triple EMA Stack',
    description: 'EMA 8 > EMA 21 > EMA 50 alignment',
    category: 'trend',
    createStrategy: () => ({
      id: uuidv4(),
      name: 'Triple EMA Stack',
      direction: 'long',
      entryConditions: [
        createIndicatorCondition('ema', { period: 8 }, 'greater_than', indicatorTarget('ema', { period: 21 })),
        createIndicatorCondition('ema', { period: 21 }, 'greater_than', indicatorTarget('ema', { period: 50 })),
        createPriceCondition('close', 'greater_than', indicatorTarget('ema', { period: 8 })),
      ],
      exitConditions: [
        createIndicatorCondition('ema', { period: 8 }, 'crosses_below', indicatorTarget('ema', { period: 21 })),
      ],
      takeProfitPercent: 5,
      stopLossPercent: 2,
      trailingStopPercent: null,
      enabled: true,
    }),
  },
  {
    id: 'golden-cross',
    name: 'Golden Cross (50/200)',
    description: 'Classic golden cross strategy',
    category: 'trend',
    createStrategy: () => ({
      id: uuidv4(),
      name: 'Golden Cross',
      direction: 'long',
      entryConditions: [
        createIndicatorCondition('sma', { period: 50 }, 'crosses_above', indicatorTarget('sma', { period: 200 })),
      ],
      exitConditions: [
        createIndicatorCondition('sma', { period: 50 }, 'crosses_below', indicatorTarget('sma', { period: 200 })),
      ],
      takeProfitPercent: 10,
      stopLossPercent: 5,
      trailingStopPercent: null,
      enabled: true,
    }),
  },

  // ==================== MOMENTUM ====================
  {
    id: 'rsi-oversold',
    name: 'RSI Oversold Bounce',
    description: 'Buy when RSI crosses above 30',
    category: 'momentum',
    createStrategy: () => ({
      id: uuidv4(),
      name: 'RSI Oversold',
      direction: 'long',
      entryConditions: [
        createIndicatorCondition('rsi', { period: 14 }, 'crosses_above', valueTarget(30)),
      ],
      exitConditions: [
        createIndicatorCondition('rsi', { period: 14 }, 'crosses_above', valueTarget(70)),
      ],
      takeProfitPercent: 4,
      stopLossPercent: 2,
      trailingStopPercent: null,
      enabled: true,
    }),
  },
  {
    id: 'rsi-momentum',
    name: 'RSI Momentum',
    description: 'RSI crosses above 50 with trend',
    category: 'momentum',
    createStrategy: () => ({
      id: uuidv4(),
      name: 'RSI Momentum',
      direction: 'long',
      entryConditions: [
        createIndicatorCondition('rsi', { period: 14 }, 'crosses_above', valueTarget(50)),
        createPriceCondition('close', 'greater_than', indicatorTarget('ema', { period: 50 })),
      ],
      exitConditions: [
        createIndicatorCondition('rsi', { period: 14 }, 'crosses_below', valueTarget(50)),
      ],
      takeProfitPercent: 5,
      stopLossPercent: 2.5,
      trailingStopPercent: null,
      enabled: true,
    }),
  },
  {
    id: 'macd-cross',
    name: 'MACD Cross',
    description: 'MACD line crosses above signal',
    category: 'momentum',
    createStrategy: () => ({
      id: uuidv4(),
      name: 'MACD Cross',
      direction: 'long',
      entryConditions: [
        createIndicatorCondition('macd', { fastPeriod: 12, slowPeriod: 26, signalPeriod: 9 }, 'crosses_above', valueTarget(0), 'histogram'),
      ],
      exitConditions: [
        createIndicatorCondition('macd', { fastPeriod: 12, slowPeriod: 26, signalPeriod: 9 }, 'crosses_below', valueTarget(0), 'histogram'),
      ],
      takeProfitPercent: 4,
      stopLossPercent: 2,
      trailingStopPercent: null,
      enabled: true,
    }),
  },
  {
    id: 'macd-trend',
    name: 'MACD + Trend Filter',
    description: 'MACD cross with EMA 200 trend filter',
    category: 'momentum',
    createStrategy: () => ({
      id: uuidv4(),
      name: 'MACD + Trend',
      direction: 'long',
      entryConditions: [
        createIndicatorCondition('macd', { fastPeriod: 12, slowPeriod: 26, signalPeriod: 9 }, 'crosses_above', valueTarget(0), 'histogram'),
        createPriceCondition('close', 'greater_than', indicatorTarget('ema', { period: 200 })),
      ],
      exitConditions: [
        createIndicatorCondition('macd', { fastPeriod: 12, slowPeriod: 26, signalPeriod: 9 }, 'crosses_below', valueTarget(0), 'histogram'),
      ],
      takeProfitPercent: 5,
      stopLossPercent: 2.5,
      trailingStopPercent: null,
      enabled: true,
    }),
  },
  {
    id: 'adx-trend-strength',
    name: 'ADX Trend Strength',
    description: 'Enter strong trends (ADX > 25) with direction',
    category: 'momentum',
    createStrategy: () => ({
      id: uuidv4(),
      name: 'ADX Trend',
      direction: 'long',
      entryConditions: [
        createIndicatorCondition('adx', { period: 14 }, 'greater_than', valueTarget(25)),
        createIndicatorCondition('adx', { period: 14 }, 'is_bullish', noneTarget(), 'direction'),
      ],
      exitConditions: [
        createIndicatorCondition('adx', { period: 14 }, 'less_than', valueTarget(20)),
      ],
      takeProfitPercent: 6,
      stopLossPercent: 3,
      trailingStopPercent: null,
      enabled: true,
    }),
  },

  // ==================== MEAN REVERSION ====================
  {
    id: 'bollinger-bounce',
    name: 'Bollinger Bounce',
    description: 'Buy when price touches lower Bollinger band',
    category: 'mean-reversion',
    createStrategy: () => ({
      id: uuidv4(),
      name: 'Bollinger Bounce',
      direction: 'long',
      entryConditions: [
        createPriceCondition('close', 'crosses_above', indicatorTarget('bollinger', { period: 20, stdDev: 2 }, 'lower')),
      ],
      exitConditions: [
        createPriceCondition('close', 'crosses_above', indicatorTarget('bollinger', { period: 20, stdDev: 2 }, 'upper')),
      ],
      takeProfitPercent: 3,
      stopLossPercent: 1.5,
      trailingStopPercent: null,
      enabled: true,
    }),
  },
  {
    id: 'bollinger-squeeze',
    name: 'Bollinger + RSI',
    description: 'Lower BB with RSI oversold',
    category: 'mean-reversion',
    createStrategy: () => ({
      id: uuidv4(),
      name: 'BB + RSI',
      direction: 'long',
      entryConditions: [
        createPriceCondition('close', 'less_than', indicatorTarget('bollinger', { period: 20, stdDev: 2 }, 'lower')),
        createIndicatorCondition('rsi', { period: 14 }, 'less_than', valueTarget(35)),
      ],
      exitConditions: [
        createPriceCondition('close', 'greater_than', indicatorTarget('bollinger', { period: 20, stdDev: 2 }, 'value')),
      ],
      takeProfitPercent: 3,
      stopLossPercent: 2,
      trailingStopPercent: null,
      enabled: true,
    }),
  },
  {
    id: 'rsi-extreme',
    name: 'RSI Extreme Reversal',
    description: 'Buy at RSI < 25, extreme oversold',
    category: 'mean-reversion',
    createStrategy: () => ({
      id: uuidv4(),
      name: 'RSI Extreme',
      direction: 'long',
      entryConditions: [
        createIndicatorCondition('rsi', { period: 14 }, 'crosses_above', valueTarget(25)),
      ],
      exitConditions: [
        createIndicatorCondition('rsi', { period: 14 }, 'greater_than', valueTarget(60)),
      ],
      takeProfitPercent: 4,
      stopLossPercent: 2,
      trailingStopPercent: null,
      enabled: true,
    }),
  },

  // ==================== BREAKOUT ====================
  {
    id: 'bollinger-breakout',
    name: 'Bollinger Breakout',
    description: 'Buy when price breaks above upper BB',
    category: 'breakout',
    createStrategy: () => ({
      id: uuidv4(),
      name: 'BB Breakout',
      direction: 'long',
      entryConditions: [
        createPriceCondition('close', 'crosses_above', indicatorTarget('bollinger', { period: 20, stdDev: 2 }, 'upper')),
      ],
      exitConditions: [
        createPriceCondition('close', 'crosses_below', indicatorTarget('bollinger', { period: 20, stdDev: 2 }, 'value')),
      ],
      takeProfitPercent: 5,
      stopLossPercent: 2,
      trailingStopPercent: null,
      enabled: true,
    }),
  },
  {
    id: 'ema-breakout',
    name: 'EMA 200 Breakout',
    description: 'Price breaks above EMA 200',
    category: 'breakout',
    createStrategy: () => ({
      id: uuidv4(),
      name: 'EMA 200 Breakout',
      direction: 'long',
      entryConditions: [
        createPriceCondition('close', 'crosses_above', indicatorTarget('ema', { period: 200 })),
        createIndicatorCondition('rsi', { period: 14 }, 'greater_than', valueTarget(50)),
      ],
      exitConditions: [
        createPriceCondition('close', 'crosses_below', indicatorTarget('ema', { period: 200 })),
      ],
      takeProfitPercent: 6,
      stopLossPercent: 3,
      trailingStopPercent: null,
      enabled: true,
    }),
  },
  {
    id: 'volume-breakout',
    name: 'Volume Breakout',
    description: 'Price above EMA with high volume',
    category: 'breakout',
    createStrategy: () => ({
      id: uuidv4(),
      name: 'Volume Breakout',
      direction: 'long',
      entryConditions: [
        createPriceCondition('close', 'crosses_above', indicatorTarget('ema', { period: 21 })),
        createIndicatorCondition('volumeSma', { period: 20 }, 'greater_than', valueTarget(1.5), 'volumeRatio'),
      ],
      exitConditions: [
        createPriceCondition('close', 'crosses_below', indicatorTarget('ema', { period: 21 })),
      ],
      takeProfitPercent: 5,
      stopLossPercent: 2,
      trailingStopPercent: null,
      enabled: true,
    }),
  },

  // ==================== SCALPING ====================
  {
    id: 'rsi-scalp',
    name: 'RSI Scalp',
    description: 'Quick RSI bounces with tight stops',
    category: 'scalping',
    createStrategy: () => ({
      id: uuidv4(),
      name: 'RSI Scalp',
      direction: 'long',
      entryConditions: [
        createIndicatorCondition('rsi', { period: 7 }, 'crosses_above', valueTarget(30)),
      ],
      exitConditions: [
        createIndicatorCondition('rsi', { period: 7 }, 'greater_than', valueTarget(55)),
      ],
      takeProfitPercent: 1.5,
      stopLossPercent: 0.75,
      trailingStopPercent: null,
      enabled: true,
    }),
  },
  {
    id: 'ema-scalp',
    name: 'EMA Scalp 5/13',
    description: 'Fast EMA crosses for scalping',
    category: 'scalping',
    createStrategy: () => ({
      id: uuidv4(),
      name: 'EMA Scalp',
      direction: 'long',
      entryConditions: [
        createIndicatorCondition('ema', { period: 5 }, 'crosses_above', indicatorTarget('ema', { period: 13 })),
      ],
      exitConditions: [
        createIndicatorCondition('ema', { period: 5 }, 'crosses_below', indicatorTarget('ema', { period: 13 })),
      ],
      takeProfitPercent: 1,
      stopLossPercent: 0.5,
      trailingStopPercent: null,
      enabled: true,
    }),
  },

  // ==================== SWING ====================
  {
    id: 'swing-pullback',
    name: 'Swing Pullback',
    description: 'Buy pullbacks in uptrend',
    category: 'swing',
    createStrategy: () => ({
      id: uuidv4(),
      name: 'Swing Pullback',
      direction: 'long',
      entryConditions: [
        createPriceCondition('close', 'greater_than', indicatorTarget('ema', { period: 50 })),
        createPriceCondition('close', 'crosses_above', indicatorTarget('ema', { period: 21 })),
        createIndicatorCondition('rsi', { period: 14 }, 'greater_than', valueTarget(40)),
      ],
      exitConditions: [
        createIndicatorCondition('rsi', { period: 14 }, 'greater_than', valueTarget(70)),
      ],
      takeProfitPercent: 6,
      stopLossPercent: 3,
      trailingStopPercent: 2,
      enabled: true,
    }),
  },
  {
    id: 'swing-trend',
    name: 'Swing Trend Follow',
    description: 'Ride the trend with trailing stop',
    category: 'swing',
    createStrategy: () => ({
      id: uuidv4(),
      name: 'Swing Trend',
      direction: 'long',
      entryConditions: [
        createIndicatorCondition('supertrend', { period: 10, multiplier: 3 }, 'turns_bullish', noneTarget(), 'direction'),
        createPriceCondition('close', 'greater_than', indicatorTarget('ema', { period: 50 })),
      ],
      exitConditions: [
        createIndicatorCondition('supertrend', { period: 10, multiplier: 3 }, 'turns_bearish', noneTarget(), 'direction'),
      ],
      takeProfitPercent: 8,
      stopLossPercent: 3,
      trailingStopPercent: 2.5,
      enabled: true,
    }),
  },
  {
    id: 'multi-indicator',
    name: 'Multi-Indicator Confluence',
    description: 'Multiple indicators align for entry',
    category: 'swing',
    createStrategy: () => ({
      id: uuidv4(),
      name: 'Multi Confluence',
      direction: 'long',
      entryConditions: [
        createIndicatorCondition('supertrend', { period: 10, multiplier: 3 }, 'is_bullish', noneTarget(), 'direction'),
        createIndicatorCondition('rsi', { period: 14 }, 'greater_than', valueTarget(50)),
        createIndicatorCondition('macd', { fastPeriod: 12, slowPeriod: 26, signalPeriod: 9 }, 'greater_than', valueTarget(0), 'histogram'),
        createPriceCondition('close', 'greater_than', indicatorTarget('ema', { period: 50 })),
      ],
      exitConditions: [
        createIndicatorCondition('supertrend', { period: 10, multiplier: 3 }, 'turns_bearish', noneTarget(), 'direction'),
      ],
      takeProfitPercent: 7,
      stopLossPercent: 3,
      trailingStopPercent: 2,
      enabled: true,
    }),
  },

  // ==================== ADDITIONAL STRATEGIES ====================
  {
    id: 'supertrend-tight',
    name: 'Supertrend Tight (7/2)',
    description: 'Faster Supertrend settings',
    category: 'scalping',
    createStrategy: () => ({
      id: uuidv4(),
      name: 'ST Tight',
      direction: 'long',
      entryConditions: [
        createIndicatorCondition('supertrend', { period: 7, multiplier: 2 }, 'turns_bullish', noneTarget(), 'direction'),
      ],
      exitConditions: [
        createIndicatorCondition('supertrend', { period: 7, multiplier: 2 }, 'turns_bearish', noneTarget(), 'direction'),
      ],
      takeProfitPercent: 3,
      stopLossPercent: 1.5,
      trailingStopPercent: null,
      enabled: true,
    }),
  },
  {
    id: 'double-supertrend',
    name: 'Double Supertrend',
    description: 'Both ST 10/3 and ST 7/2 bullish',
    category: 'trend',
    createStrategy: () => ({
      id: uuidv4(),
      name: 'Double ST',
      direction: 'long',
      entryConditions: [
        createIndicatorCondition('supertrend', { period: 10, multiplier: 3 }, 'is_bullish', noneTarget(), 'direction'),
        createIndicatorCondition('supertrend', { period: 7, multiplier: 2 }, 'turns_bullish', noneTarget(), 'direction'),
      ],
      exitConditions: [
        createIndicatorCondition('supertrend', { period: 10, multiplier: 3 }, 'turns_bearish', noneTarget(), 'direction'),
      ],
      takeProfitPercent: 5,
      stopLossPercent: 2,
      trailingStopPercent: null,
      enabled: true,
    }),
  },
  {
    id: 'rsi-macd-combo',
    name: 'RSI + MACD Combo',
    description: 'RSI above 50 + MACD histogram positive',
    category: 'momentum',
    createStrategy: () => ({
      id: uuidv4(),
      name: 'RSI + MACD',
      direction: 'long',
      entryConditions: [
        createIndicatorCondition('rsi', { period: 14 }, 'crosses_above', valueTarget(50)),
        createIndicatorCondition('macd', { fastPeriod: 12, slowPeriod: 26, signalPeriod: 9 }, 'greater_than', valueTarget(0), 'histogram'),
      ],
      exitConditions: [
        createIndicatorCondition('rsi', { period: 14 }, 'crosses_below', valueTarget(45)),
      ],
      takeProfitPercent: 5,
      stopLossPercent: 2.5,
      trailingStopPercent: null,
      enabled: true,
    }),
  },
  {
    id: 'trend-pullback-adx',
    name: 'Trend Pullback + ADX',
    description: 'Pullback to EMA in strong trend',
    category: 'swing',
    createStrategy: () => ({
      id: uuidv4(),
      name: 'Trend Pullback',
      direction: 'long',
      entryConditions: [
        createIndicatorCondition('adx', { period: 14 }, 'greater_than', valueTarget(25)),
        createPriceCondition('close', 'crosses_above', indicatorTarget('ema', { period: 21 })),
        createPriceCondition('close', 'greater_than', indicatorTarget('ema', { period: 50 })),
      ],
      exitConditions: [
        createIndicatorCondition('adx', { period: 14 }, 'less_than', valueTarget(20)),
      ],
      takeProfitPercent: 6,
      stopLossPercent: 2.5,
      trailingStopPercent: 2,
      enabled: true,
    }),
  },
];

// Category metadata
export const CATEGORY_INFO: Record<StrategyTemplate['category'], { label: string; icon: string; description: string }> = {
  trend: { label: 'Trend Following', icon: '📈', description: 'Follow the market direction' },
  momentum: { label: 'Momentum', icon: '🚀', description: 'Capture momentum moves' },
  'mean-reversion': { label: 'Mean Reversion', icon: '🔄', description: 'Bet on price returning to average' },
  breakout: { label: 'Breakout', icon: '💥', description: 'Trade price breakouts' },
  scalping: { label: 'Scalping', icon: '⚡', description: 'Quick in-and-out trades' },
  swing: { label: 'Swing', icon: '🌊', description: 'Multi-day position trades' },
};
