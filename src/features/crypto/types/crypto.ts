export interface Coin {
  id: string;
  symbol: string;
  name: string;
  image?: string;
}

export interface PricePoint {
  timestamp: number;
  price: number;
}

export interface OHLCPoint {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

export type TimeRange = '1d' | '7d' | '30d' | '90d' | '1y';

export type ChartType = 'line' | 'candlestick';

// CoinGecko OHLC API only supports specific day values that determine candle granularity:
// 1-2 days: 30min candles, 3-30 days: 4h candles, 31+ days: 4 day candles
export type CandleInterval = '30m' | '4h' | '4d';

export const TIME_RANGE_DAYS: Record<TimeRange, number> = {
  '1d': 1,
  '7d': 7,
  '30d': 30,
  '90d': 90,
  '1y': 365,
};

// Maps candle interval to required days parameter for CoinGecko API
export const CANDLE_INTERVAL_CONFIG: Record<CandleInterval, { days: number; label: string }> = {
  '30m': { days: 1, label: '30m' },
  '4h': { days: 14, label: '4H' },
  '4d': { days: 90, label: '4D' },
};
