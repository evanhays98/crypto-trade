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

// OHLC intervals available with Pro API
// The API returns different granularities based on the 'days' parameter:
// - days=1: 30-minute candles
// - days=7: 4-hour candles  
// - days=14: 4-hour candles
// - days=30: 4-hour candles
// - days=90: 1-day candles
// - days=180: 1-day candles
// - days=365: 3-day candles

export type OHLCInterval = '30m' | '4h' | '1d' | '3d';

export const OHLC_INTERVAL_CONFIG: Record<OHLCInterval, { days: number; label: string }> = {
  '30m': { days: 1, label: '30m' },
  '4h': { days: 14, label: '4h' },
  '1d': { days: 90, label: '1D' },
  '3d': { days: 365, label: '3D' },
};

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
