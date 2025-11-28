// CoinGecko API Configuration
// Using Demo API with authentication (free tier with API key)

export const COINGECKO_CONFIG = {
  // Demo API base URL (for demo/free API keys starting with CG-)
  baseUrl: 'https://api.coingecko.com/api/v3',
  
  // API Key - In production, use environment variables
  apiKey: 'CG-nJRyW9BwDMzhHNaPCvhEVgUS',
  
  // Get auth params (using query param to avoid CORS preflight issues)
  getAuthParams: () => ({
    x_cg_demo_api_key: COINGECKO_CONFIG.apiKey,
  }),
};

// Binance API Configuration
export const BINANCE_CONFIG = {
  baseUrl: 'https://api.binance.com/api/v3',
};

// Binance kline intervals
export type BinanceInterval = '1m' | '5m' | '15m' | '30m' | '1h' | '4h' | '1d' | '1w';

export const BINANCE_INTERVAL_CONFIG: Record<BinanceInterval, { label: string; limit: number }> = {
  '1m': { label: '1m', limit: 500 },
  '5m': { label: '5m', limit: 500 },
  '15m': { label: '15m', limit: 500 },
  '30m': { label: '30m', limit: 500 },
  '1h': { label: '1H', limit: 500 },
  '4h': { label: '4H', limit: 500 },
  '1d': { label: '1D', limit: 365 },
  '1w': { label: '1W', limit: 200 },
};

// Legacy OHLC types for backwards compatibility
export type OHLCInterval = BinanceInterval;
export const OHLC_INTERVAL_CONFIG = BINANCE_INTERVAL_CONFIG;

// Market chart intervals for line charts
export type ChartInterval = '1h' | '24h' | '7d' | '30d' | '90d' | '1y' | 'max';

export const CHART_INTERVAL_CONFIG: Record<ChartInterval, { days: string; label: string }> = {
  '1h': { days: '1', label: '1H' },
  '24h': { days: '1', label: '24H' },
  '7d': { days: '7', label: '7D' },
  '30d': { days: '30', label: '30D' },
  '90d': { days: '90', label: '90D' },
  '1y': { days: '365', label: '1Y' },
  'max': { days: 'max', label: 'MAX' },
};

// Mapping from CoinGecko coin symbols to Binance trading pairs
// Binance uses SYMBOL+USDT format (e.g., BTCUSDT)
export const getBinanceSymbol = (coinSymbol: string): string => {
  return `${coinSymbol.toUpperCase()}USDT`;
};
