import axios from 'axios';
import { 
  COINGECKO_CONFIG, 
  BINANCE_CONFIG,
  BINANCE_INTERVAL_CONFIG, 
  CHART_INTERVAL_CONFIG, 
  BinanceInterval, 
  ChartInterval,
  getBinanceSymbol,
} from '@/features/crypto/config/coingeckoConfig';
import { Coin, CoinMarketData, OHLCPoint, PricePoint } from '@/features/crypto/types/crypto';
import { 
  getCachedOHLC, 
  saveCachedOHLC, 
  getLatestCachedTimestamp,
  getOldestCachedTimestamp,
} from './ohlcCache';

// Interval durations in milliseconds
const INTERVAL_MS: Record<BinanceInterval, number> = {
  '1m': 60 * 1000,
  '5m': 5 * 60 * 1000,
  '15m': 15 * 60 * 1000,
  '30m': 30 * 60 * 1000,
  '1h': 60 * 60 * 1000,
  '4h': 4 * 60 * 60 * 1000,
  '1d': 24 * 60 * 60 * 1000,
  '1w': 7 * 24 * 60 * 60 * 1000,
};

export const fetchCoinList = async (): Promise<Coin[]> => {
  const response = await axios.get(`${COINGECKO_CONFIG.baseUrl}/coins/markets`, {
    params: {
      ...COINGECKO_CONFIG.getAuthParams(),
      vs_currency: 'usd',
      order: 'market_cap_desc',
      per_page: 100,
      page: 1,
      sparkline: false,
    },
  });

  return response.data.map((coin: any) => ({
    id: coin.id,
    symbol: coin.symbol,
    name: coin.name,
    image: coin.image,
  }));
};

export const fetchCoinMarketData = async (coinId: string): Promise<CoinMarketData> => {
  const response = await axios.get(`${COINGECKO_CONFIG.baseUrl}/coins/markets`, {
    params: {
      ...COINGECKO_CONFIG.getAuthParams(),
      vs_currency: 'usd',
      ids: coinId,
    },
  });

  const coin = response.data[0];
  return {
    id: coin.id,
    symbol: coin.symbol,
    name: coin.name,
    currentPrice: coin.current_price,
    ath: coin.ath,
    athDate: coin.ath_date,
    atl: coin.atl,
    atlDate: coin.atl_date,
    marketCap: coin.market_cap,
    totalVolume: coin.total_volume,
    high24h: coin.high_24h,
    low24h: coin.low_24h,
    priceChange24h: coin.price_change_24h,
    priceChangePercent24h: coin.price_change_percentage_24h,
  };
};

export const fetchPriceHistory = async (
  coinId: string,
  chartInterval: ChartInterval,
): Promise<PricePoint[]> => {
  const { days } = CHART_INTERVAL_CONFIG[chartInterval];

  const response = await axios.get(`${COINGECKO_CONFIG.baseUrl}/coins/${coinId}/market_chart`, {
    params: {
      ...COINGECKO_CONFIG.getAuthParams(),
      vs_currency: 'usd',
      days,
    },
  });

  return response.data.prices.map(([timestamp, price]: [number, number]) => ({
    timestamp,
    price,
  }));
};

// Fetch raw klines from Binance API
const fetchBinanceKlines = async (
  binanceSymbol: string,
  interval: BinanceInterval,
  options: { startTime?: number; endTime?: number; limit?: number } = {}
): Promise<OHLCPoint[]> => {
  const { limit = 1000 } = options;

  try {
    const params: Record<string, any> = {
      symbol: binanceSymbol,
      interval,
      limit,
    };
    
    if (options.startTime) params.startTime = options.startTime;
    if (options.endTime) params.endTime = options.endTime;

    const response = await axios.get(`${BINANCE_CONFIG.baseUrl}/klines`, { params });

    return response.data.map((kline: any[]) => ({
      timestamp: kline[0],
      open: parseFloat(kline[1]),
      high: parseFloat(kline[2]),
      low: parseFloat(kline[3]),
      close: parseFloat(kline[4]),
      volume: parseFloat(kline[5]),
    }));
  } catch (error: any) {
    if (error.response?.status === 400) {
      console.warn(`Trading pair ${binanceSymbol} not available on Binance`);
      return [];
    }
    throw error;
  }
};

// Fetch OHLC data with caching - fetches new data and merges with cached
export const fetchOHLCData = async (
  coinSymbol: string,
  interval: BinanceInterval,
): Promise<OHLCPoint[]> => {
  const binanceSymbol = getBinanceSymbol(coinSymbol);
  const intervalMs = INTERVAL_MS[interval];
  const now = Date.now();
  
  // Get cached data
  const cachedCandles = await getCachedOHLC(binanceSymbol, interval);
  const latestCachedTs = await getLatestCachedTimestamp(binanceSymbol, interval);
  
  // Determine what new data we need
  const newCandles: OHLCPoint[] = [];
  
  if (latestCachedTs) {
    // We have cached data - only fetch candles after the last cached one
    const timeSinceLastCandle = now - latestCachedTs;
    const candlesSinceLastFetch = Math.ceil(timeSinceLastCandle / intervalMs);
    
    // Only fetch if there might be new candles (with some buffer)
    if (candlesSinceLastFetch > 0) {
      const fetchedCandles = await fetchBinanceKlines(binanceSymbol, interval, {
        startTime: latestCachedTs,
        limit: Math.min(candlesSinceLastFetch + 10, 1000), // Add buffer for safety
      });
      newCandles.push(...fetchedCandles);
    }
  } else {
    // No cached data - fetch initial batch
    const { limit } = BINANCE_INTERVAL_CONFIG[interval];
    const fetchedCandles = await fetchBinanceKlines(binanceSymbol, interval, { limit });
    newCandles.push(...fetchedCandles);
  }
  
  // Merge new candles with cache and save
  if (newCandles.length > 0) {
    const mergedCandles = await saveCachedOHLC(binanceSymbol, interval, newCandles);
    return mergedCandles;
  }
  
  return cachedCandles;
};

// Fetch older historical data (for loading more candles)
export const fetchOlderOHLCData = async (
  coinSymbol: string,
  interval: BinanceInterval,
  candlesToFetch: number = 500,
): Promise<OHLCPoint[]> => {
  const binanceSymbol = getBinanceSymbol(coinSymbol);
  const intervalMs = INTERVAL_MS[interval];
  
  // Get the oldest cached timestamp
  const oldestCachedTs = await getOldestCachedTimestamp(binanceSymbol, interval);
  
  if (!oldestCachedTs) {
    // No cached data, just do a regular fetch
    return fetchOHLCData(coinSymbol, interval);
  }
  
  // Fetch candles before the oldest cached one
  const endTime = oldestCachedTs - intervalMs; // End just before oldest cached
  
  const olderCandles = await fetchBinanceKlines(binanceSymbol, interval, {
    endTime,
    limit: candlesToFetch,
  });
  
  // Merge with cache
  if (olderCandles.length > 0) {
    const mergedCandles = await saveCachedOHLC(binanceSymbol, interval, olderCandles);
    return mergedCandles;
  }
  
  // Return existing cached data if no older data available
  return getCachedOHLC(binanceSymbol, interval);
};
