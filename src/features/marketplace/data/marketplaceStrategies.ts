import { Strategy, StrategyCondition } from '@/features/strategy/types/strategyTypes';
import { v4 as uuidv4 } from 'uuid';

// ============= Risk Level Types =============

export type RiskLevel = 'low' | 'medium' | 'high' | 'very-high';

export interface MarketplaceStrategy {
  id: string;
  name: string;
  description: string;
  category: 'trend-following' | 'mean-reversion' | 'momentum' | 'breakout' | 'scalping';
  riskLevel: RiskLevel;
  expectedWinRate: string;
  recommendedTimeframes: string[];
  author: string;
  tags: string[];
  strategy: Omit<Strategy, 'id' | 'enabled'>;
}

// ============= Helper to create conditions =============

const createCondition = (
  sourceType: StrategyCondition['source']['type'],
  operator: StrategyCondition['operator'],
  targetType: StrategyCondition['target']['type'],
  sourceIndicator?: StrategyCondition['source']['indicator'],
  targetIndicator?: StrategyCondition['target']['indicator'],
  targetValue?: number,
  targetPriceField?: 'close' | 'open' | 'high' | 'low',
  sourceIndicatorField?: StrategyCondition['source']['indicatorField']
): StrategyCondition => ({
  id: uuidv4(),
  source: {
    type: sourceType,
    indicator: sourceIndicator,
    indicatorField: sourceIndicatorField ?? 'value',
  },
  operator,
  target: {
    type: targetType,
    indicator: targetIndicator,
    value: targetValue,
    priceField: targetPriceField,
  },
  enabled: true,
});

// ============= Marketplace Strategies =============

export const MARKETPLACE_STRATEGIES: MarketplaceStrategy[] = [
  // ============= TREND FOLLOWING =============
  {
    id: 'golden-cross',
    name: 'Golden Cross',
    description: 'Classic trend-following strategy that enters long when the 50-period SMA crosses above the 200-period SMA. This signals a potential bullish trend reversal. Exit when SMA50 crosses below SMA200.',
    category: 'trend-following',
    riskLevel: 'low',
    expectedWinRate: '45-55%',
    recommendedTimeframes: ['4h', '1d'],
    author: 'Classic Trading',
    tags: ['beginner-friendly', 'long-term', 'low-frequency'],
    strategy: {
      name: 'Golden Cross',
      direction: 'long',
      entryConditions: [
        createCondition(
          'indicator', 'crosses_above', 'indicator',
          { type: 'sma', params: { period: 50 }, field: 'value' },
          { type: 'sma', params: { period: 200 }, field: 'value' }
        ),
      ],
      exitConditions: [
        createCondition(
          'indicator', 'crosses_below', 'indicator',
          { type: 'sma', params: { period: 50 }, field: 'value' },
          { type: 'sma', params: { period: 200 }, field: 'value' }
        ),
      ],
      takeProfitPercent: null,
      stopLossPercent: 5,
      trailingStopPercent: null,
    },
  },
  {
    id: 'supertrend-trend',
    name: 'Supertrend Rider',
    description: 'Rides strong trends using Supertrend indicator. Enters when Supertrend flips to bullish (green) and ADX confirms trend strength above 25. Uses trailing stop for profit protection.',
    category: 'trend-following',
    riskLevel: 'medium',
    expectedWinRate: '40-50%',
    recommendedTimeframes: ['1h', '4h'],
    author: 'Trend Systems',
    tags: ['trend', 'trailing-stop', 'ADX-filtered'],
    strategy: {
      name: 'Supertrend Rider',
      direction: 'long',
      entryConditions: [
        createCondition(
          'indicator', 'equals', 'value',
          { type: 'supertrend', params: { period: 10, multiplier: 3 }, field: 'direction' },
          undefined, 1, undefined, 'direction'
        ),
        createCondition(
          'indicator', 'greater_than', 'value',
          { type: 'adx', params: { period: 14 }, field: 'value' },
          undefined, 25
        ),
      ],
      exitConditions: [
        createCondition(
          'indicator', 'equals', 'value',
          { type: 'supertrend', params: { period: 10, multiplier: 3 }, field: 'direction' },
          undefined, -1, undefined, 'direction'
        ),
      ],
      takeProfitPercent: null,
      stopLossPercent: 3,
      trailingStopPercent: 2,
    },
  },
  {
    id: 'ema-ribbon',
    name: 'EMA Ribbon Trend',
    description: 'Uses multiple EMAs (8, 21, 55) aligned in bullish order. Enters when all EMAs are stacked (8 > 21 > 55) and price pulls back to EMA21. Conservative approach with tight stop loss.',
    category: 'trend-following',
    riskLevel: 'low',
    expectedWinRate: '50-60%',
    recommendedTimeframes: ['15m', '1h', '4h'],
    author: 'EMA Trading',
    tags: ['pullback', 'multi-ema', 'conservative'],
    strategy: {
      name: 'EMA Ribbon Trend',
      direction: 'long',
      entryConditions: [
        createCondition(
          'indicator', 'greater_than', 'indicator',
          { type: 'ema', params: { period: 8 }, field: 'value' },
          { type: 'ema', params: { period: 21 }, field: 'value' }
        ),
        createCondition(
          'indicator', 'greater_than', 'indicator',
          { type: 'ema', params: { period: 21 }, field: 'value' },
          { type: 'ema', params: { period: 55 }, field: 'value' }
        ),
        createCondition(
          'price_close', 'crosses_above', 'indicator',
          undefined,
          { type: 'ema', params: { period: 21 }, field: 'value' }
        ),
      ],
      exitConditions: [
        createCondition(
          'price_close', 'crosses_below', 'indicator',
          undefined,
          { type: 'ema', params: { period: 55 }, field: 'value' }
        ),
      ],
      takeProfitPercent: 8,
      stopLossPercent: 2,
      trailingStopPercent: null,
    },
  },

  // ============= MOMENTUM =============
  {
    id: 'rsi-divergence',
    name: 'RSI Oversold Bounce',
    description: 'Buys when RSI drops below 30 (oversold) and then crosses back above 30, indicating potential reversal. Combined with price above 200 SMA for trend filter.',
    category: 'momentum',
    riskLevel: 'medium',
    expectedWinRate: '55-65%',
    recommendedTimeframes: ['1h', '4h'],
    author: 'RSI Systems',
    tags: ['oversold', 'reversal', 'filtered'],
    strategy: {
      name: 'RSI Oversold Bounce',
      direction: 'long',
      entryConditions: [
        createCondition(
          'indicator', 'crosses_above', 'value',
          { type: 'rsi', params: { period: 14 }, field: 'value' },
          undefined, 30
        ),
        createCondition(
          'price_close', 'greater_than', 'indicator',
          undefined,
          { type: 'sma', params: { period: 200 }, field: 'value' }
        ),
      ],
      exitConditions: [
        createCondition(
          'indicator', 'greater_than', 'value',
          { type: 'rsi', params: { period: 14 }, field: 'value' },
          undefined, 70
        ),
      ],
      takeProfitPercent: 5,
      stopLossPercent: 2,
      trailingStopPercent: null,
    },
  },
  {
    id: 'macd-momentum',
    name: 'MACD Momentum',
    description: 'Enters on MACD line crossing above signal line with positive histogram. ADX filter ensures trend strength. Classic momentum strategy.',
    category: 'momentum',
    riskLevel: 'medium',
    expectedWinRate: '45-55%',
    recommendedTimeframes: ['1h', '4h', '1d'],
    author: 'MACD Trading',
    tags: ['crossover', 'histogram', 'trend-filtered'],
    strategy: {
      name: 'MACD Momentum',
      direction: 'long',
      entryConditions: [
        createCondition(
          'indicator', 'crosses_above', 'indicator',
          { type: 'macd', params: { fast: 12, slow: 26, signal: 9 }, field: 'value' },
          { type: 'macd', params: { fast: 12, slow: 26, signal: 9 }, field: 'signal' }
        ),
        createCondition(
          'indicator', 'greater_than', 'value',
          { type: 'macd', params: { fast: 12, slow: 26, signal: 9 }, field: 'histogram' },
          undefined, 0
        ),
      ],
      exitConditions: [
        createCondition(
          'indicator', 'crosses_below', 'indicator',
          { type: 'macd', params: { fast: 12, slow: 26, signal: 9 }, field: 'value' },
          { type: 'macd', params: { fast: 12, slow: 26, signal: 9 }, field: 'signal' }
        ),
      ],
      takeProfitPercent: 6,
      stopLossPercent: 2.5,
      trailingStopPercent: null,
    },
  },

  // ============= MEAN REVERSION =============
  {
    id: 'bollinger-bounce',
    name: 'Bollinger Band Bounce',
    description: 'Mean reversion strategy that buys when price touches lower Bollinger Band and RSI is oversold. Targets the middle band (SMA) for exit.',
    category: 'mean-reversion',
    riskLevel: 'medium',
    expectedWinRate: '60-70%',
    recommendedTimeframes: ['15m', '1h'],
    author: 'Mean Reversion Labs',
    tags: ['bands', 'oversold', 'quick-profit'],
    strategy: {
      name: 'Bollinger Band Bounce',
      direction: 'long',
      entryConditions: [
        createCondition(
          'price_close', 'less_than', 'indicator',
          undefined,
          { type: 'bollinger', params: { period: 20, stdDev: 2 }, field: 'lower' }
        ),
        createCondition(
          'indicator', 'less_than', 'value',
          { type: 'rsi', params: { period: 14 }, field: 'value' },
          undefined, 35
        ),
      ],
      exitConditions: [
        createCondition(
          'price_close', 'greater_than', 'indicator',
          undefined,
          { type: 'bollinger', params: { period: 20, stdDev: 2 }, field: 'value' }
        ),
      ],
      takeProfitPercent: 3,
      stopLossPercent: 1.5,
      trailingStopPercent: null,
    },
  },

  // ============= BREAKOUT =============
  {
    id: 'volatility-breakout',
    name: 'Volatility Breakout',
    description: 'Catches explosive moves when price breaks above upper Bollinger Band with strong ADX. High risk, high reward strategy for trending markets.',
    category: 'breakout',
    riskLevel: 'high',
    expectedWinRate: '35-45%',
    recommendedTimeframes: ['1h', '4h'],
    author: 'Breakout Systems',
    tags: ['volatility', 'momentum', 'high-reward'],
    strategy: {
      name: 'Volatility Breakout',
      direction: 'long',
      entryConditions: [
        createCondition(
          'price_close', 'greater_than', 'indicator',
          undefined,
          { type: 'bollinger', params: { period: 20, stdDev: 2 }, field: 'upper' }
        ),
        createCondition(
          'indicator', 'greater_than', 'value',
          { type: 'adx', params: { period: 14 }, field: 'value' },
          undefined, 30
        ),
        createCondition(
          'indicator', 'greater_than', 'indicator',
          { type: 'adx', params: { period: 14 }, field: 'plusDI' },
          { type: 'adx', params: { period: 14 }, field: 'minusDI' },
          undefined, undefined, 'plusDI'
        ),
      ],
      exitConditions: [
        createCondition(
          'price_close', 'less_than', 'indicator',
          undefined,
          { type: 'bollinger', params: { period: 20, stdDev: 2 }, field: 'value' }
        ),
      ],
      takeProfitPercent: 10,
      stopLossPercent: 3,
      trailingStopPercent: 2,
    },
  },

  // ============= SCALPING =============
  {
    id: 'ema-scalp',
    name: 'EMA Scalper',
    description: 'Fast scalping strategy using 9 and 21 EMA crossovers. Only trades when ADX shows low volatility (ranging market). Quick in-and-out trades.',
    category: 'scalping',
    riskLevel: 'high',
    expectedWinRate: '55-60%',
    recommendedTimeframes: ['5m', '15m'],
    author: 'Scalp Trading',
    tags: ['fast', 'crossover', 'ranging-market'],
    strategy: {
      name: 'EMA Scalper',
      direction: 'long',
      entryConditions: [
        createCondition(
          'indicator', 'crosses_above', 'indicator',
          { type: 'ema', params: { period: 9 }, field: 'value' },
          { type: 'ema', params: { period: 21 }, field: 'value' }
        ),
        createCondition(
          'indicator', 'less_than', 'value',
          { type: 'adx', params: { period: 14 }, field: 'value' },
          undefined, 25
        ),
      ],
      exitConditions: [
        createCondition(
          'indicator', 'crosses_below', 'indicator',
          { type: 'ema', params: { period: 9 }, field: 'value' },
          { type: 'ema', params: { period: 21 }, field: 'value' }
        ),
      ],
      takeProfitPercent: 1.5,
      stopLossPercent: 0.75,
      trailingStopPercent: null,
    },
  },

  // ============= ADVANCED COMBINED =============
  {
    id: 'triple-confirmation',
    name: 'Triple Confirmation',
    description: 'Ultra-conservative strategy requiring 3 confirmations: Supertrend bullish, MACD crossover, and RSI above 50. Lower frequency but higher quality trades.',
    category: 'trend-following',
    riskLevel: 'low',
    expectedWinRate: '60-70%',
    recommendedTimeframes: ['4h', '1d'],
    author: 'Conservative Trading',
    tags: ['multi-indicator', 'high-probability', 'conservative'],
    strategy: {
      name: 'Triple Confirmation',
      direction: 'long',
      entryConditions: [
        createCondition(
          'indicator', 'equals', 'value',
          { type: 'supertrend', params: { period: 10, multiplier: 3 }, field: 'direction' },
          undefined, 1, undefined, 'direction'
        ),
        createCondition(
          'indicator', 'greater_than', 'indicator',
          { type: 'macd', params: { fast: 12, slow: 26, signal: 9 }, field: 'value' },
          { type: 'macd', params: { fast: 12, slow: 26, signal: 9 }, field: 'signal' }
        ),
        createCondition(
          'indicator', 'greater_than', 'value',
          { type: 'rsi', params: { period: 14 }, field: 'value' },
          undefined, 50
        ),
      ],
      exitConditions: [
        createCondition(
          'indicator', 'equals', 'value',
          { type: 'supertrend', params: { period: 10, multiplier: 3 }, field: 'direction' },
          undefined, -1, undefined, 'direction'
        ),
      ],
      takeProfitPercent: 10,
      stopLossPercent: 3,
      trailingStopPercent: 2,
    },
  },
  {
    id: 'adx-di-crossover',
    name: 'ADX DI Crossover',
    description: 'Trend strength strategy using ADX directional indicators. Enters when +DI crosses above -DI and ADX is rising above 20. Strong trend filter.',
    category: 'trend-following',
    riskLevel: 'medium',
    expectedWinRate: '50-55%',
    recommendedTimeframes: ['1h', '4h'],
    author: 'ADX Systems',
    tags: ['ADX', 'directional', 'trend-strength'],
    strategy: {
      name: 'ADX DI Crossover',
      direction: 'long',
      entryConditions: [
        createCondition(
          'indicator', 'crosses_above', 'indicator',
          { type: 'adx', params: { period: 14 }, field: 'plusDI' },
          { type: 'adx', params: { period: 14 }, field: 'minusDI' },
          undefined, undefined, 'plusDI'
        ),
        createCondition(
          'indicator', 'greater_than', 'value',
          { type: 'adx', params: { period: 14 }, field: 'value' },
          undefined, 20
        ),
      ],
      exitConditions: [
        createCondition(
          'indicator', 'crosses_below', 'indicator',
          { type: 'adx', params: { period: 14 }, field: 'plusDI' },
          { type: 'adx', params: { period: 14 }, field: 'minusDI' },
          undefined, undefined, 'plusDI'
        ),
      ],
      takeProfitPercent: 8,
      stopLossPercent: 3,
      trailingStopPercent: 2,
    },
  },
  // ============= SCALPING =============
  {
    id: 'momentum-sniper',
    name: 'Momentum Sniper',
    description: 'High win-rate scalping strategy optimized for 15min timeframe. Requires 6 confirmations before entry: Supertrend bullish, ADX trending (>25), bulls in control (+DI > -DI), price above EMA20, EMA20 above EMA50, and above-average volume. Takes quick 1% profits with wide 5% stop loss. Moderate exits protect capital when trend weakens.',
    category: 'scalping',
    riskLevel: 'medium',
    expectedWinRate: '75-85%',
    recommendedTimeframes: ['15m'],
    author: 'Sniper Trading',
    tags: ['scalping', 'high-winrate', 'multi-confirmation', 'volume-filtered', '15min'],
    strategy: {
      name: 'Momentum Sniper',
      direction: 'long',
      entryConditions: [
        // 1. Supertrend is green (bullish)
        createCondition(
          'indicator', 'equals', 'value',
          { type: 'supertrend', params: { period: 10, multiplier: 3 }, field: 'direction' },
          undefined, 1, undefined, 'direction'
        ),
        // 2. ADX > 25 (strong trend, market not stuck)
        createCondition(
          'indicator', 'greater_than', 'value',
          { type: 'adx', params: { period: 14 }, field: 'value' },
          undefined, 25
        ),
        // 3. +DI > -DI (bulls dominating)
        createCondition(
          'indicator', 'greater_than', 'indicator',
          { type: 'adx', params: { period: 14 }, field: 'plusDI' },
          { type: 'adx', params: { period: 14 }, field: 'minusDI' },
          undefined, undefined, 'plusDI'
        ),
        // 4. Price > EMA(20)
        createCondition(
          'price_close', 'greater_than', 'indicator',
          undefined,
          { type: 'ema', params: { period: 20 }, field: 'value' }
        ),
        // 5. EMA(20) > EMA(50) (trend alignment)
        createCondition(
          'indicator', 'greater_than', 'indicator',
          { type: 'ema', params: { period: 20 }, field: 'value' },
          { type: 'ema', params: { period: 50 }, field: 'value' }
        ),
        // 6. Volume > SMA(Volume, 20) - above average volume
        createCondition(
          'indicator', 'greater_than', 'value',
          { type: 'volumeSma', params: { period: 20 }, field: 'volumeRatio' },
          undefined, 1, undefined, 'volumeRatio'
        ),
      ],
      exitConditions: [
        // Exit 1: Supertrend turns red (trend reversed)
        createCondition(
          'indicator', 'equals', 'value',
          { type: 'supertrend', params: { period: 10, multiplier: 3 }, field: 'direction' },
          undefined, -1, undefined, 'direction'
        ),
        // Exit 2: -DI > +DI (bears took control)
        createCondition(
          'indicator', 'greater_than', 'indicator',
          { type: 'adx', params: { period: 14 }, field: 'minusDI' },
          { type: 'adx', params: { period: 14 }, field: 'plusDI' },
          undefined, undefined, 'minusDI'
        ),
      ],
      takeProfitPercent: 1,      // Quick 1% profit target
      stopLossPercent: 5,        // Wide 5% stop loss
      trailingStopPercent: null, // No trailing, rely on signal exits
    },
  },
];

// ============= Risk Level Info =============

export const RISK_LEVEL_INFO: Record<RiskLevel, { label: string; color: string; bgColor: string; description: string }> = {
  'low': {
    label: 'Low Risk',
    color: 'text-green-400',
    bgColor: 'bg-green-500/20',
    description: 'Conservative strategy with tight stops and filtered entries',
  },
  'medium': {
    label: 'Medium Risk',
    color: 'text-yellow-400',
    bgColor: 'bg-yellow-500/20',
    description: 'Balanced risk/reward with moderate position sizing',
  },
  'high': {
    label: 'High Risk',
    color: 'text-orange-400',
    bgColor: 'bg-orange-500/20',
    description: 'Aggressive strategy with larger stops and higher reward targets',
  },
  'very-high': {
    label: 'Very High Risk',
    color: 'text-red-400',
    bgColor: 'bg-red-500/20',
    description: 'Speculative strategy for experienced traders only',
  },
};

export const CATEGORY_INFO: Record<MarketplaceStrategy['category'], { label: string; icon: string; description: string }> = {
  'trend-following': {
    label: 'Trend Following',
    icon: '📈',
    description: 'Strategies that ride market trends',
  },
  'mean-reversion': {
    label: 'Mean Reversion',
    icon: '🔄',
    description: 'Strategies that bet on price returning to average',
  },
  'momentum': {
    label: 'Momentum',
    icon: '🚀',
    description: 'Strategies based on price momentum',
  },
  'breakout': {
    label: 'Breakout',
    icon: '💥',
    description: 'Strategies that catch explosive moves',
  },
  'scalping': {
    label: 'Scalping',
    icon: '⚡',
    description: 'Quick in-and-out trades',
  },
};
