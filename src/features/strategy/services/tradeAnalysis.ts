import { OHLCPoint } from '@/features/crypto/types/crypto';
import { Trade } from '@/features/strategy/types/strategyTypes';
import { calculateIndicator, IndicatorConfig, IndicatorValue } from '@/features/crypto/services/indicators';
import { v4 as uuidv4 } from 'uuid';

// ============= Analysis Types =============

export interface IndicatorSnapshot {
  name: string;
  value: number | null;
  interpretation: string;  // "bullish" | "bearish" | "neutral" | "overbought" | "oversold" etc.
}

export interface TradeAnalysis {
  tradeId: string;
  entryTimestamp: number;
  exitTimestamp: number | null;
  pnlPercent: number | null;
  indicatorSnapshots: IndicatorSnapshot[];
  category: string;  // Assigned category based on conditions
}

// Condition representation for adding to strategy
export interface AnalysisCondition {
  source: string;  // e.g., 'RSI', 'MACD_histogram', 'price'
  operator: string;  // e.g., 'greaterThan', 'lessThan', 'crossesAbove'
  target: string;  // e.g., 'value', 'SMA', 'EMA'
  targetValue?: number;  // e.g., 70, 30
  description: string;  // Human readable: "RSI > 70"
}

export interface AnalysisCategory {
  id: string;
  name: string;
  description: string;
  icon: string;
  trades: TradeAnalysis[];  // losing trades
  winningTrades: TradeAnalysis[];  // winning trades with same condition
  commonPatterns: string[];  // What patterns are common in this category
  conditions: AnalysisCondition[];  // Actual conditions used for filtering
  avgLoss: number;
  count: number;  // losing trades count
  winCount: number;  // winning trades count with this condition
  lossRate: number;  // percentage of losses with this condition
}

export interface TradeAnalysisResult {
  losingTrades: TradeAnalysis[];
  winningTrades: TradeAnalysis[];
  categories: AnalysisCategory[];
  insights: string[];  // Key insights from the analysis
}

// ============= Indicator Generation =============

const generateAllIndicators = (ohlcData: OHLCPoint[]): Map<string, IndicatorValue[]> => {
  const indicators = new Map<string, IndicatorValue[]>();
  
  // EMAs
  [8, 13, 21, 50, 100, 200].forEach(period => {
    const config: IndicatorConfig = {
      id: `ema-${period}`,
      type: 'ema',
      params: { period },
      color: '#fff',
      visible: true,
    };
    const result = calculateIndicator(ohlcData, config);
    indicators.set(`EMA ${period}`, result.values);
  });
  
  // SMAs
  [20, 50, 100, 200].forEach(period => {
    const config: IndicatorConfig = {
      id: `sma-${period}`,
      type: 'sma',
      params: { period },
      color: '#fff',
      visible: true,
    };
    const result = calculateIndicator(ohlcData, config);
    indicators.set(`SMA ${period}`, result.values);
  });
  
  // RSI
  [7, 14, 21].forEach(period => {
    const config: IndicatorConfig = {
      id: `rsi-${period}`,
      type: 'rsi',
      params: { period },
      color: '#fff',
      visible: true,
    };
    const result = calculateIndicator(ohlcData, config);
    indicators.set(`RSI ${period}`, result.values);
  });
  
  // MACD
  const macdConfig: IndicatorConfig = {
    id: 'macd',
    type: 'macd',
    params: { fast: 12, slow: 26, signal: 9 },
    color: '#fff',
    visible: true,
  };
  const macdResult = calculateIndicator(ohlcData, macdConfig);
  indicators.set('MACD', macdResult.values);
  
  // ADX
  const adxConfig: IndicatorConfig = {
    id: 'adx',
    type: 'adx',
    params: { period: 14 },
    color: '#fff',
    visible: true,
  };
  const adxResult = calculateIndicator(ohlcData, adxConfig);
  indicators.set('ADX', adxResult.values);
  
  // Supertrend
  [{ period: 10, multiplier: 3 }, { period: 10, multiplier: 2 }, { period: 7, multiplier: 3 }].forEach(params => {
    const config: IndicatorConfig = {
      id: `supertrend-${params.period}-${params.multiplier}`,
      type: 'supertrend',
      params,
      color: '#fff',
      visible: true,
    };
    const result = calculateIndicator(ohlcData, config);
    indicators.set(`Supertrend ${params.period}/${params.multiplier}`, result.values);
  });
  
  // Bollinger
  const bbConfig: IndicatorConfig = {
    id: 'bollinger',
    type: 'bollinger',
    params: { period: 20, stdDev: 2 },
    color: '#fff',
    visible: true,
  };
  const bbResult = calculateIndicator(ohlcData, bbConfig);
  indicators.set('Bollinger', bbResult.values);
  
  // Volume SMA
  const volConfig: IndicatorConfig = {
    id: 'volumeSma',
    type: 'volumeSma',
    params: { period: 20 },
    color: '#fff',
    visible: true,
  };
  const volResult = calculateIndicator(ohlcData, volConfig);
  indicators.set('Volume Ratio', volResult.values);
  
  return indicators;
};

// ============= Interpretation Functions =============

const interpretRSI = (value: number | null): string => {
  if (value === null) return 'unknown';
  if (value > 70) return 'overbought';
  if (value > 60) return 'bullish_strong';
  if (value > 50) return 'bullish';
  if (value > 40) return 'bearish';
  if (value > 30) return 'bearish_strong';
  return 'oversold';
};

const interpretADX = (value: number | null, plusDI: number | null, minusDI: number | null): string => {
  if (value === null) return 'unknown';
  const trend = value > 25 ? 'trending' : 'ranging';
  const direction = (plusDI ?? 0) > (minusDI ?? 0) ? 'bullish' : 'bearish';
  return `${trend}_${direction}`;
};

const interpretSupertrend = (direction: number | null): string => {
  if (direction === null) return 'unknown';
  return direction === 1 ? 'bullish' : 'bearish';
};

const interpretMACD = (value: number | null, signal: number | null, histogram: number | null): string => {
  if (value === null || signal === null) return 'unknown';
  const crossover = value > signal ? 'bullish' : 'bearish';
  const momentum = (histogram ?? 0) > 0 ? 'positive_momentum' : 'negative_momentum';
  return `${crossover}_${momentum}`;
};

const interpretPriceVsMA = (price: number, maValue: number | null): string => {
  if (maValue === null) return 'unknown';
  const diff = ((price - maValue) / maValue) * 100;
  if (diff > 5) return 'far_above';
  if (diff > 1) return 'above';
  if (diff > -1) return 'at';
  if (diff > -5) return 'below';
  return 'far_below';
};

const interpretVolume = (ratio: number | null): string => {
  if (ratio === null) return 'unknown';
  if (ratio > 2) return 'very_high';
  if (ratio > 1.5) return 'high';
  if (ratio > 1) return 'above_average';
  if (ratio > 0.5) return 'below_average';
  return 'very_low';
};

const interpretBollinger = (price: number, upper: number | null, lower: number | null, middle: number | null): string => {
  if (upper === null || lower === null || middle === null) return 'unknown';
  if (price > upper) return 'above_upper';
  if (price > middle) return 'upper_half';
  if (price > lower) return 'lower_half';
  return 'below_lower';
};

// ============= Snapshot Generation =============

const generateTradeSnapshot = (
  trade: Trade,
  ohlcData: OHLCPoint[],
  indicators: Map<string, IndicatorValue[]>
): IndicatorSnapshot[] => {
  const snapshots: IndicatorSnapshot[] = [];
  const entryIndex = trade.entryIndex;
  const entryPrice = trade.entryPrice;
  
  // EMAs
  [8, 13, 21, 50, 100, 200].forEach(period => {
    const values = indicators.get(`EMA ${period}`);
    if (values && values[entryIndex]) {
      const val = values[entryIndex].value;
      snapshots.push({
        name: `EMA ${period}`,
        value: val,
        interpretation: interpretPriceVsMA(entryPrice, val),
      });
    }
  });
  
  // SMAs
  [20, 50, 100, 200].forEach(period => {
    const values = indicators.get(`SMA ${period}`);
    if (values && values[entryIndex]) {
      const val = values[entryIndex].value;
      snapshots.push({
        name: `SMA ${period}`,
        value: val,
        interpretation: interpretPriceVsMA(entryPrice, val),
      });
    }
  });
  
  // RSIs
  [7, 14, 21].forEach(period => {
    const values = indicators.get(`RSI ${period}`);
    if (values && values[entryIndex]) {
      snapshots.push({
        name: `RSI ${period}`,
        value: values[entryIndex].value,
        interpretation: interpretRSI(values[entryIndex].value),
      });
    }
  });
  
  // MACD
  const macdValues = indicators.get('MACD');
  if (macdValues && macdValues[entryIndex]) {
    const mv = macdValues[entryIndex];
    snapshots.push({
      name: 'MACD',
      value: mv.value,
      interpretation: interpretMACD(mv.value, mv.signal ?? null, mv.histogram ?? null),
    });
  }
  
  // ADX
  const adxValues = indicators.get('ADX');
  if (adxValues && adxValues[entryIndex]) {
    const av = adxValues[entryIndex];
    snapshots.push({
      name: 'ADX',
      value: av.value,
      interpretation: interpretADX(av.value, av.plusDI ?? null, av.minusDI ?? null),
    });
  }
  
  // Supertrends
  ['Supertrend 10/3', 'Supertrend 10/2', 'Supertrend 7/3'].forEach(name => {
    const values = indicators.get(name);
    if (values && values[entryIndex]) {
      snapshots.push({
        name,
        value: values[entryIndex].directionValue ?? null,
        interpretation: interpretSupertrend(values[entryIndex].directionValue ?? null),
      });
    }
  });
  
  // Bollinger
  const bbValues = indicators.get('Bollinger');
  if (bbValues && bbValues[entryIndex]) {
    const bv = bbValues[entryIndex];
    snapshots.push({
      name: 'Bollinger Position',
      value: null,
      interpretation: interpretBollinger(entryPrice, bv.upper ?? null, bv.lower ?? null, bv.value),
    });
  }
  
  // Volume
  const volValues = indicators.get('Volume Ratio');
  if (volValues && volValues[entryIndex]) {
    snapshots.push({
      name: 'Volume',
      value: volValues[entryIndex].volumeRatio ?? null,
      interpretation: interpretVolume(volValues[entryIndex].volumeRatio ?? null),
    });
  }
  
  return snapshots;
};

// ============= Categorization =============

// Filter function type for reuse
type CategoryFilter = (t: TradeAnalysis) => boolean;

// Helper to get snapshot interpretation
const getSnap = (t: TradeAnalysis, name: string): string | null => {
  const snap = t.indicatorSnapshots.find(s => s.name === name);
  return snap?.interpretation ?? null;
};

const hasInterpretation = (t: TradeAnalysis, name: string, ...interpretations: string[]): boolean => {
  const interp = getSnap(t, name);
  return interp ? interpretations.some(i => interp.includes(i)) : false;
};

const createCategory = (
  name: string,
  description: string,
  icon: string,
  commonPatterns: string[],
  conditions: AnalysisCondition[],
  losingTrades: TradeAnalysis[],
  winningTrades: TradeAnalysis[],
  filter: CategoryFilter
): AnalysisCategory | null => {
  const matchingLosses = losingTrades.filter(filter);
  const matchingWins = winningTrades.filter(filter);
  
  if (matchingLosses.length === 0) return null;
  
  const total = matchingLosses.length + matchingWins.length;
  
  return {
    id: uuidv4(),
    name,
    description,
    icon,
    trades: matchingLosses,
    winningTrades: matchingWins,
    commonPatterns,
    conditions,
    avgLoss: matchingLosses.reduce((sum, t) => sum + (t.pnlPercent ?? 0), 0) / matchingLosses.length,
    count: matchingLosses.length,
    winCount: matchingWins.length,
    lossRate: total > 0 ? (matchingLosses.length / total) * 100 : 0,
  };
};

const addCategory = (
  categories: AnalysisCategory[],
  name: string,
  description: string,
  icon: string,
  patterns: string[],
  losingTrades: TradeAnalysis[],
  winningTrades: TradeAnalysis[],
  filter: CategoryFilter
) => {
  // Auto-generate conditions from patterns
  const conditions = patternsToConditions(patterns);
  const cat = createCategory(name, description, icon, patterns, conditions, losingTrades, winningTrades, filter);
  if (cat) categories.push(cat);
};

// Convert human-readable patterns to structured conditions
const patternsToConditions = (patterns: string[]): AnalysisCondition[] => {
  return patterns.map(pattern => {
    // Parse common pattern formats
    const p = pattern.toLowerCase();
    
    // RSI conditions
    if (p.includes('rsi > 70') || p === 'overbought' || p.includes('rsi7 > 80')) {
      return { source: 'RSI', operator: 'greaterThan', target: 'value', targetValue: 70, description: 'RSI > 70' };
    }
    if (p.includes('rsi 60-70') || p.includes('rsi > 60') || p.includes('rsi high')) {
      return { source: 'RSI', operator: 'greaterThan', target: 'value', targetValue: 60, description: 'RSI > 60' };
    }
    if (p.includes('rsi < 30') || p === 'oversold' || p.includes('rsi7 < 20')) {
      return { source: 'RSI', operator: 'lessThan', target: 'value', targetValue: 30, description: 'RSI < 30' };
    }
    if (p.includes('rsi < 50') || p.includes('rsi bearish')) {
      return { source: 'RSI', operator: 'lessThan', target: 'value', targetValue: 50, description: 'RSI < 50' };
    }
    if (p.includes('rsi > 50') || p.includes('rsi bullish')) {
      return { source: 'RSI', operator: 'greaterThan', target: 'value', targetValue: 50, description: 'RSI > 50' };
    }
    if (p.includes('rsi 45-55') || p.includes('neutral zone')) {
      return { source: 'RSI', operator: 'greaterThan', target: 'value', targetValue: 45, description: 'RSI 45-55 (neutral)' };
    }
    if (p.includes('rsi21 < 45') || p.includes('lt bearish momentum')) {
      return { source: 'RSI', operator: 'lessThan', target: 'value', targetValue: 45, description: 'RSI 21 < 45' };
    }
    
    // Price vs EMA
    if (p.includes('price < ema200') || p.includes('below ema200') || p.includes('bear market')) {
      return { source: 'price', operator: 'lessThan', target: 'EMA', targetValue: 200, description: 'Price < EMA 200' };
    }
    if (p.includes('price < ema50') || p.includes('below ema50')) {
      return { source: 'price', operator: 'lessThan', target: 'EMA', targetValue: 50, description: 'Price < EMA 50' };
    }
    if (p.includes('price < ema100') || p.includes('below ema100')) {
      return { source: 'price', operator: 'lessThan', target: 'EMA', targetValue: 100, description: 'Price < EMA 100' };
    }
    if (p.includes('price < ema21') || p.includes('below ema21')) {
      return { source: 'price', operator: 'lessThan', target: 'EMA', targetValue: 21, description: 'Price < EMA 21' };
    }
    if (p.includes('price < ema8') || p.includes('immediate weakness')) {
      return { source: 'price', operator: 'lessThan', target: 'EMA', targetValue: 8, description: 'Price < EMA 8' };
    }
    if (p.includes('below sma200') || p.includes('price < sma200')) {
      return { source: 'price', operator: 'lessThan', target: 'SMA', targetValue: 200, description: 'Price < SMA 200' };
    }
    if (p.includes('below sma50') || p.includes('price < sma50')) {
      return { source: 'price', operator: 'lessThan', target: 'SMA', targetValue: 50, description: 'Price < SMA 50' };
    }
    if (p.includes('>5% above ema21') || p.includes('overextended')) {
      return { source: 'price', operator: 'greaterThan', target: 'EMA', targetValue: 21, description: 'Price far above EMA 21' };
    }
    if (p.includes('>5% above ema50')) {
      return { source: 'price', operator: 'greaterThan', target: 'EMA', targetValue: 50, description: 'Price far above EMA 50' };
    }
    if (p.includes('>5% above ema8')) {
      return { source: 'price', operator: 'greaterThan', target: 'EMA', targetValue: 8, description: 'Price far above EMA 8' };
    }
    if (p.includes('at ema200 resistance') || p.includes('at ema50 resistance')) {
      return { source: 'price', operator: 'crossesAbove', target: 'EMA', targetValue: 200, description: 'Price at EMA resistance' };
    }
    
    // EMA crossovers
    if (p.includes('ema8 < ema21') || p.includes('st bearish')) {
      return { source: 'EMA', operator: 'lessThan', target: 'EMA', targetValue: 21, description: 'EMA 8 < EMA 21' };
    }
    if (p.includes('ema13 < ema50') || p.includes('mt bearish')) {
      return { source: 'EMA', operator: 'lessThan', target: 'EMA', targetValue: 50, description: 'EMA 13 < EMA 50' };
    }
    if (p.includes('ema21 < ema50')) {
      return { source: 'EMA', operator: 'lessThan', target: 'EMA', targetValue: 50, description: 'EMA 21 < EMA 50' };
    }
    if (p.includes('ema50 < ema200') || p.includes('death cross')) {
      return { source: 'EMA', operator: 'lessThan', target: 'EMA', targetValue: 200, description: 'EMA 50 < EMA 200 (Death Cross)' };
    }
    if (p.includes('sma50 < sma200') || p.includes('sma death cross')) {
      return { source: 'SMA', operator: 'lessThan', target: 'SMA', targetValue: 200, description: 'SMA 50 < SMA 200' };
    }
    if (p.includes('bearish ema stack') || p.includes('strong downtrend')) {
      return { source: 'EMA', operator: 'lessThan', target: 'EMA', targetValue: 200, description: 'Bearish EMA stack' };
    }
    
    // MACD
    if (p.includes('macd < signal') || p.includes('macd bearish')) {
      return { source: 'MACD_line', operator: 'lessThan', target: 'MACD_signal', description: 'MACD < Signal' };
    }
    if (p.includes('negative histogram') || p.includes('macd < 0')) {
      return { source: 'MACD_histogram', operator: 'lessThan', target: 'value', targetValue: 0, description: 'MACD Histogram < 0' };
    }
    if (p.includes('histogram declining') || p.includes('momentum fading')) {
      return { source: 'MACD_histogram', operator: 'lessThan', target: 'value', targetValue: 0, description: 'MACD momentum fading' };
    }
    if (p.includes('weakening momentum')) {
      return { source: 'MACD_histogram', operator: 'lessThan', target: 'value', targetValue: 0, description: 'Weakening momentum' };
    }
    
    // ADX
    if (p.includes('adx < 25') || p.includes('no trend') || p === 'ranging' || p.includes('choppy')) {
      return { source: 'ADX', operator: 'lessThan', target: 'value', targetValue: 25, description: 'ADX < 25 (Ranging)' };
    }
    if (p.includes('adx < 20') || p.includes('very choppy')) {
      return { source: 'ADX', operator: 'lessThan', target: 'value', targetValue: 20, description: 'ADX < 20 (Very Choppy)' };
    }
    if (p.includes('adx > 40') || p.includes('strong trend')) {
      return { source: 'ADX', operator: 'greaterThan', target: 'value', targetValue: 40, description: 'ADX > 40 (Strong Trend)' };
    }
    if (p.includes('adx > 30') || p.includes('moderate trend')) {
      return { source: 'ADX', operator: 'greaterThan', target: 'value', targetValue: 30, description: 'ADX > 30' };
    }
    if (p.includes('adx 25-40')) {
      return { source: 'ADX', operator: 'greaterThan', target: 'value', targetValue: 25, description: 'ADX 25-40' };
    }
    if (p.includes('adx bearish') || p.includes('-di > +di') || p.includes('trending bearish') || p.includes('trend against')) {
      return { source: 'ADX', operator: 'lessThan', target: 'value', targetValue: 25, description: 'ADX Bearish Trend' };
    }
    
    // Volume
    if (p.includes('volume < 50%') || p.includes('very low') || p.includes('no conviction')) {
      return { source: 'Volume', operator: 'lessThan', target: 'value', targetValue: 0.5, description: 'Volume < 50% avg' };
    }
    if (p.includes('volume < average') || p.includes('low volume') || p.includes('volume < avg')) {
      return { source: 'Volume', operator: 'lessThan', target: 'value', targetValue: 1, description: 'Volume < Average' };
    }
    if (p.includes('volume > 2x') || p.includes('climax')) {
      return { source: 'Volume', operator: 'greaterThan', target: 'value', targetValue: 2, description: 'Volume > 2x avg' };
    }
    if (p.includes('volume > 1.5x') || p.includes('high volume') || p.includes('volume > avg')) {
      return { source: 'Volume', operator: 'greaterThan', target: 'value', targetValue: 1.5, description: 'Volume > 1.5x avg' };
    }
    
    // Bollinger
    if (p.includes('above upper bb') || p.includes('upper bb') || p.includes('above bb upper') || p.includes('above bb')) {
      return { source: 'price', operator: 'greaterThan', target: 'BB_upper', description: 'Price > BB Upper' };
    }
    if (p.includes('below lower bb') || p.includes('lower bb') || p.includes('below bb lower')) {
      return { source: 'price', operator: 'lessThan', target: 'BB_lower', description: 'Price < BB Lower' };
    }
    if (p.includes('at bb middle') || p.includes('bb middle')) {
      return { source: 'price', operator: 'crossesAbove', target: 'BB_middle', description: 'Price at BB Middle' };
    }
    if (p.includes('bb squeeze') || p.includes('low volatility')) {
      return { source: 'info', operator: 'info', target: 'info', description: 'Bollinger squeeze (low volatility)' };
    }
    
    // Supertrend
    if (p.includes('st 10/3 bearish') || p.includes('st bearish') || p.includes('counter-trend')) {
      return { source: 'Supertrend', operator: 'equals', target: 'value', targetValue: -1, description: 'Supertrend Bearish' };
    }
    if (p.includes('st 10/2 bearish')) {
      return { source: 'Supertrend', operator: 'equals', target: 'value', targetValue: -1, description: 'Supertrend 10/2 Bearish' };
    }
    if (p.includes('st 7/3 bearish')) {
      return { source: 'Supertrend', operator: 'equals', target: 'value', targetValue: -1, description: 'Supertrend 7/3 Bearish' };
    }
    if (p.includes('st bullish')) {
      return { source: 'Supertrend', operator: 'equals', target: 'value', targetValue: 1, description: 'Supertrend Bullish' };
    }
    if (p.includes('mixed st') || p.includes('2/3 st bearish') || p.includes('unclear trend')) {
      return { source: 'info', operator: 'info', target: 'info', description: 'Mixed Supertrend signals' };
    }
    
    // Combination/Info patterns
    if (p.includes('all bearish') || p.includes('multiple bearish')) {
      return { source: 'info', operator: 'info', target: 'info', description: 'Multiple bearish signals' };
    }
    if (p.includes('divergence')) {
      return { source: 'info', operator: 'info', target: 'info', description: 'Divergence detected' };
    }
    if (p.includes('late entry') || p.includes('chasing')) {
      return { source: 'info', operator: 'info', target: 'info', description: 'Late/chasing entry' };
    }
    if (p.includes('resistance')) {
      return { source: 'info', operator: 'info', target: 'info', description: 'At resistance' };
    }
    if (p.includes('weak momentum') || p.includes('still bearish')) {
      return { source: 'MACD_histogram', operator: 'lessThan', target: 'value', targetValue: 0, description: 'Weak momentum' };
    }
    
    // Generic - return the pattern as-is
    return { source: 'info', operator: 'info', target: 'info', description: pattern };
  });
};

const categorizeByPatterns = (
  losingTrades: TradeAnalysis[],
  winningTrades: TradeAnalysis[]
): AnalysisCategory[] => {
  const categories: AnalysisCategory[] = [];
  
  // ==================== SUPERTREND CATEGORIES ====================
  
  addCategory(categories,
    'All Supertrends Bearish',
    'All 3 Supertrend indicators were bearish',
    '🔴',
    ['ST 10/3 bearish', 'ST 10/2 bearish', 'ST 7/3 bearish'],
    losingTrades, winningTrades,
    (t) => {
      const sts = t.indicatorSnapshots.filter(s => s.name.startsWith('Supertrend'));
      return sts.every(s => s.interpretation === 'bearish');
    }
  );
  
  addCategory(categories,
    'Supertrend 10/3 Bearish',
    'Main Supertrend (10/3) was bearish at entry',
    '📉',
    ['ST 10/3 bearish', 'Counter-trend'],
    losingTrades, winningTrades,
    (t) => hasInterpretation(t, 'Supertrend 10/3', 'bearish')
  );
  
  addCategory(categories,
    'Supertrend Mixed Signals',
    'Supertrends were giving conflicting signals',
    '⚠️',
    ['Mixed ST signals', 'Unclear trend'],
    losingTrades, winningTrades,
    (t) => {
      const sts = t.indicatorSnapshots.filter(s => s.name.startsWith('Supertrend'));
      const bullish = sts.filter(s => s.interpretation === 'bullish').length;
      const bearish = sts.filter(s => s.interpretation === 'bearish').length;
      return bullish > 0 && bearish > 0;
    }
  );
  
  // ==================== RSI CATEGORIES ====================
  
  addCategory(categories,
    'RSI Overbought (>70)',
    'RSI 14 was above 70 - extremely overbought',
    '🔥',
    ['RSI > 70', 'Overbought'],
    losingTrades, winningTrades,
    (t) => hasInterpretation(t, 'RSI 14', 'overbought')
  );
  
  addCategory(categories,
    'RSI High (60-70)',
    'RSI 14 was between 60-70',
    '📈',
    ['RSI 60-70', 'Strong bullish'],
    losingTrades, winningTrades,
    (t) => hasInterpretation(t, 'RSI 14', 'bullish_strong')
  );
  
  addCategory(categories,
    'RSI Oversold (<30)',
    'RSI 14 was below 30 - catching falling knife',
    '🔪',
    ['RSI < 30', 'Oversold'],
    losingTrades, winningTrades,
    (t) => hasInterpretation(t, 'RSI 14', 'oversold')
  );
  
  addCategory(categories,
    'RSI Bearish (<50)',
    'RSI 14 was below 50 indicating bearish momentum',
    '📉',
    ['RSI < 50', 'Bearish momentum'],
    losingTrades, winningTrades,
    (t) => {
      const interp = getSnap(t, 'RSI 14');
      return interp === 'bearish' || interp === 'bearish_strong';
    }
  );
  
  addCategory(categories,
    'All RSIs Overbought',
    'All RSI periods (7, 14, 21) showing overbought',
    '🚨',
    ['RSI 7 high', 'RSI 14 high', 'RSI 21 high'],
    losingTrades, winningTrades,
    (t) => {
      const rsis = t.indicatorSnapshots.filter(s => s.name.startsWith('RSI'));
      return rsis.every(r => r.interpretation === 'overbought' || r.interpretation === 'bullish_strong');
    }
  );
  
  // ==================== MACD CATEGORIES ====================
  
  addCategory(categories,
    'MACD Bearish Crossover',
    'MACD was below signal with negative histogram',
    '📊',
    ['MACD < Signal', 'Negative histogram'],
    losingTrades, winningTrades,
    (t) => hasInterpretation(t, 'MACD', 'bearish_negative')
  );
  
  addCategory(categories,
    'MACD Bearish Momentum',
    'MACD below signal line',
    '➖',
    ['MACD bearish'],
    losingTrades, winningTrades,
    (t) => hasInterpretation(t, 'MACD', 'bearish')
  );
  
  addCategory(categories,
    'MACD Losing Momentum',
    'MACD above signal but histogram decreasing',
    '📉',
    ['Weakening momentum'],
    losingTrades, winningTrades,
    (t) => hasInterpretation(t, 'MACD', 'bullish_negative')
  );
  
  // ==================== ADX CATEGORIES ====================
  
  addCategory(categories,
    'No Trend (ADX < 25)',
    'ADX below 25 indicating ranging/choppy market',
    '↔️',
    ['ADX < 25', 'No trend'],
    losingTrades, winningTrades,
    (t) => hasInterpretation(t, 'ADX', 'ranging')
  );
  
  addCategory(categories,
    'ADX Bearish Trend',
    'ADX showing trending market with -DI dominant',
    '⬇️',
    ['Trending bearish', '-DI > +DI'],
    losingTrades, winningTrades,
    (t) => hasInterpretation(t, 'ADX', 'trending_bearish')
  );
  
  addCategory(categories,
    'Weak Trend + Bearish',
    'Low ADX with bearish direction',
    '😵',
    ['ADX < 25', 'Bearish direction'],
    losingTrades, winningTrades,
    (t) => hasInterpretation(t, 'ADX', 'ranging_bearish')
  );
  
  // ==================== MOVING AVERAGES CATEGORIES ====================
  
  addCategory(categories,
    'Below EMA 200',
    'Price was below the 200 EMA - major downtrend',
    '🐻',
    ['Price < EMA200', 'Bear market'],
    losingTrades, winningTrades,
    (t) => hasInterpretation(t, 'EMA 200', 'below', 'far_below')
  );
  
  addCategory(categories,
    'Below EMA 50',
    'Price was below the 50 EMA',
    '📉',
    ['Price < EMA50'],
    losingTrades, winningTrades,
    (t) => hasInterpretation(t, 'EMA 50', 'below', 'far_below')
  );
  
  addCategory(categories,
    'Below All Key MAs',
    'Price below EMA 50, 100, and 200',
    '💀',
    ['Below EMA50', 'Below EMA100', 'Below EMA200'],
    losingTrades, winningTrades,
    (t) => {
      return hasInterpretation(t, 'EMA 50', 'below', 'far_below') &&
             hasInterpretation(t, 'EMA 100', 'below', 'far_below') &&
             hasInterpretation(t, 'EMA 200', 'below', 'far_below');
    }
  );
  
  addCategory(categories,
    'Far Above EMA 21',
    'Price extended >5% above EMA 21',
    '🚀',
    ['Overextended', '>5% above EMA21'],
    losingTrades, winningTrades,
    (t) => hasInterpretation(t, 'EMA 21', 'far_above')
  );
  
  addCategory(categories,
    'Far Above EMA 50',
    'Price extended >5% above EMA 50',
    '🎯',
    ['Overextended', '>5% above EMA50'],
    losingTrades, winningTrades,
    (t) => hasInterpretation(t, 'EMA 50', 'far_above')
  );
  
  addCategory(categories,
    'Below SMA 200',
    'Price below SMA 200 - long-term downtrend',
    '📊',
    ['Price < SMA200'],
    losingTrades, winningTrades,
    (t) => hasInterpretation(t, 'SMA 200', 'below', 'far_below')
  );
  
  addCategory(categories,
    'EMA 8 Below EMA 21',
    'Short-term trend bearish (EMA 8 < EMA 21)',
    '❌',
    ['EMA8 < EMA21', 'ST bearish'],
    losingTrades, winningTrades,
    (t) => {
      const ema8 = t.indicatorSnapshots.find(s => s.name === 'EMA 8')?.value;
      const ema21 = t.indicatorSnapshots.find(s => s.name === 'EMA 21')?.value;
      return ema8 !== null && ema21 !== null && ema8 !== undefined && ema21 !== undefined && ema8 < ema21;
    }
  );
  
  addCategory(categories,
    'EMA 50 Below EMA 200',
    'Death cross zone - EMA 50 below EMA 200',
    '☠️',
    ['EMA50 < EMA200', 'Death cross'],
    losingTrades, winningTrades,
    (t) => {
      const ema50 = t.indicatorSnapshots.find(s => s.name === 'EMA 50')?.value;
      const ema200 = t.indicatorSnapshots.find(s => s.name === 'EMA 200')?.value;
      return ema50 !== null && ema200 !== null && ema50 !== undefined && ema200 !== undefined && ema50 < ema200;
    }
  );
  
  // ==================== BOLLINGER BANDS CATEGORIES ====================
  
  addCategory(categories,
    'Above Bollinger Upper',
    'Price was above upper Bollinger band',
    '🔺',
    ['Above upper BB', 'Overextended'],
    losingTrades, winningTrades,
    (t) => hasInterpretation(t, 'Bollinger Position', 'above_upper')
  );
  
  addCategory(categories,
    'Upper Half of Bollinger',
    'Price in upper half between middle and upper band',
    '⬆️',
    ['Upper BB half'],
    losingTrades, winningTrades,
    (t) => hasInterpretation(t, 'Bollinger Position', 'upper_half')
  );
  
  addCategory(categories,
    'Below Bollinger Lower',
    'Price was below lower Bollinger band',
    '🔻',
    ['Below lower BB', 'Oversold'],
    losingTrades, winningTrades,
    (t) => hasInterpretation(t, 'Bollinger Position', 'below_lower')
  );
  
  addCategory(categories,
    'Lower Half of Bollinger',
    'Price in lower half between lower and middle band',
    '⬇️',
    ['Lower BB half'],
    losingTrades, winningTrades,
    (t) => hasInterpretation(t, 'Bollinger Position', 'lower_half')
  );
  
  // ==================== VOLUME CATEGORIES ====================
  
  addCategory(categories,
    'Very Low Volume',
    'Volume was very low (< 50% of average)',
    '🔇',
    ['Volume < 50%', 'No conviction'],
    losingTrades, winningTrades,
    (t) => hasInterpretation(t, 'Volume', 'very_low')
  );
  
  addCategory(categories,
    'Below Average Volume',
    'Volume was below average',
    '📉',
    ['Volume < average'],
    losingTrades, winningTrades,
    (t) => hasInterpretation(t, 'Volume', 'below_average')
  );
  
  addCategory(categories,
    'Very High Volume',
    'Volume was >2x average - possible climax',
    '🔊',
    ['Volume > 2x', 'Climax volume'],
    losingTrades, winningTrades,
    (t) => hasInterpretation(t, 'Volume', 'very_high')
  );
  
  addCategory(categories,
    'High Volume',
    'Volume was 1.5-2x average',
    '📈',
    ['Volume > 1.5x'],
    losingTrades, winningTrades,
    (t) => hasInterpretation(t, 'Volume', 'high')
  );
  
  // ==================== COMBINATION CATEGORIES ====================
  
  addCategory(categories,
    'RSI High + MACD Bearish',
    'Overbought RSI combined with bearish MACD',
    '💥',
    ['RSI > 60', 'MACD bearish'],
    losingTrades, winningTrades,
    (t) => {
      const rsiHigh = hasInterpretation(t, 'RSI 14', 'overbought', 'bullish_strong');
      const macdBearish = hasInterpretation(t, 'MACD', 'bearish');
      return rsiHigh && macdBearish;
    }
  );
  
  addCategory(categories,
    'Low Volume + Ranging',
    'Low volume in a ranging market',
    '😴',
    ['Low volume', 'ADX < 25'],
    losingTrades, winningTrades,
    (t) => {
      const lowVol = hasInterpretation(t, 'Volume', 'below_average', 'very_low');
      const ranging = hasInterpretation(t, 'ADX', 'ranging');
      return lowVol && ranging;
    }
  );
  
  addCategory(categories,
    'Against Trend + Overbought',
    'Supertrend bearish + RSI overbought',
    '🎰',
    ['ST bearish', 'RSI high'],
    losingTrades, winningTrades,
    (t) => {
      const stBearish = hasInterpretation(t, 'Supertrend 10/3', 'bearish');
      const rsiHigh = hasInterpretation(t, 'RSI 14', 'overbought', 'bullish_strong');
      return stBearish && rsiHigh;
    }
  );
  
  addCategory(categories,
    'Below EMA200 + MACD Bearish',
    'Major downtrend with bearish momentum',
    '⛔',
    ['Below EMA200', 'MACD bearish'],
    losingTrades, winningTrades,
    (t) => {
      const belowEma = hasInterpretation(t, 'EMA 200', 'below', 'far_below');
      const macdBearish = hasInterpretation(t, 'MACD', 'bearish');
      return belowEma && macdBearish;
    }
  );
  
  addCategory(categories,
    'Overextended + High RSI',
    'Far above MAs with high RSI - chasing',
    '🏃',
    ['Far above MA', 'RSI > 60'],
    losingTrades, winningTrades,
    (t) => {
      const farAbove = hasInterpretation(t, 'EMA 21', 'far_above') || hasInterpretation(t, 'EMA 50', 'far_above');
      const rsiHigh = hasInterpretation(t, 'RSI 14', 'overbought', 'bullish_strong');
      return farAbove && rsiHigh;
    }
  );
  
  addCategory(categories,
    'All Bearish Confluence',
    'MACD + ADX + Supertrend all bearish',
    '☢️',
    ['MACD bearish', 'ADX bearish', 'ST bearish'],
    losingTrades, winningTrades,
    (t) => {
      const macdBearish = hasInterpretation(t, 'MACD', 'bearish');
      const adxBearish = hasInterpretation(t, 'ADX', 'bearish');
      const stBearish = hasInterpretation(t, 'Supertrend 10/3', 'bearish');
      return macdBearish && adxBearish && stBearish;
    }
  );
  
  addCategory(categories,
    'Bollinger Upper + RSI High',
    'At resistance with overbought conditions',
    '🚧',
    ['Upper BB', 'RSI > 60'],
    losingTrades, winningTrades,
    (t) => {
      const bbUpper = hasInterpretation(t, 'Bollinger Position', 'above_upper', 'upper_half');
      const rsiHigh = hasInterpretation(t, 'RSI 14', 'overbought', 'bullish_strong');
      return bbUpper && rsiHigh;
    }
  );
  
  addCategory(categories,
    'Death Cross + Low ADX',
    'EMA50 < EMA200 in ranging market',
    '🪦',
    ['Death cross', 'ADX < 25'],
    losingTrades, winningTrades,
    (t) => {
      const ema50 = t.indicatorSnapshots.find(s => s.name === 'EMA 50')?.value;
      const ema200 = t.indicatorSnapshots.find(s => s.name === 'EMA 200')?.value;
      const deathCross = ema50 !== null && ema200 !== null && ema50 !== undefined && ema200 !== undefined && ema50 < ema200;
      const ranging = hasInterpretation(t, 'ADX', 'ranging');
      return deathCross && ranging;
    }
  );
  
  addCategory(categories,
    'RSI Divergence Zone',
    'RSI high but price below key MAs',
    '🔀',
    ['RSI > 50', 'Price < MA'],
    losingTrades, winningTrades,
    (t) => {
      const rsiBullish = hasInterpretation(t, 'RSI 14', 'bullish', 'bullish_strong', 'overbought');
      const belowMa = hasInterpretation(t, 'EMA 50', 'below', 'far_below');
      return rsiBullish && belowMa;
    }
  );
  
  addCategory(categories,
    'Volume Spike + Overbought',
    'High volume with overbought RSI - possible reversal',
    '🌋',
    ['High volume', 'RSI > 70'],
    losingTrades, winningTrades,
    (t) => {
      const highVol = hasInterpretation(t, 'Volume', 'high', 'very_high');
      const rsiHigh = hasInterpretation(t, 'RSI 14', 'overbought');
      return highVol && rsiHigh;
    }
  );
  
  addCategory(categories,
    'Triple Bear Signal',
    'Below EMA50 + MACD bearish + Low volume',
    '🐻‍❄️',
    ['Below EMA50', 'MACD bearish', 'Low volume'],
    losingTrades, winningTrades,
    (t) => {
      const belowEma = hasInterpretation(t, 'EMA 50', 'below', 'far_below');
      const macdBearish = hasInterpretation(t, 'MACD', 'bearish');
      const lowVol = hasInterpretation(t, 'Volume', 'below_average', 'very_low');
      return belowEma && macdBearish && lowVol;
    }
  );
  
  addCategory(categories,
    'Choppy + Overextended',
    'ADX < 25 but far from MAs',
    '🎢',
    ['No trend', 'Overextended'],
    losingTrades, winningTrades,
    (t) => {
      const ranging = hasInterpretation(t, 'ADX', 'ranging');
      const overext = hasInterpretation(t, 'EMA 21', 'far_above') || hasInterpretation(t, 'EMA 21', 'far_below');
      return ranging && overext;
    }
  );
  
  addCategory(categories,
    'ST Bullish but Below MAs',
    'Supertrend bullish but price below major MAs',
    '❓',
    ['ST bullish', 'Below EMA50/100'],
    losingTrades, winningTrades,
    (t) => {
      const stBullish = hasInterpretation(t, 'Supertrend 10/3', 'bullish');
      const belowMa = hasInterpretation(t, 'EMA 50', 'below', 'far_below') || 
                      hasInterpretation(t, 'EMA 100', 'below', 'far_below');
      return stBullish && belowMa;
    }
  );
  
  addCategory(categories,
    'All RSIs Disagree',
    'Short and long RSIs showing different signals',
    '🔄',
    ['RSI7 vs RSI21 divergence'],
    losingTrades, winningTrades,
    (t) => {
      const rsi7 = getSnap(t, 'RSI 7');
      const rsi21 = getSnap(t, 'RSI 21');
      if (!rsi7 || !rsi21) return false;
      const rsi7Bull = rsi7.includes('bullish') || rsi7 === 'overbought';
      const rsi21Bear = rsi21.includes('bearish') || rsi21 === 'oversold';
      const rsi7Bear = rsi7.includes('bearish') || rsi7 === 'oversold';
      const rsi21Bull = rsi21.includes('bullish') || rsi21 === 'overbought';
      return (rsi7Bull && rsi21Bear) || (rsi7Bear && rsi21Bull);
    }
  );
  
  // ==================== ADDITIONAL EMA CATEGORIES ====================
  
  addCategory(categories,
    'EMA 13 Below EMA 50',
    'Medium-term trend bearish',
    '📉',
    ['EMA13 < EMA50', 'MT bearish'],
    losingTrades, winningTrades,
    (t) => {
      const ema13 = t.indicatorSnapshots.find(s => s.name === 'EMA 13')?.value;
      const ema50 = t.indicatorSnapshots.find(s => s.name === 'EMA 50')?.value;
      return ema13 != null && ema50 != null && ema13 < ema50;
    }
  );
  
  addCategory(categories,
    'EMA 21 Below EMA 50',
    'Short-to-medium trend bearish',
    '📊',
    ['EMA21 < EMA50'],
    losingTrades, winningTrades,
    (t) => {
      const ema21 = t.indicatorSnapshots.find(s => s.name === 'EMA 21')?.value;
      const ema50 = t.indicatorSnapshots.find(s => s.name === 'EMA 50')?.value;
      return ema21 != null && ema50 != null && ema21 < ema50;
    }
  );
  
  addCategory(categories,
    'All EMAs Stacked Bearish',
    'EMA 8 < 21 < 50 < 100 < 200 - Strong downtrend',
    '⬇️',
    ['Bearish EMA stack', 'Strong downtrend'],
    losingTrades, winningTrades,
    (t) => {
      const ema8 = t.indicatorSnapshots.find(s => s.name === 'EMA 8')?.value;
      const ema21 = t.indicatorSnapshots.find(s => s.name === 'EMA 21')?.value;
      const ema50 = t.indicatorSnapshots.find(s => s.name === 'EMA 50')?.value;
      const ema100 = t.indicatorSnapshots.find(s => s.name === 'EMA 100')?.value;
      const ema200 = t.indicatorSnapshots.find(s => s.name === 'EMA 200')?.value;
      if (!ema8 || !ema21 || !ema50 || !ema100 || !ema200) return false;
      return ema8 < ema21 && ema21 < ema50 && ema50 < ema100 && ema100 < ema200;
    }
  );
  
  addCategory(categories,
    'Price at EMA 200 Resistance',
    'Price near EMA 200 from below (potential resistance)',
    '🚧',
    ['At EMA200 resistance'],
    losingTrades, winningTrades,
    (t) => hasInterpretation(t, 'EMA 200', 'at')
  );
  
  addCategory(categories,
    'Price at EMA 50 Resistance',
    'Price near EMA 50 from below',
    '🔒',
    ['At EMA50 resistance'],
    losingTrades, winningTrades,
    (t) => hasInterpretation(t, 'EMA 50', 'at') && hasInterpretation(t, 'EMA 200', 'below', 'far_below')
  );
  
  addCategory(categories,
    'Below EMA 8 (Weak)',
    'Price below fastest EMA - immediate weakness',
    '⚡',
    ['Price < EMA8', 'Immediate weakness'],
    losingTrades, winningTrades,
    (t) => hasInterpretation(t, 'EMA 8', 'below', 'far_below')
  );
  
  // ==================== SMA CATEGORIES ====================
  
  addCategory(categories,
    'Below SMA 50',
    'Price below SMA 50',
    '📉',
    ['Price < SMA50'],
    losingTrades, winningTrades,
    (t) => hasInterpretation(t, 'SMA 50', 'below', 'far_below')
  );
  
  addCategory(categories,
    'SMA 50 Below SMA 200',
    'SMA Death cross active',
    '☠️',
    ['SMA50 < SMA200', 'Death cross'],
    losingTrades, winningTrades,
    (t) => {
      const sma50 = t.indicatorSnapshots.find(s => s.name === 'SMA 50')?.value;
      const sma200 = t.indicatorSnapshots.find(s => s.name === 'SMA 200')?.value;
      return sma50 != null && sma200 != null && sma50 < sma200;
    }
  );
  
  // ==================== RSI DETAILED CATEGORIES ====================
  
  addCategory(categories,
    'RSI 7 Extreme (>80)',
    'Very short-term RSI extremely overbought',
    '🔥',
    ['RSI7 > 80', 'Extremely overbought'],
    losingTrades, winningTrades,
    (t) => {
      const rsi = t.indicatorSnapshots.find(s => s.name === 'RSI 7')?.value;
      return rsi != null && rsi > 80;
    }
  );
  
  addCategory(categories,
    'RSI 7 Very Low (<20)',
    'Very short-term RSI extremely oversold',
    '❄️',
    ['RSI7 < 20', 'Extremely oversold'],
    losingTrades, winningTrades,
    (t) => {
      const rsi = t.indicatorSnapshots.find(s => s.name === 'RSI 7')?.value;
      return rsi != null && rsi < 20;
    }
  );
  
  addCategory(categories,
    'RSI 21 Bearish (<45)',
    'Longer-term RSI showing weakness',
    '📉',
    ['RSI21 < 45', 'LT bearish momentum'],
    losingTrades, winningTrades,
    (t) => {
      const rsi = t.indicatorSnapshots.find(s => s.name === 'RSI 21')?.value;
      return rsi != null && rsi < 45;
    }
  );
  
  addCategory(categories,
    'RSI 14 Neutral (45-55)',
    'RSI in no-mans land - unclear direction',
    '😐',
    ['RSI 45-55', 'Neutral zone'],
    losingTrades, winningTrades,
    (t) => {
      const rsi = t.indicatorSnapshots.find(s => s.name === 'RSI 14')?.value;
      return rsi != null && rsi >= 45 && rsi <= 55;
    }
  );
  
  // ==================== MACD DETAILED CATEGORIES ====================
  
  addCategory(categories,
    'MACD Histogram Declining',
    'Histogram positive but shrinking',
    '📉',
    ['Histogram declining', 'Momentum fading'],
    losingTrades, winningTrades,
    (t) => hasInterpretation(t, 'MACD', 'bullish_negative')
  );
  
  addCategory(categories,
    'MACD Both Lines Negative',
    'MACD and Signal both below zero',
    '⬇️',
    ['MACD < 0', 'Signal < 0'],
    losingTrades, winningTrades,
    (t) => {
      const macd = t.indicatorSnapshots.find(s => s.name === 'MACD');
      if (!macd) return false;
      // Check if value is negative (assuming MACD value is stored)
      return (macd.value ?? 0) < 0 && macd.interpretation.includes('bearish');
    }
  );
  
  // ==================== ADX DETAILED CATEGORIES ====================
  
  addCategory(categories,
    'Strong Trend (ADX > 40)',
    'Very strong trend - late entry risk',
    '💪',
    ['ADX > 40', 'Strong trend'],
    losingTrades, winningTrades,
    (t) => {
      const adx = t.indicatorSnapshots.find(s => s.name === 'ADX')?.value;
      return adx != null && adx > 40;
    }
  );
  
  addCategory(categories,
    'Moderate Trend (ADX 25-40)',
    'Trend present but moderate',
    '📊',
    ['ADX 25-40', 'Moderate trend'],
    losingTrades, winningTrades,
    (t) => {
      const adx = t.indicatorSnapshots.find(s => s.name === 'ADX')?.value;
      return adx != null && adx >= 25 && adx <= 40;
    }
  );
  
  addCategory(categories,
    'Very Weak ADX (<20)',
    'Almost no trend - high chop risk',
    '🌊',
    ['ADX < 20', 'Very choppy'],
    losingTrades, winningTrades,
    (t) => {
      const adx = t.indicatorSnapshots.find(s => s.name === 'ADX')?.value;
      return adx != null && adx < 20;
    }
  );
  
  // ==================== SUPERTREND DETAILED CATEGORIES ====================
  
  addCategory(categories,
    'ST 10/2 Bearish Only',
    'Tighter Supertrend bearish (faster signal)',
    '⚡',
    ['ST 10/2 bearish'],
    losingTrades, winningTrades,
    (t) => hasInterpretation(t, 'Supertrend 10/2', 'bearish')
  );
  
  addCategory(categories,
    'ST 7/3 Bearish Only',
    'Fastest Supertrend bearish',
    '🏃',
    ['ST 7/3 bearish'],
    losingTrades, winningTrades,
    (t) => hasInterpretation(t, 'Supertrend 7/3', 'bearish')
  );
  
  addCategory(categories,
    '2 of 3 Supertrends Bearish',
    'Majority of Supertrends bearish',
    '⚠️',
    ['2/3 ST bearish'],
    losingTrades, winningTrades,
    (t) => {
      const sts = t.indicatorSnapshots.filter(s => s.name.startsWith('Supertrend'));
      const bearish = sts.filter(s => s.interpretation === 'bearish').length;
      return bearish === 2;
    }
  );
  
  // ==================== BOLLINGER DETAILED CATEGORIES ====================
  
  addCategory(categories,
    'At Bollinger Middle',
    'Price at middle band - pivot point',
    '⚖️',
    ['At BB middle'],
    losingTrades, winningTrades,
    (t) => {
      const bb = getSnap(t, 'Bollinger Position');
      return bb === 'upper_half' || bb === 'lower_half';  // Close to middle
    }
  );
  
  addCategory(categories,
    'Bollinger Squeeze',
    'Bands very tight - breakout imminent but direction unclear',
    '🔒',
    ['BB squeeze', 'Low volatility'],
    losingTrades, winningTrades,
    (t) => {
      // This would need band width calculation, approximate with volume
      const lowVol = hasInterpretation(t, 'Volume', 'below_average', 'very_low');
      const ranging = hasInterpretation(t, 'ADX', 'ranging');
      return lowVol && ranging;
    }
  );
  
  // ==================== VOLUME DETAILED CATEGORIES ====================
  
  addCategory(categories,
    'Volume Declining Trend',
    'Volume below average with bearish trend',
    '📉',
    ['Low volume', 'Bearish trend'],
    losingTrades, winningTrades,
    (t) => {
      const lowVol = hasInterpretation(t, 'Volume', 'below_average', 'very_low');
      const bearish = hasInterpretation(t, 'MACD', 'bearish') || hasInterpretation(t, 'Supertrend 10/3', 'bearish');
      return lowVol && bearish;
    }
  );
  
  addCategory(categories,
    'Exhaustion Volume',
    'Very high volume at extreme price levels',
    '💨',
    ['Volume > 2x', 'At BB extreme'],
    losingTrades, winningTrades,
    (t) => {
      const highVol = hasInterpretation(t, 'Volume', 'very_high');
      const atExtreme = hasInterpretation(t, 'Bollinger Position', 'above_upper') || 
                        hasInterpretation(t, 'Bollinger Position', 'below_lower');
      return highVol && atExtreme;
    }
  );
  
  // ==================== MORE COMBINATION CATEGORIES ====================
  
  addCategory(categories,
    'Triple Overbought',
    'RSI + BB + Overextended all signaling overbought',
    '🚨',
    ['RSI high', 'Above BB', 'Far above MA'],
    losingTrades, winningTrades,
    (t) => {
      const rsiHigh = hasInterpretation(t, 'RSI 14', 'overbought', 'bullish_strong');
      const bbHigh = hasInterpretation(t, 'Bollinger Position', 'above_upper');
      const farAbove = hasInterpretation(t, 'EMA 21', 'far_above');
      return rsiHigh && bbHigh && farAbove;
    }
  );
  
  addCategory(categories,
    'Bearish Momentum Stack',
    'MACD bearish + RSI < 50 + Below EMA21',
    '📉',
    ['MACD bearish', 'RSI < 50', 'Below EMA21'],
    losingTrades, winningTrades,
    (t) => {
      const macdBear = hasInterpretation(t, 'MACD', 'bearish');
      const rsiBear = hasInterpretation(t, 'RSI 14', 'bearish', 'bearish_strong', 'oversold');
      const belowEma = hasInterpretation(t, 'EMA 21', 'below', 'far_below');
      return macdBear && rsiBear && belowEma;
    }
  );
  
  addCategory(categories,
    'Trend vs Momentum Divergence',
    'Supertrend bullish but MACD bearish',
    '🔀',
    ['ST bullish', 'MACD bearish'],
    losingTrades, winningTrades,
    (t) => {
      const stBull = hasInterpretation(t, 'Supertrend 10/3', 'bullish');
      const macdBear = hasInterpretation(t, 'MACD', 'bearish');
      return stBull && macdBear;
    }
  );
  
  addCategory(categories,
    'Price vs Indicator Divergence',
    'Price above MAs but RSI bearish',
    '❓',
    ['Above MA', 'RSI bearish'],
    losingTrades, winningTrades,
    (t) => {
      const aboveMa = hasInterpretation(t, 'EMA 21', 'above', 'far_above');
      const rsiBear = hasInterpretation(t, 'RSI 14', 'bearish', 'bearish_strong');
      return aboveMa && rsiBear;
    }
  );
  
  addCategory(categories,
    'Low Conviction Rally',
    'Price above MAs but low volume',
    '🤔',
    ['Above MA', 'Low volume'],
    losingTrades, winningTrades,
    (t) => {
      const aboveMa = hasInterpretation(t, 'EMA 50', 'above', 'far_above');
      const lowVol = hasInterpretation(t, 'Volume', 'below_average', 'very_low');
      return aboveMa && lowVol;
    }
  );
  
  addCategory(categories,
    'Chasing After Breakout',
    'RSI high + Volume high + Far above MA',
    '🏃‍♂️',
    ['RSI > 60', 'High volume', 'Far above MA'],
    losingTrades, winningTrades,
    (t) => {
      const rsiHigh = hasInterpretation(t, 'RSI 14', 'bullish_strong', 'overbought');
      const highVol = hasInterpretation(t, 'Volume', 'high', 'very_high');
      const farAbove = hasInterpretation(t, 'EMA 21', 'far_above');
      return rsiHigh && highVol && farAbove;
    }
  );
  
  addCategory(categories,
    'Failed Support Test',
    'Below BB lower + RSI oversold + Volume spike',
    '💔',
    ['Below BB lower', 'RSI < 30', 'High volume'],
    losingTrades, winningTrades,
    (t) => {
      const belowBB = hasInterpretation(t, 'Bollinger Position', 'below_lower');
      const rsiLow = hasInterpretation(t, 'RSI 14', 'oversold');
      const highVol = hasInterpretation(t, 'Volume', 'high', 'very_high');
      return belowBB && rsiLow && highVol;
    }
  );
  
  addCategory(categories,
    'Bearish Everything',
    'All major indicators bearish',
    '☢️',
    ['All bearish'],
    losingTrades, winningTrades,
    (t) => {
      const stBear = hasInterpretation(t, 'Supertrend 10/3', 'bearish');
      const macdBear = hasInterpretation(t, 'MACD', 'bearish');
      const rsiBear = hasInterpretation(t, 'RSI 14', 'bearish', 'bearish_strong', 'oversold');
      const belowEma = hasInterpretation(t, 'EMA 50', 'below', 'far_below');
      return stBear && macdBear && rsiBear && belowEma;
    }
  );
  
  addCategory(categories,
    'Only RSI Bullish',
    'RSI bullish but everything else bearish',
    '🎭',
    ['RSI bullish', 'Trend bearish'],
    losingTrades, winningTrades,
    (t) => {
      const rsiBull = hasInterpretation(t, 'RSI 14', 'bullish', 'bullish_strong', 'overbought');
      const stBear = hasInterpretation(t, 'Supertrend 10/3', 'bearish');
      const belowEma = hasInterpretation(t, 'EMA 50', 'below', 'far_below');
      return rsiBull && stBear && belowEma;
    }
  );
  
  addCategory(categories,
    'Only ST Bullish',
    'Supertrend bullish but momentum weak',
    '🏳️',
    ['ST bullish', 'Weak momentum'],
    losingTrades, winningTrades,
    (t) => {
      const stBull = hasInterpretation(t, 'Supertrend 10/3', 'bullish');
      const macdBear = hasInterpretation(t, 'MACD', 'bearish');
      const rsiBear = hasInterpretation(t, 'RSI 14', 'bearish', 'bearish_strong');
      return stBull && macdBear && rsiBear;
    }
  );
  
  addCategory(categories,
    'ADX Rising but Wrong Direction',
    'Strong trend forming against position',
    '🌪️',
    ['ADX > 25', 'Trend against'],
    losingTrades, winningTrades,
    (t) => {
      const adxTrend = hasInterpretation(t, 'ADX', 'trending_bearish');
      return adxTrend;
    }
  );
  
  addCategory(categories,
    'Late Trend Entry',
    'Strong ADX + Overbought + Far from MA',
    '⏰',
    ['ADX > 30', 'Late entry signals'],
    losingTrades, winningTrades,
    (t) => {
      const adx = t.indicatorSnapshots.find(s => s.name === 'ADX')?.value;
      const strongTrend = adx != null && adx > 30;
      const rsiHigh = hasInterpretation(t, 'RSI 14', 'overbought', 'bullish_strong');
      const farAbove = hasInterpretation(t, 'EMA 21', 'far_above');
      return strongTrend && rsiHigh && farAbove;
    }
  );
  
  addCategory(categories,
    'Mixed Supertrend + High RSI',
    'Conflicting ST signals with overbought RSI',
    '🎰',
    ['Mixed ST', 'RSI > 60'],
    losingTrades, winningTrades,
    (t) => {
      const sts = t.indicatorSnapshots.filter(s => s.name.startsWith('Supertrend'));
      const bullish = sts.filter(s => s.interpretation === 'bullish').length;
      const bearish = sts.filter(s => s.interpretation === 'bearish').length;
      const mixed = bullish > 0 && bearish > 0;
      const rsiHigh = hasInterpretation(t, 'RSI 14', 'overbought', 'bullish_strong');
      return mixed && rsiHigh;
    }
  );
  
  addCategory(categories,
    'At Resistance Cluster',
    'Price near EMA50 + EMA100 + SMA50',
    '🧱',
    ['Multiple MA resistance'],
    losingTrades, winningTrades,
    (t) => {
      const atEma50 = hasInterpretation(t, 'EMA 50', 'at');
      const atEma100 = hasInterpretation(t, 'EMA 100', 'at');
      const atSma50 = hasInterpretation(t, 'SMA 50', 'at');
      return (atEma50 && atEma100) || (atEma50 && atSma50) || (atEma100 && atSma50);
    }
  );
  
  addCategory(categories,
    'Below All SMAs',
    'Price below SMA 20, 50, 100, 200',
    '📉',
    ['Below all SMAs'],
    losingTrades, winningTrades,
    (t) => {
      return hasInterpretation(t, 'SMA 20', 'below', 'far_below') &&
             hasInterpretation(t, 'SMA 50', 'below', 'far_below') &&
             hasInterpretation(t, 'SMA 100', 'below', 'far_below') &&
             hasInterpretation(t, 'SMA 200', 'below', 'far_below');
    }
  );
  
  addCategory(categories,
    'RSI 7 High + RSI 21 Low',
    'Short-term spike in long-term downtrend',
    '⚡',
    ['RSI7 high', 'RSI21 low', 'Divergence'],
    losingTrades, winningTrades,
    (t) => {
      const rsi7 = t.indicatorSnapshots.find(s => s.name === 'RSI 7')?.value;
      const rsi21 = t.indicatorSnapshots.find(s => s.name === 'RSI 21')?.value;
      return rsi7 != null && rsi21 != null && rsi7 > 60 && rsi21 < 45;
    }
  );
  
  addCategory(categories,
    'Volume Above Average + Bearish',
    'High volume selling',
    '🔻',
    ['Volume > avg', 'Bearish trend'],
    losingTrades, winningTrades,
    (t) => {
      const highVol = hasInterpretation(t, 'Volume', 'above_average', 'high', 'very_high');
      const bearish = hasInterpretation(t, 'Supertrend 10/3', 'bearish') && 
                      hasInterpretation(t, 'MACD', 'bearish');
      return highVol && bearish;
    }
  );
  
  addCategory(categories,
    'Weak Bounce Attempt',
    'RSI rising from oversold but still bearish overall',
    '🔄',
    ['RSI bouncing', 'Still bearish'],
    losingTrades, winningTrades,
    (t) => {
      const rsi = t.indicatorSnapshots.find(s => s.name === 'RSI 14')?.value;
      const rsiBounce = rsi != null && rsi > 30 && rsi < 50;
      const stillBear = hasInterpretation(t, 'EMA 50', 'below', 'far_below');
      return rsiBounce && stillBear;
    }
  );
  
  addCategory(categories,
    'Extreme Overextension',
    'Price >5% above multiple MAs',
    '🚀',
    ['>5% above EMA8', '>5% above EMA21'],
    losingTrades, winningTrades,
    (t) => {
      const farAbove8 = hasInterpretation(t, 'EMA 8', 'far_above');
      const farAbove21 = hasInterpretation(t, 'EMA 21', 'far_above');
      return farAbove8 && farAbove21;
    }
  );
  
  addCategory(categories,
    'BB Upper + ST Bearish',
    'At resistance with bearish trend',
    '🛑',
    ['Above BB upper', 'ST bearish'],
    losingTrades, winningTrades,
    (t) => {
      const bbUpper = hasInterpretation(t, 'Bollinger Position', 'above_upper');
      const stBear = hasInterpretation(t, 'Supertrend 10/3', 'bearish');
      return bbUpper && stBear;
    }
  );
  
  addCategory(categories,
    'Perfect Storm Bearish',
    '5+ bearish signals aligned',
    '🌩️',
    ['Multiple bearish signals'],
    losingTrades, winningTrades,
    (t) => {
      let bearishCount = 0;
      if (hasInterpretation(t, 'Supertrend 10/3', 'bearish')) bearishCount++;
      if (hasInterpretation(t, 'MACD', 'bearish')) bearishCount++;
      if (hasInterpretation(t, 'RSI 14', 'bearish', 'bearish_strong', 'oversold')) bearishCount++;
      if (hasInterpretation(t, 'ADX', 'bearish')) bearishCount++;
      if (hasInterpretation(t, 'EMA 50', 'below', 'far_below')) bearishCount++;
      if (hasInterpretation(t, 'EMA 200', 'below', 'far_below')) bearishCount++;
      return bearishCount >= 5;
    }
  );
  
  // Sort categories by loss rate (highest loss rate first - most problematic)
  categories.sort((a, b) => b.lossRate - a.lossRate);
  
  return categories;
};

// ============= Insights Generation =============

const generateInsights = (categories: AnalysisCategory[], totalLosses: number): string[] => {
  const insights: string[] = [];
  
  if (categories.length === 0) {
    insights.push('Not enough losing trades to identify patterns.');
    return insights;
  }
  
  // Top issue - now sorted by loss rate
  const worstCategory = categories[0];
  if (worstCategory) {
    insights.push(
      `🔴 Main issue: ${worstCategory.name} - ${worstCategory.lossRate.toFixed(0)}% loss rate (${worstCategory.count}L / ${worstCategory.winCount}W)`
    );
  }
  
  // Find categories with high loss rate (>60%)
  const highRiskCategories = categories.filter(c => c.lossRate > 60);
  if (highRiskCategories.length > 1) {
    const names = highRiskCategories.slice(0, 3).map(c => `${c.name} (${c.lossRate.toFixed(0)}%)`).join(', ');
    insights.push(`⚠️ High-risk conditions: ${names}`);
  }
  
  // Find categories where wins > losses (good conditions to keep)
  const goodCategories = categories.filter(c => c.lossRate < 50);
  if (goodCategories.length > 0) {
    const names = goodCategories.map(c => c.name).join(', ');
    insights.push(`✅ These conditions have more wins than losses: ${names}`);
  }
  
  // Specific recommendations
  if (categories.some(c => c.name === 'Against Trend' && c.lossRate > 60)) {
    insights.push('💡 Recommendation: Add Supertrend filter to avoid counter-trend entries');
  }
  
  if (categories.some(c => c.name === 'Ranging Market' && c.lossRate > 60)) {
    insights.push('💡 Recommendation: Add ADX > 25 filter to avoid choppy markets');
  }
  
  if (categories.some(c => c.name === 'Low Volume' && c.lossRate > 60)) {
    insights.push('💡 Recommendation: Add Volume > Average filter for better conviction');
  }
  
  if (categories.some(c => c.name === 'Overbought Entry' && c.lossRate > 60)) {
    insights.push('💡 Recommendation: Avoid entries when RSI > 60, wait for pullbacks');
  }
  
  if (categories.some(c => c.name === 'Overextended' && c.lossRate > 60)) {
    insights.push('💡 Recommendation: Wait for price to return closer to moving averages');
  }
  
  return insights;
};

// ============= Main Analysis Function =============

export const analyzeLosingTrades = (
  trades: Trade[],
  ohlcData: OHLCPoint[]
): TradeAnalysisResult => {
  // Generate all indicators
  const indicators = generateAllIndicators(ohlcData);
  
  // Separate winning and losing trades
  const losingTrades = trades.filter(t => t.status === 'closed_loss');
  const winningTrades = trades.filter(t => t.status === 'closed_profit');
  
  // Generate snapshots for losing trades
  const analyzedLosingTrades: TradeAnalysis[] = losingTrades.map(trade => ({
    tradeId: trade.id,
    entryTimestamp: trade.entryTimestamp,
    exitTimestamp: trade.exitTimestamp ?? null,
    pnlPercent: trade.pnlPercent ?? null,
    indicatorSnapshots: generateTradeSnapshot(trade, ohlcData, indicators),
    category: '',  // Will be assigned by categorization
  }));
  
  // Generate snapshots for winning trades (for comparison)
  const analyzedWinningTrades: TradeAnalysis[] = winningTrades.map(trade => ({
    tradeId: trade.id,
    entryTimestamp: trade.entryTimestamp,
    exitTimestamp: trade.exitTimestamp ?? null,
    pnlPercent: trade.pnlPercent ?? null,
    indicatorSnapshots: generateTradeSnapshot(trade, ohlcData, indicators),
    category: '',
  }));
  
  // Categorize losing trades (and compare with winning trades)
  const categories = categorizeByPatterns(analyzedLosingTrades, analyzedWinningTrades);
  
  // Assign categories to trades
  analyzedLosingTrades.forEach(trade => {
    const matchingCat = categories.find(c => c.trades.some(t => t.tradeId === trade.tradeId));
    if (matchingCat) {
      trade.category = matchingCat.name;
    }
  });
  
  // Generate insights
  const insights = generateInsights(categories, losingTrades.length);
  
  return {
    losingTrades: analyzedLosingTrades,
    winningTrades: analyzedWinningTrades,
    categories,
    insights,
  };
};
