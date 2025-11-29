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

export interface AnalysisCategory {
  id: string;
  name: string;
  description: string;
  icon: string;
  trades: TradeAnalysis[];  // losing trades
  winningTrades: TradeAnalysis[];  // winning trades with same condition
  commonPatterns: string[];  // What patterns are common in this category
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

const createCategory = (
  name: string,
  description: string,
  icon: string,
  commonPatterns: string[],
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
    avgLoss: matchingLosses.reduce((sum, t) => sum + (t.pnlPercent ?? 0), 0) / matchingLosses.length,
    count: matchingLosses.length,
    winCount: matchingWins.length,
    lossRate: total > 0 ? (matchingLosses.length / total) * 100 : 0,
  };
};

const categorizeByPatterns = (
  losingTrades: TradeAnalysis[],
  winningTrades: TradeAnalysis[]
): AnalysisCategory[] => {
  const categories: AnalysisCategory[] = [];
  
  // Category: Against the trend (entered during bearish conditions)
  const againstTrendFilter: CategoryFilter = (t) => {
    const supertrends = t.indicatorSnapshots.filter(s => s.name.startsWith('Supertrend'));
    const bearishCount = supertrends.filter(s => s.interpretation === 'bearish').length;
    return bearishCount >= 2;
  };
  const againstTrend = createCategory(
    'Against Trend',
    'Trades entered when multiple Supertrend indicators were bearish',
    '🔴',
    ['Supertrend bearish', 'Counter-trend entry'],
    losingTrades,
    winningTrades,
    againstTrendFilter
  );
  if (againstTrend) categories.push(againstTrend);
  
  // Category: Overbought entry (RSI high)
  const overboughtFilter: CategoryFilter = (t) => {
    const rsis = t.indicatorSnapshots.filter(s => s.name.startsWith('RSI'));
    return rsis.some(r => r.interpretation === 'overbought' || r.interpretation === 'bullish_strong');
  };
  const overboughtEntry = createCategory(
    'Overbought Entry',
    'Trades entered when RSI was in overbought territory (>60)',
    '📈',
    ['RSI > 60', 'Late entry in move'],
    losingTrades,
    winningTrades,
    overboughtFilter
  );
  if (overboughtEntry) categories.push(overboughtEntry);
  
  // Category: Low volume
  const lowVolumeFilter: CategoryFilter = (t) => {
    const vol = t.indicatorSnapshots.find(s => s.name === 'Volume');
    return vol ? (vol.interpretation === 'below_average' || vol.interpretation === 'very_low') : false;
  };
  const lowVolume = createCategory(
    'Low Volume',
    'Trades entered during below-average volume periods',
    '📉',
    ['Volume < average', 'Weak conviction'],
    losingTrades,
    winningTrades,
    lowVolumeFilter
  );
  if (lowVolume) categories.push(lowVolume);
  
  // Category: Ranging market (low ADX)
  const rangingFilter: CategoryFilter = (t) => {
    const adx = t.indicatorSnapshots.find(s => s.name === 'ADX');
    return adx ? adx.interpretation.startsWith('ranging') : false;
  };
  const rangingMarket = createCategory(
    'Ranging Market',
    'Trades entered when ADX was low (< 25), indicating a ranging/choppy market',
    '↔️',
    ['ADX < 25', 'No clear trend'],
    losingTrades,
    winningTrades,
    rangingFilter
  );
  if (rangingMarket) categories.push(rangingMarket);
  
  // Category: Far from MA (overextended)
  const overextendedFilter: CategoryFilter = (t) => {
    const emas = t.indicatorSnapshots.filter(s => s.name.startsWith('EMA') || s.name.startsWith('SMA'));
    return emas.some(e => e.interpretation === 'far_above');
  };
  const overextended = createCategory(
    'Overextended',
    'Trades entered when price was far above moving averages',
    '🚀',
    ['Price > 5% above MA', 'Chasing the move'],
    losingTrades,
    winningTrades,
    overextendedFilter
  );
  if (overextended) categories.push(overextended);
  
  // Category: MACD bearish
  const macdBearishFilter: CategoryFilter = (t) => {
    const macd = t.indicatorSnapshots.find(s => s.name === 'MACD');
    return macd ? macd.interpretation.startsWith('bearish') : false;
  };
  const macdBearish = createCategory(
    'MACD Bearish',
    'Trades entered when MACD was below signal line',
    '📊',
    ['MACD < Signal', 'Declining momentum'],
    losingTrades,
    winningTrades,
    macdBearishFilter
  );
  if (macdBearish) categories.push(macdBearish);
  
  // Category: Below MAs (wrong side of trend)
  const belowMAsFilter: CategoryFilter = (t) => {
    const mas = t.indicatorSnapshots.filter(s => 
      (s.name === 'EMA 50' || s.name === 'EMA 100' || s.name === 'SMA 50' || s.name === 'SMA 100')
    );
    const belowCount = mas.filter(m => m.interpretation === 'below' || m.interpretation === 'far_below').length;
    return belowCount >= 2;
  };
  const belowMAs = createCategory(
    'Below Key MAs',
    'Trades entered when price was below key moving averages (50/100)',
    '⬇️',
    ['Price < EMA50/100', 'Wrong side of trend'],
    losingTrades,
    winningTrades,
    belowMAsFilter
  );
  if (belowMAs) categories.push(belowMAs);
  
  // Category: Bollinger upper (buying at resistance)
  const bollingerUpperFilter: CategoryFilter = (t) => {
    const bb = t.indicatorSnapshots.find(s => s.name === 'Bollinger Position');
    return bb ? (bb.interpretation === 'above_upper' || bb.interpretation === 'upper_half') : false;
  };
  const atBollingerUpper = createCategory(
    'Near Bollinger Upper',
    'Trades entered near or above the upper Bollinger band',
    '🔺',
    ['Price near upper BB', 'Buying at resistance'],
    losingTrades,
    winningTrades,
    bollingerUpperFilter
  );
  if (atBollingerUpper) categories.push(atBollingerUpper);
  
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
