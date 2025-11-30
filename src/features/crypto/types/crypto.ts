import { 
  OHLC_INTERVAL_CONFIG, 
  CHART_INTERVAL_CONFIG, 
  OHLCInterval, 
  ChartInterval,
  BinanceInterval,
} from '@/features/crypto/config/coingeckoConfig';

export interface Coin {
  id: string;
  symbol: string;
  name: string;
  image?: string;
}

export interface CoinMarketData {
  id: string;
  symbol: string;
  name: string;
  currentPrice: number;
  ath: number;              // All-Time High
  athDate: string;          // Date of ATH
  atl: number;              // All-Time Low  
  atlDate: string;          // Date of ATL
  marketCap: number;
  totalVolume: number;
  high24h: number;
  low24h: number;
  priceChange24h: number;
  priceChangePercent24h: number;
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
  volume: number;
}

// Re-export types from config for convenience
export type { OHLCInterval, ChartInterval, BinanceInterval };

export type ChartType = 'line' | 'candlestick';

// Legacy type alias for backwards compatibility
export type TimeRange = ChartInterval;
export type CandleInterval = BinanceInterval;

// Time range days mapping for line charts (Pro API)
export const TIME_RANGE_DAYS: Record<ChartInterval, number | 'max'> = {
  '1h': 1,
  '24h': 1,
  '7d': 7,
  '30d': 30,
  '90d': 90,
  '1y': 365,
  'max': 'max',
};

// Re-export interval configs from centralized config
export { OHLC_INTERVAL_CONFIG, CHART_INTERVAL_CONFIG };

// Legacy export alias
export const CANDLE_INTERVAL_CONFIG = OHLC_INTERVAL_CONFIG;
