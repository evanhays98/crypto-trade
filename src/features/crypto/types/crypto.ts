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

export const TIME_RANGE_DAYS: Record<TimeRange, number> = {
  '1d': 1,
  '7d': 7,
  '30d': 30,
  '90d': 90,
  '1y': 365,
};
