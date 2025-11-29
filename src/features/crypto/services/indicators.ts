import { OHLCPoint } from '@/features/crypto/types/crypto';

// ============= Indicator Types =============

export type IndicatorType = 'sma' | 'ema' | 'bollinger' | 'supertrend' | 'rsi' | 'macd' | 'adx' | 'volumeSma';

export interface IndicatorConfig {
  id: string;
  type: IndicatorType;
  params: Record<string, number>;
  color: string;
  visible: boolean;
}

export interface IndicatorValue {
  timestamp: number;
  value: number | null;
  upper?: number | null;
  lower?: number | null;
  signal?: number | null;
  histogram?: number | null;
  direction?: 'up' | 'down';
  directionValue?: number | null;  // 1 = up/bullish, -1 = down/bearish (for Supertrend)
  plusDI?: number | null;   // +DI for ADX
  minusDI?: number | null;  // -DI for ADX
  volumeRatio?: number | null;  // current volume / SMA(volume) for Volume SMA
}

export interface IndicatorResult {
  config: IndicatorConfig;
  values: IndicatorValue[];
  isOverlay: boolean; // true = draw on price chart, false = separate panel
}

// ============= Default Indicator Configs =============

export const INDICATOR_DEFAULTS: Record<IndicatorType, { params: Record<string, number>; color: string; label: string; description: string; isOverlay: boolean }> = {
  sma: {
    params: { period: 20 },
    color: '#f59e0b',
    label: 'SMA',
    description: 'Simple Moving Average',
    isOverlay: true,
  },
  ema: {
    params: { period: 20 },
    color: '#8b5cf6',
    label: 'EMA',
    description: 'Exponential Moving Average',
    isOverlay: true,
  },
  bollinger: {
    params: { period: 20, stdDev: 2 },
    color: '#06b6d4',
    label: 'Bollinger Bands',
    description: 'Bollinger Bands (SMA ± StdDev)',
    isOverlay: true,
  },
  supertrend: {
    params: { period: 10, multiplier: 3 },
    color: '#22c55e',
    label: 'Supertrend',
    description: 'Supertrend Indicator',
    isOverlay: true,
  },
  rsi: {
    params: { period: 14 },
    color: '#ec4899',
    label: 'RSI',
    description: 'Relative Strength Index',
    isOverlay: false,
  },
  macd: {
    params: { fast: 12, slow: 26, signal: 9 },
    color: '#3b82f6',
    label: 'MACD',
    description: 'Moving Average Convergence Divergence',
    isOverlay: false,
  },
  adx: {
    params: { period: 14 },
    color: '#f97316',
    label: 'ADX',
    description: 'Average Directional Index (trend strength)',
    isOverlay: false,
  },
  volumeSma: {
    params: { period: 20 },
    color: '#a855f7',
    label: 'Volume SMA',
    description: 'Volume compared to its moving average',
    isOverlay: false,
  },
};

// ============= Calculation Functions =============

// Simple Moving Average
const calculateSMA = (data: number[], period: number): (number | null)[] => {
  return data.map((_, index) => {
    if (index < period - 1) return null;
    const slice = data.slice(index - period + 1, index + 1);
    return slice.reduce((sum, val) => sum + val, 0) / period;
  });
};

// Exponential Moving Average
const calculateEMA = (data: number[], period: number): (number | null)[] => {
  const multiplier = 2 / (period + 1);
  const result: (number | null)[] = [];
  
  // Start with SMA for first EMA value
  let ema: number | null = null;
  
  data.forEach((value, index) => {
    if (index < period - 1) {
      result.push(null);
    } else if (index === period - 1) {
      // First EMA is SMA
      const sum = data.slice(0, period).reduce((acc, val) => acc + val, 0);
      ema = sum / period;
      result.push(ema);
    } else {
      ema = (value - ema!) * multiplier + ema!;
      result.push(ema);
    }
  });
  
  return result;
};

// Standard Deviation
const calculateStdDev = (data: number[], period: number, sma: (number | null)[]): (number | null)[] => {
  return data.map((_, index) => {
    if (index < period - 1 || sma[index] === null) return null;
    const slice = data.slice(index - period + 1, index + 1);
    const mean = sma[index]!;
    const squaredDiffs = slice.map((val) => Math.pow(val - mean, 2));
    const variance = squaredDiffs.reduce((sum, val) => sum + val, 0) / period;
    return Math.sqrt(variance);
  });
};

// True Range
const calculateTR = (candles: OHLCPoint[]): number[] => {
  return candles.map((candle, index) => {
    if (index === 0) return candle.high - candle.low;
    const prevClose = candles[index - 1].close;
    return Math.max(
      candle.high - candle.low,
      Math.abs(candle.high - prevClose),
      Math.abs(candle.low - prevClose)
    );
  });
};

// Average True Range
const calculateATR = (candles: OHLCPoint[], period: number): (number | null)[] => {
  const tr = calculateTR(candles);
  return calculateEMA(tr, period);
};

// Directional Movement (+DM, -DM)
const calculateDirectionalMovement = (candles: OHLCPoint[]): { plusDM: number[]; minusDM: number[] } => {
  const plusDM: number[] = [0];
  const minusDM: number[] = [0];
  
  for (let i = 1; i < candles.length; i++) {
    const upMove = candles[i].high - candles[i - 1].high;
    const downMove = candles[i - 1].low - candles[i].low;
    
    plusDM.push(upMove > downMove && upMove > 0 ? upMove : 0);
    minusDM.push(downMove > upMove && downMove > 0 ? downMove : 0);
  }
  
  return { plusDM, minusDM };
};

// ADX (Average Directional Index)
const calculateADX = (
  candles: OHLCPoint[],
  period: number
): { adx: (number | null)[]; plusDI: (number | null)[]; minusDI: (number | null)[] } => {
  const tr = calculateTR(candles);
  const { plusDM, minusDM } = calculateDirectionalMovement(candles);
  
  // Smooth TR, +DM, -DM with Wilder's smoothing (similar to EMA but different formula)
  const smoothTR: number[] = [];
  const smoothPlusDM: number[] = [];
  const smoothMinusDM: number[] = [];
  
  for (let i = 0; i < candles.length; i++) {
    if (i < period) {
      // Accumulate first 'period' values
      smoothTR.push(tr.slice(0, i + 1).reduce((a, b) => a + b, 0));
      smoothPlusDM.push(plusDM.slice(0, i + 1).reduce((a, b) => a + b, 0));
      smoothMinusDM.push(minusDM.slice(0, i + 1).reduce((a, b) => a + b, 0));
    } else {
      // Wilder's smoothing: prev - (prev/period) + current
      smoothTR.push(smoothTR[i - 1] - smoothTR[i - 1] / period + tr[i]);
      smoothPlusDM.push(smoothPlusDM[i - 1] - smoothPlusDM[i - 1] / period + plusDM[i]);
      smoothMinusDM.push(smoothMinusDM[i - 1] - smoothMinusDM[i - 1] / period + minusDM[i]);
    }
  }
  
  // Calculate +DI and -DI
  const plusDI: (number | null)[] = [];
  const minusDI: (number | null)[] = [];
  const dx: number[] = [];
  
  for (let i = 0; i < candles.length; i++) {
    if (i < period - 1 || smoothTR[i] === 0) {
      plusDI.push(null);
      minusDI.push(null);
      dx.push(0);
    } else {
      const pdi = (smoothPlusDM[i] / smoothTR[i]) * 100;
      const mdi = (smoothMinusDM[i] / smoothTR[i]) * 100;
      plusDI.push(pdi);
      minusDI.push(mdi);
      
      const diSum = pdi + mdi;
      dx.push(diSum === 0 ? 0 : (Math.abs(pdi - mdi) / diSum) * 100);
    }
  }
  
  // Calculate ADX (smoothed DX)
  const adx: (number | null)[] = [];
  let adxSum = 0;
  
  for (let i = 0; i < candles.length; i++) {
    if (i < 2 * period - 2) {
      adx.push(null);
      if (i >= period - 1) {
        adxSum += dx[i];
      }
    } else if (i === 2 * period - 2) {
      adxSum += dx[i];
      adx.push(adxSum / period);
    } else {
      const prevADX = adx[i - 1]!;
      adx.push((prevADX * (period - 1) + dx[i]) / period);
    }
  }
  
  return { adx, plusDI, minusDI };
};

// RSI
const calculateRSI = (closes: number[], period: number): (number | null)[] => {
  const changes = closes.map((close, i) => (i === 0 ? 0 : close - closes[i - 1]));
  const gains = changes.map((change) => (change > 0 ? change : 0));
  const losses = changes.map((change) => (change < 0 ? -change : 0));
  
  const avgGains = calculateEMA(gains, period);
  const avgLosses = calculateEMA(losses, period);
  
  return avgGains.map((avgGain, i) => {
    if (avgGain === null || avgLosses[i] === null) return null;
    if (avgLosses[i] === 0) return 100;
    const rs = avgGain / avgLosses[i]!;
    return 100 - (100 / (1 + rs));
  });
};

// ============= Main Indicator Calculation =============

export const calculateIndicator = (
  candles: OHLCPoint[],
  config: IndicatorConfig
): IndicatorResult => {
  const closes = candles.map((c) => c.close);
  const highs = candles.map((c) => c.high);
  const lows = candles.map((c) => c.low);
  const hl2 = candles.map((c) => (c.high + c.low) / 2);
  
  let values: IndicatorValue[] = [];
  let isOverlay = INDICATOR_DEFAULTS[config.type].isOverlay;
  
  switch (config.type) {
    case 'sma': {
      const period = config.params.period || 20;
      const sma = calculateSMA(closes, period);
      values = candles.map((c, i) => ({
        timestamp: c.timestamp,
        value: sma[i],
      }));
      break;
    }
    
    case 'ema': {
      const period = config.params.period || 20;
      const ema = calculateEMA(closes, period);
      values = candles.map((c, i) => ({
        timestamp: c.timestamp,
        value: ema[i],
      }));
      break;
    }
    
    case 'bollinger': {
      const period = config.params.period || 20;
      const stdDevMultiplier = config.params.stdDev || 2;
      const sma = calculateSMA(closes, period);
      const stdDev = calculateStdDev(closes, period, sma);
      
      values = candles.map((c, i) => ({
        timestamp: c.timestamp,
        value: sma[i],
        upper: sma[i] !== null && stdDev[i] !== null ? sma[i]! + stdDev[i]! * stdDevMultiplier : null,
        lower: sma[i] !== null && stdDev[i] !== null ? sma[i]! - stdDev[i]! * stdDevMultiplier : null,
      }));
      break;
    }
    
    case 'supertrend': {
      const period = config.params.period || 10;
      const multiplier = config.params.multiplier || 3;
      const atr = calculateATR(candles, period);
      
      let supertrend: (number | null)[] = [];
      let direction: ('up' | 'down')[] = [];
      
      candles.forEach((candle, i) => {
        if (atr[i] === null) {
          supertrend.push(null);
          direction.push('up');
          return;
        }
        
        const basicUpperBand = hl2[i] + multiplier * atr[i]!;
        const basicLowerBand = hl2[i] - multiplier * atr[i]!;
        
        let upperBand = basicUpperBand;
        let lowerBand = basicLowerBand;
        
        if (i > 0 && supertrend[i - 1] !== null) {
          const prevUpperBand = direction[i - 1] === 'down' ? supertrend[i - 1]! : basicUpperBand;
          const prevLowerBand = direction[i - 1] === 'up' ? supertrend[i - 1]! : basicLowerBand;
          
          upperBand = basicUpperBand < prevUpperBand || closes[i - 1] > prevUpperBand ? basicUpperBand : prevUpperBand;
          lowerBand = basicLowerBand > prevLowerBand || closes[i - 1] < prevLowerBand ? basicLowerBand : prevLowerBand;
        }
        
        let currentDirection: 'up' | 'down' = 'up';
        let currentSupertrend = lowerBand;
        
        if (i > 0 && supertrend[i - 1] !== null) {
          if (direction[i - 1] === 'up') {
            currentDirection = candle.close < lowerBand ? 'down' : 'up';
          } else {
            currentDirection = candle.close > upperBand ? 'up' : 'down';
          }
        }
        
        currentSupertrend = currentDirection === 'up' ? lowerBand : upperBand;
        
        supertrend.push(currentSupertrend);
        direction.push(currentDirection);
      });
      
      values = candles.map((c, i) => ({
        timestamp: c.timestamp,
        value: supertrend[i],
        direction: direction[i],
        directionValue: direction[i] === 'up' ? 1 : -1,
      }));
      break;
    }
    
    case 'rsi': {
      const period = config.params.period || 14;
      const rsi = calculateRSI(closes, period);
      values = candles.map((c, i) => ({
        timestamp: c.timestamp,
        value: rsi[i],
      }));
      isOverlay = false;
      break;
    }
    
    case 'macd': {
      const fast = config.params.fast || 12;
      const slow = config.params.slow || 26;
      const signalPeriod = config.params.signal || 9;
      
      const fastEMA = calculateEMA(closes, fast);
      const slowEMA = calculateEMA(closes, slow);
      
      const macdLine = fastEMA.map((f, i) => {
        if (f === null || slowEMA[i] === null) return null;
        return f - slowEMA[i]!;
      });
      
      const signalLine = calculateEMA(
        macdLine.map((v) => v ?? 0),
        signalPeriod
      ).map((v, i) => (macdLine[i] === null ? null : v));
      
      const histogram = macdLine.map((m, i) => {
        if (m === null || signalLine[i] === null) return null;
        return m - signalLine[i]!;
      });
      
      values = candles.map((c, i) => ({
        timestamp: c.timestamp,
        value: macdLine[i],
        signal: signalLine[i],
        histogram: histogram[i],
      }));
      isOverlay = false;
      break;
    }
    
    case 'adx': {
      const period = config.params.period || 14;
      const { adx, plusDI, minusDI } = calculateADX(candles, period);
      
      values = candles.map((c, i) => ({
        timestamp: c.timestamp,
        value: adx[i],
        plusDI: plusDI[i],
        minusDI: minusDI[i],
      }));
      isOverlay = false;
      break;
    }
    
    case 'volumeSma': {
      const period = config.params.period || 20;
      const volumes = candles.map((c) => c.volume);
      const volumeSma = calculateSMA(volumes, period);
      
      // volumeRatio: current volume / SMA(volume) - values > 1 mean above average volume
      values = candles.map((c, i) => ({
        timestamp: c.timestamp,
        value: volumeSma[i],  // The SMA of volume
        volumeRatio: volumeSma[i] !== null && volumeSma[i]! > 0 ? c.volume / volumeSma[i]! : null,
      }));
      isOverlay = false;
      break;
    }
  }
  
  return { config, values, isOverlay };
};

// ============= Color Palette for Indicators =============

export const INDICATOR_COLORS = [
  '#f59e0b', // amber
  '#8b5cf6', // violet
  '#06b6d4', // cyan
  '#22c55e', // green
  '#ec4899', // pink
  '#3b82f6', // blue
  '#ef4444', // red
  '#84cc16', // lime
  '#f97316', // orange
  '#14b8a6', // teal
];

export const getNextColor = (usedColors: string[]): string => {
  const available = INDICATOR_COLORS.filter((c) => !usedColors.includes(c));
  return available.length > 0 ? available[0] : INDICATOR_COLORS[Math.floor(Math.random() * INDICATOR_COLORS.length)];
};
