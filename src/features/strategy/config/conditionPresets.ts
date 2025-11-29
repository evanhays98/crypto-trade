import { IndicatorType } from '@/features/crypto/services/indicators';
import { ConditionOperator, StrategyCondition, StrategyIndicatorConfig } from '@/features/strategy/types/strategyTypes';
import { v4 as uuidv4 } from 'uuid';

// ============= Preset Types =============

export interface ConditionPreset {
  id: string;
  label: string;
  description: string;
  category: 'state' | 'comparison' | 'crossover' | 'slope';
  icon: string;
  createCondition: () => Omit<StrategyCondition, 'id' | 'enabled'>;
}

export interface IndicatorPresetGroup {
  indicatorType: IndicatorType;
  label: string;
  icon: string;
  description: string;
  defaultParams: Record<string, number>;
  presets: ConditionPreset[];
}

// ============= Operator Labels =============

export const OPERATOR_LABELS: Record<ConditionOperator, { label: string; description: string }> = {
  crosses_above: { label: 'Crosses Above', description: 'Value goes from below to above' },
  crosses_below: { label: 'Crosses Below', description: 'Value goes from above to below' },
  greater_than: { label: 'Greater Than (>)', description: 'Value is above' },
  less_than: { label: 'Less Than (<)', description: 'Value is below' },
  equals: { label: 'Equals (=)', description: 'Value equals (with tolerance)' },
  is_bullish: { label: 'Is Bullish', description: 'Indicator shows bullish/uptrend' },
  is_bearish: { label: 'Is Bearish', description: 'Indicator shows bearish/downtrend' },
  turns_bullish: { label: 'Turns Bullish', description: 'Just changed to bullish' },
  turns_bearish: { label: 'Turns Bearish', description: 'Just changed to bearish' },
  is_rising: { label: 'Is Rising', description: 'Value increasing over N periods' },
  is_falling: { label: 'Is Falling', description: 'Value decreasing over N periods' },
};

// ============= State-based operators (no target needed) =============

const STATE_OPERATORS: ConditionOperator[] = ['is_bullish', 'is_bearish', 'turns_bullish', 'turns_bearish', 'is_rising', 'is_falling'];

export const isStateOperator = (operator: ConditionOperator): boolean => {
  return STATE_OPERATORS.includes(operator);
};

// ============= Indicator Preset Groups =============

export const INDICATOR_PRESETS: IndicatorPresetGroup[] = [
  // ============= SUPERTREND =============
  {
    indicatorType: 'supertrend',
    label: 'Supertrend',
    icon: '📈',
    description: 'Trend-following indicator',
    defaultParams: { period: 10, multiplier: 3 },
    presets: [
      {
        id: 'supertrend-bullish',
        label: 'Is Bullish (Uptrend)',
        description: 'Supertrend line is below price',
        category: 'state',
        icon: '🟢',
        createCondition: () => ({
          source: {
            type: 'indicator',
            indicator: { type: 'supertrend', params: { period: 10, multiplier: 3 }, field: 'direction' },
            indicatorField: 'direction',
          },
          operator: 'is_bullish',
          target: { type: 'none' },
        }),
      },
      {
        id: 'supertrend-bearish',
        label: 'Is Bearish (Downtrend)',
        description: 'Supertrend line is above price',
        category: 'state',
        icon: '🔴',
        createCondition: () => ({
          source: {
            type: 'indicator',
            indicator: { type: 'supertrend', params: { period: 10, multiplier: 3 }, field: 'direction' },
            indicatorField: 'direction',
          },
          operator: 'is_bearish',
          target: { type: 'none' },
        }),
      },
      {
        id: 'supertrend-turns-bullish',
        label: 'Turns Bullish',
        description: 'Just flipped from bearish to bullish',
        category: 'crossover',
        icon: '↗️',
        createCondition: () => ({
          source: {
            type: 'indicator',
            indicator: { type: 'supertrend', params: { period: 10, multiplier: 3 }, field: 'direction' },
            indicatorField: 'direction',
          },
          operator: 'turns_bullish',
          target: { type: 'none' },
        }),
      },
      {
        id: 'supertrend-turns-bearish',
        label: 'Turns Bearish',
        description: 'Just flipped from bullish to bearish',
        category: 'crossover',
        icon: '↘️',
        createCondition: () => ({
          source: {
            type: 'indicator',
            indicator: { type: 'supertrend', params: { period: 10, multiplier: 3 }, field: 'direction' },
            indicatorField: 'direction',
          },
          operator: 'turns_bearish',
          target: { type: 'none' },
        }),
      },
    ],
  },
  
  // ============= ADX =============
  {
    indicatorType: 'adx',
    label: 'ADX',
    icon: '💪',
    description: 'Trend strength indicator',
    defaultParams: { period: 14 },
    presets: [
      {
        id: 'adx-strong-trend',
        label: 'Strong Trend (ADX > 25)',
        description: 'Market is trending strongly',
        category: 'comparison',
        icon: '📊',
        createCondition: () => ({
          source: {
            type: 'indicator',
            indicator: { type: 'adx', params: { period: 14 }, field: 'value' },
            indicatorField: 'value',
          },
          operator: 'greater_than',
          target: { type: 'value', value: 25 },
        }),
      },
      {
        id: 'adx-weak-trend',
        label: 'Weak/Range (ADX < 20)',
        description: 'Market is ranging or indecisive',
        category: 'comparison',
        icon: '📉',
        createCondition: () => ({
          source: {
            type: 'indicator',
            indicator: { type: 'adx', params: { period: 14 }, field: 'value' },
            indicatorField: 'value',
          },
          operator: 'less_than',
          target: { type: 'value', value: 20 },
        }),
      },
      {
        id: 'adx-bulls-dominate',
        label: 'Bulls Dominate (+DI > -DI)',
        description: 'Bullish momentum is stronger',
        category: 'comparison',
        icon: '🐂',
        createCondition: () => ({
          source: {
            type: 'indicator',
            indicator: { type: 'adx', params: { period: 14 }, field: 'plusDI' },
            indicatorField: 'plusDI',
          },
          operator: 'greater_than',
          target: { 
            type: 'indicator', 
            indicator: { type: 'adx', params: { period: 14 }, field: 'minusDI' },
          },
        }),
      },
      {
        id: 'adx-bears-dominate',
        label: 'Bears Dominate (-DI > +DI)',
        description: 'Bearish momentum is stronger',
        category: 'comparison',
        icon: '🐻',
        createCondition: () => ({
          source: {
            type: 'indicator',
            indicator: { type: 'adx', params: { period: 14 }, field: 'minusDI' },
            indicatorField: 'minusDI',
          },
          operator: 'greater_than',
          target: { 
            type: 'indicator', 
            indicator: { type: 'adx', params: { period: 14 }, field: 'plusDI' },
          },
        }),
      },
      {
        id: 'adx-di-bullish-cross',
        label: '+DI Crosses Above -DI',
        description: 'Bulls taking control',
        category: 'crossover',
        icon: '↗️',
        createCondition: () => ({
          source: {
            type: 'indicator',
            indicator: { type: 'adx', params: { period: 14 }, field: 'plusDI' },
            indicatorField: 'plusDI',
          },
          operator: 'crosses_above',
          target: { 
            type: 'indicator', 
            indicator: { type: 'adx', params: { period: 14 }, field: 'minusDI' },
          },
        }),
      },
    ],
  },
  
  // ============= EMA =============
  {
    indicatorType: 'ema',
    label: 'EMA',
    icon: '〰️',
    description: 'Exponential Moving Average',
    defaultParams: { period: 20 },
    presets: [
      {
        id: 'ema-price-above',
        label: 'Price Above EMA',
        description: 'Price is above the EMA line',
        category: 'comparison',
        icon: '⬆️',
        createCondition: () => ({
          source: { type: 'price_close' },
          operator: 'greater_than',
          target: { 
            type: 'indicator', 
            indicator: { type: 'ema', params: { period: 20 }, field: 'value' },
          },
        }),
      },
      {
        id: 'ema-price-below',
        label: 'Price Below EMA',
        description: 'Price is below the EMA line',
        category: 'comparison',
        icon: '⬇️',
        createCondition: () => ({
          source: { type: 'price_close' },
          operator: 'less_than',
          target: { 
            type: 'indicator', 
            indicator: { type: 'ema', params: { period: 20 }, field: 'value' },
          },
        }),
      },
      {
        id: 'ema-price-crosses-above',
        label: 'Price Crosses Above EMA',
        description: 'Price just broke above EMA',
        category: 'crossover',
        icon: '↗️',
        createCondition: () => ({
          source: { type: 'price_close' },
          operator: 'crosses_above',
          target: { 
            type: 'indicator', 
            indicator: { type: 'ema', params: { period: 20 }, field: 'value' },
          },
        }),
      },
      {
        id: 'ema-rising',
        label: 'EMA Rising',
        description: 'EMA is increasing (bullish slope)',
        category: 'slope',
        icon: '📈',
        createCondition: () => ({
          source: {
            type: 'indicator',
            indicator: { type: 'ema', params: { period: 20 }, field: 'value' },
            indicatorField: 'value',
          },
          operator: 'is_rising',
          target: { type: 'none' },
          lookbackPeriod: 3,
        }),
      },
      {
        id: 'ema-falling',
        label: 'EMA Falling',
        description: 'EMA is decreasing (bearish slope)',
        category: 'slope',
        icon: '📉',
        createCondition: () => ({
          source: {
            type: 'indicator',
            indicator: { type: 'ema', params: { period: 20 }, field: 'value' },
            indicatorField: 'value',
          },
          operator: 'is_falling',
          target: { type: 'none' },
          lookbackPeriod: 3,
        }),
      },
      {
        id: 'ema-above-ema',
        label: 'EMA Fast > EMA Slow',
        description: 'Short EMA above long EMA (bullish alignment)',
        category: 'comparison',
        icon: '📊',
        createCondition: () => ({
          source: {
            type: 'indicator',
            indicator: { type: 'ema', params: { period: 20 }, field: 'value' },
            indicatorField: 'value',
          },
          operator: 'greater_than',
          target: { 
            type: 'indicator', 
            indicator: { type: 'ema', params: { period: 50 }, field: 'value' },
          },
        }),
      },
      {
        id: 'ema-below-ema',
        label: 'EMA Fast < EMA Slow',
        description: 'Short EMA below long EMA (bearish alignment)',
        category: 'comparison',
        icon: '📉',
        createCondition: () => ({
          source: {
            type: 'indicator',
            indicator: { type: 'ema', params: { period: 20 }, field: 'value' },
            indicatorField: 'value',
          },
          operator: 'less_than',
          target: { 
            type: 'indicator', 
            indicator: { type: 'ema', params: { period: 50 }, field: 'value' },
          },
        }),
      },
      {
        id: 'ema-crosses-above-ema',
        label: 'EMA Golden Cross',
        description: 'Fast EMA crosses above slow EMA',
        category: 'crossover',
        icon: '✨',
        createCondition: () => ({
          source: {
            type: 'indicator',
            indicator: { type: 'ema', params: { period: 20 }, field: 'value' },
            indicatorField: 'value',
          },
          operator: 'crosses_above',
          target: { 
            type: 'indicator', 
            indicator: { type: 'ema', params: { period: 50 }, field: 'value' },
          },
        }),
      },
      {
        id: 'ema-crosses-below-ema',
        label: 'EMA Death Cross',
        description: 'Fast EMA crosses below slow EMA',
        category: 'crossover',
        icon: '💀',
        createCondition: () => ({
          source: {
            type: 'indicator',
            indicator: { type: 'ema', params: { period: 20 }, field: 'value' },
            indicatorField: 'value',
          },
          operator: 'crosses_below',
          target: { 
            type: 'indicator', 
            indicator: { type: 'ema', params: { period: 50 }, field: 'value' },
          },
        }),
      },
    ],
  },
  
  // ============= SMA =============
  {
    indicatorType: 'sma',
    label: 'SMA',
    icon: '📊',
    description: 'Simple Moving Average',
    defaultParams: { period: 20 },
    presets: [
      {
        id: 'sma-price-above',
        label: 'Price Above SMA',
        description: 'Price is above the SMA line',
        category: 'comparison',
        icon: '⬆️',
        createCondition: () => ({
          source: { type: 'price_close' },
          operator: 'greater_than',
          target: { 
            type: 'indicator', 
            indicator: { type: 'sma', params: { period: 20 }, field: 'value' },
          },
        }),
      },
      {
        id: 'sma-rising',
        label: 'SMA Rising',
        description: 'SMA is increasing (bullish slope)',
        category: 'slope',
        icon: '📈',
        createCondition: () => ({
          source: {
            type: 'indicator',
            indicator: { type: 'sma', params: { period: 20 }, field: 'value' },
            indicatorField: 'value',
          },
          operator: 'is_rising',
          target: { type: 'none' },
          lookbackPeriod: 3,
        }),
      },
      {
        id: 'sma-falling',
        label: 'SMA Falling',
        description: 'SMA is decreasing (bearish slope)',
        category: 'slope',
        icon: '📉',
        createCondition: () => ({
          source: {
            type: 'indicator',
            indicator: { type: 'sma', params: { period: 20 }, field: 'value' },
            indicatorField: 'value',
          },
          operator: 'is_falling',
          target: { type: 'none' },
          lookbackPeriod: 3,
        }),
      },
      {
        id: 'sma-above-sma',
        label: 'SMA Fast > SMA Slow',
        description: 'Short SMA above long SMA (bullish alignment)',
        category: 'comparison',
        icon: '📊',
        createCondition: () => ({
          source: {
            type: 'indicator',
            indicator: { type: 'sma', params: { period: 20 }, field: 'value' },
            indicatorField: 'value',
          },
          operator: 'greater_than',
          target: { 
            type: 'indicator', 
            indicator: { type: 'sma', params: { period: 50 }, field: 'value' },
          },
        }),
      },
      {
        id: 'sma-below-sma',
        label: 'SMA Fast < SMA Slow',
        description: 'Short SMA below long SMA (bearish alignment)',
        category: 'comparison',
        icon: '📉',
        createCondition: () => ({
          source: {
            type: 'indicator',
            indicator: { type: 'sma', params: { period: 20 }, field: 'value' },
            indicatorField: 'value',
          },
          operator: 'less_than',
          target: { 
            type: 'indicator', 
            indicator: { type: 'sma', params: { period: 50 }, field: 'value' },
          },
        }),
      },
      {
        id: 'sma-golden-cross',
        label: 'SMA Golden Cross',
        description: 'Fast SMA crosses above slow SMA (50/200)',
        category: 'crossover',
        icon: '✨',
        createCondition: () => ({
          source: {
            type: 'indicator',
            indicator: { type: 'sma', params: { period: 50 }, field: 'value' },
            indicatorField: 'value',
          },
          operator: 'crosses_above',
          target: { 
            type: 'indicator', 
            indicator: { type: 'sma', params: { period: 200 }, field: 'value' },
          },
        }),
      },
      {
        id: 'sma-death-cross',
        label: 'SMA Death Cross',
        description: 'Fast SMA crosses below slow SMA (50/200)',
        category: 'crossover',
        icon: '💀',
        createCondition: () => ({
          source: {
            type: 'indicator',
            indicator: { type: 'sma', params: { period: 50 }, field: 'value' },
            indicatorField: 'value',
          },
          operator: 'crosses_below',
          target: { 
            type: 'indicator', 
            indicator: { type: 'sma', params: { period: 200 }, field: 'value' },
          },
        }),
      },
    ],
  },
  
  // ============= MACD =============
  {
    indicatorType: 'macd',
    label: 'MACD',
    icon: '📶',
    description: 'Moving Average Convergence Divergence',
    defaultParams: { fast: 12, slow: 26, signal: 9 },
    presets: [
      {
        id: 'macd-bullish-cross',
        label: 'Bullish Crossover',
        description: 'MACD crosses above signal line',
        category: 'crossover',
        icon: '↗️',
        createCondition: () => ({
          source: {
            type: 'indicator',
            indicator: { type: 'macd', params: { fast: 12, slow: 26, signal: 9 }, field: 'value' },
            indicatorField: 'value',
          },
          operator: 'crosses_above',
          target: { 
            type: 'indicator', 
            indicator: { type: 'macd', params: { fast: 12, slow: 26, signal: 9 }, field: 'signal' },
          },
        }),
      },
      {
        id: 'macd-bearish-cross',
        label: 'Bearish Crossover',
        description: 'MACD crosses below signal line',
        category: 'crossover',
        icon: '↘️',
        createCondition: () => ({
          source: {
            type: 'indicator',
            indicator: { type: 'macd', params: { fast: 12, slow: 26, signal: 9 }, field: 'value' },
            indicatorField: 'value',
          },
          operator: 'crosses_below',
          target: { 
            type: 'indicator', 
            indicator: { type: 'macd', params: { fast: 12, slow: 26, signal: 9 }, field: 'signal' },
          },
        }),
      },
      {
        id: 'macd-above-signal',
        label: 'MACD Above Signal',
        description: 'MACD line is above signal line',
        category: 'comparison',
        icon: '🔼',
        createCondition: () => ({
          source: {
            type: 'indicator',
            indicator: { type: 'macd', params: { fast: 12, slow: 26, signal: 9 }, field: 'value' },
            indicatorField: 'value',
          },
          operator: 'greater_than',
          target: { 
            type: 'indicator', 
            indicator: { type: 'macd', params: { fast: 12, slow: 26, signal: 9 }, field: 'signal' },
          },
        }),
      },
      {
        id: 'macd-histogram-positive',
        label: 'Histogram Positive',
        description: 'MACD histogram is above zero',
        category: 'comparison',
        icon: '📊',
        createCondition: () => ({
          source: {
            type: 'indicator',
            indicator: { type: 'macd', params: { fast: 12, slow: 26, signal: 9 }, field: 'histogram' },
            indicatorField: 'histogram',
          },
          operator: 'greater_than',
          target: { type: 'value', value: 0 },
        }),
      },
    ],
  },
  
  // ============= BOLLINGER =============
  {
    indicatorType: 'bollinger',
    label: 'Bollinger Bands',
    icon: '📏',
    description: 'Volatility bands around SMA',
    defaultParams: { period: 20, stdDev: 2 },
    presets: [
      {
        id: 'bb-price-above-upper',
        label: 'Price Above Upper Band',
        description: 'Price is above the upper band (overbought)',
        category: 'comparison',
        icon: '🔺',
        createCondition: () => ({
          source: { type: 'price_close' },
          operator: 'greater_than',
          target: { 
            type: 'indicator', 
            indicator: { type: 'bollinger', params: { period: 20, stdDev: 2 }, field: 'upper' },
          },
        }),
      },
      {
        id: 'bb-price-below-lower',
        label: 'Price Below Lower Band',
        description: 'Price is below the lower band (oversold)',
        category: 'comparison',
        icon: '🔻',
        createCondition: () => ({
          source: { type: 'price_close' },
          operator: 'less_than',
          target: { 
            type: 'indicator', 
            indicator: { type: 'bollinger', params: { period: 20, stdDev: 2 }, field: 'lower' },
          },
        }),
      },
      {
        id: 'bb-price-crosses-above-lower',
        label: 'Price Bounces Off Lower Band',
        description: 'Price crosses above lower band (potential reversal)',
        category: 'crossover',
        icon: '↗️',
        createCondition: () => ({
          source: { type: 'price_close' },
          operator: 'crosses_above',
          target: { 
            type: 'indicator', 
            indicator: { type: 'bollinger', params: { period: 20, stdDev: 2 }, field: 'lower' },
          },
        }),
      },
    ],
  },
  
  // ============= RSI =============
  {
    indicatorType: 'rsi',
    label: 'RSI',
    icon: '⚡',
    description: 'Relative Strength Index',
    defaultParams: { period: 14 },
    presets: [
      {
        id: 'rsi-oversold',
        label: 'Oversold (RSI < 30)',
        description: 'Market may be oversold',
        category: 'comparison',
        icon: '📉',
        createCondition: () => ({
          source: {
            type: 'indicator',
            indicator: { type: 'rsi', params: { period: 14 }, field: 'value' },
            indicatorField: 'value',
          },
          operator: 'less_than',
          target: { type: 'value', value: 30 },
        }),
      },
      {
        id: 'rsi-overbought',
        label: 'Overbought (RSI > 70)',
        description: 'Market may be overbought',
        category: 'comparison',
        icon: '📈',
        createCondition: () => ({
          source: {
            type: 'indicator',
            indicator: { type: 'rsi', params: { period: 14 }, field: 'value' },
            indicatorField: 'value',
          },
          operator: 'greater_than',
          target: { type: 'value', value: 70 },
        }),
      },
      {
        id: 'rsi-bullish-zone',
        label: 'Bullish Zone (RSI > 50)',
        description: 'RSI above 50 indicates bullish momentum',
        category: 'comparison',
        icon: '🐂',
        createCondition: () => ({
          source: {
            type: 'indicator',
            indicator: { type: 'rsi', params: { period: 14 }, field: 'value' },
            indicatorField: 'value',
          },
          operator: 'greater_than',
          target: { type: 'value', value: 50 },
        }),
      },
      {
        id: 'rsi-crosses-above-30',
        label: 'Exits Oversold',
        description: 'RSI crosses above 30 (bullish signal)',
        category: 'crossover',
        icon: '↗️',
        createCondition: () => ({
          source: {
            type: 'indicator',
            indicator: { type: 'rsi', params: { period: 14 }, field: 'value' },
            indicatorField: 'value',
          },
          operator: 'crosses_above',
          target: { type: 'value', value: 30 },
        }),
      },
    ],
  },
  
  // ============= VOLUME SMA =============
  {
    indicatorType: 'volumeSma',
    label: 'Volume',
    icon: '📊',
    description: 'Volume compared to average',
    defaultParams: { period: 20 },
    presets: [
      {
        id: 'volume-above-average',
        label: 'Above Average Volume',
        description: 'Current volume higher than 20-period average',
        category: 'comparison',
        icon: '📈',
        createCondition: () => ({
          source: {
            type: 'indicator',
            indicator: { type: 'volumeSma', params: { period: 20 }, field: 'volumeRatio' },
            indicatorField: 'volumeRatio',
          },
          operator: 'greater_than',
          target: { type: 'value', value: 1 },
        }),
      },
      {
        id: 'volume-high',
        label: 'High Volume (> 1.5x Average)',
        description: 'Volume is 50% higher than average',
        category: 'comparison',
        icon: '🔥',
        createCondition: () => ({
          source: {
            type: 'indicator',
            indicator: { type: 'volumeSma', params: { period: 20 }, field: 'volumeRatio' },
            indicatorField: 'volumeRatio',
          },
          operator: 'greater_than',
          target: { type: 'value', value: 1.5 },
        }),
      },
      {
        id: 'volume-low',
        label: 'Low Volume',
        description: 'Current volume below average',
        category: 'comparison',
        icon: '📉',
        createCondition: () => ({
          source: {
            type: 'indicator',
            indicator: { type: 'volumeSma', params: { period: 20 }, field: 'volumeRatio' },
            indicatorField: 'volumeRatio',
          },
          operator: 'less_than',
          target: { type: 'value', value: 1 },
        }),
      },
    ],
  },
];

// ============= Helper Functions =============

export const createConditionFromPreset = (preset: ConditionPreset): StrategyCondition => {
  const baseCondition = preset.createCondition();
  return {
    id: uuidv4(),
    ...baseCondition,
    enabled: true,
  } as StrategyCondition;
};

export const getPresetsByIndicator = (indicatorType: IndicatorType): ConditionPreset[] => {
  const group = INDICATOR_PRESETS.find(g => g.indicatorType === indicatorType);
  return group?.presets ?? [];
};

export const getAllPresets = (): ConditionPreset[] => {
  return INDICATOR_PRESETS.flatMap(g => g.presets);
};

// Get the label for displaying a condition in a human-readable format
export const formatConditionLabel = (condition: StrategyCondition): string => {
  const { source, operator, target } = condition;
  
  // Find matching preset
  for (const group of INDICATOR_PRESETS) {
    for (const preset of group.presets) {
      const presetCondition = preset.createCondition();
      if (
        presetCondition.operator === operator &&
        presetCondition.source.type === source.type &&
        presetCondition.source.indicator?.type === source.indicator?.type &&
        presetCondition.source.indicatorField === source.indicatorField
      ) {
        return preset.label;
      }
    }
  }
  
  // Fallback to generated label
  const operatorLabel = OPERATOR_LABELS[operator]?.label ?? operator;
  
  let sourceLabel = '';
  if (source.type === 'indicator' && source.indicator) {
    sourceLabel = `${source.indicator.type.toUpperCase()}(${Object.values(source.indicator.params).join(',')})`;
  } else {
    sourceLabel = source.type.replace('price_', '').toUpperCase();
  }
  
  if (isStateOperator(operator)) {
    return `${sourceLabel} ${operatorLabel}`;
  }
  
  let targetLabel = '';
  if (target.type === 'value') {
    targetLabel = String(target.value ?? 0);
  } else if (target.type === 'indicator' && target.indicator) {
    targetLabel = `${target.indicator.type.toUpperCase()}(${Object.values(target.indicator.params).join(',')})`;
  } else if (target.type === 'price') {
    targetLabel = `Price ${target.priceField?.toUpperCase() ?? 'CLOSE'}`;
  }
  
  return `${sourceLabel} ${operatorLabel} ${targetLabel}`;
};
