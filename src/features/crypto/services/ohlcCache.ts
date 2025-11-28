import { openDB, IDBPDatabase } from 'idb';
import { OHLCPoint } from '@/features/crypto/types/crypto';
import { BinanceInterval } from '@/features/crypto/config/coingeckoConfig';

const DB_NAME = 'crypto-ohlc-cache';
const DB_VERSION = 1;
const STORE_NAME = 'ohlc';

interface CachedOHLCData {
  id: string; // format: "SYMBOL_INTERVAL" e.g., "BTCUSDT_15m"
  symbol: string;
  interval: BinanceInterval;
  candles: OHLCPoint[];
  lastUpdated: number;
}

// Get or create the database
const getDB = async (): Promise<IDBPDatabase> => {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('symbol', 'symbol', { unique: false });
        store.createIndex('interval', 'interval', { unique: false });
      }
    },
  });
};

// Generate cache key
const getCacheKey = (symbol: string, interval: BinanceInterval): string => {
  return `${symbol}_${interval}`;
};

// Get cached candles for a symbol and interval
export const getCachedOHLC = async (
  symbol: string,
  interval: BinanceInterval
): Promise<OHLCPoint[]> => {
  try {
    const db = await getDB();
    const key = getCacheKey(symbol, interval);
    const cached = await db.get(STORE_NAME, key) as CachedOHLCData | undefined;
    return cached?.candles ?? [];
  } catch (error) {
    console.warn('Failed to get cached OHLC data:', error);
    return [];
  }
};

// Save candles to cache, merging with existing data
export const saveCachedOHLC = async (
  symbol: string,
  interval: BinanceInterval,
  newCandles: OHLCPoint[]
): Promise<OHLCPoint[]> => {
  if (newCandles.length === 0) return [];

  try {
    const db = await getDB();
    const key = getCacheKey(symbol, interval);
    
    // Get existing cached data
    const existing = await db.get(STORE_NAME, key) as CachedOHLCData | undefined;
    const existingCandles = existing?.candles ?? [];
    
    // Merge candles: combine existing and new, remove duplicates by timestamp
    const candleMap = new Map<number, OHLCPoint>();
    
    // Add existing candles first
    existingCandles.forEach((candle) => {
      candleMap.set(candle.timestamp, candle);
    });
    
    // Add/update with new candles (newer data overwrites older for same timestamp)
    newCandles.forEach((candle) => {
      candleMap.set(candle.timestamp, candle);
    });
    
    // Convert back to array and sort by timestamp ascending
    const mergedCandles = Array.from(candleMap.values())
      .sort((a, b) => a.timestamp - b.timestamp);
    
    // Save merged data
    const cacheData: CachedOHLCData = {
      id: key,
      symbol,
      interval,
      candles: mergedCandles,
      lastUpdated: Date.now(),
    };
    
    await db.put(STORE_NAME, cacheData);
    
    return mergedCandles;
  } catch (error) {
    console.warn('Failed to save OHLC data to cache:', error);
    return newCandles;
  }
};

// Get the latest timestamp from cached data (to know where to fetch from)
export const getLatestCachedTimestamp = async (
  symbol: string,
  interval: BinanceInterval
): Promise<number | null> => {
  const candles = await getCachedOHLC(symbol, interval);
  if (candles.length === 0) return null;
  
  // Return the timestamp of the last candle
  return candles[candles.length - 1].timestamp;
};

// Get the oldest timestamp from cached data
export const getOldestCachedTimestamp = async (
  symbol: string,
  interval: BinanceInterval
): Promise<number | null> => {
  const candles = await getCachedOHLC(symbol, interval);
  if (candles.length === 0) return null;
  
  return candles[0].timestamp;
};

// Clear cache for a specific symbol/interval
export const clearOHLCCache = async (
  symbol?: string,
  interval?: BinanceInterval
): Promise<void> => {
  try {
    const db = await getDB();
    
    if (symbol && interval) {
      // Clear specific cache entry
      const key = getCacheKey(symbol, interval);
      await db.delete(STORE_NAME, key);
    } else {
      // Clear all cache
      await db.clear(STORE_NAME);
    }
  } catch (error) {
    console.warn('Failed to clear OHLC cache:', error);
  }
};

// Get cache statistics
export const getOHLCCacheStats = async (): Promise<{
  totalEntries: number;
  totalCandles: number;
  entries: { symbol: string; interval: string; candleCount: number; lastUpdated: Date }[];
}> => {
  try {
    const db = await getDB();
    const allData = await db.getAll(STORE_NAME) as CachedOHLCData[];
    
    return {
      totalEntries: allData.length,
      totalCandles: allData.reduce((sum, entry) => sum + entry.candles.length, 0),
      entries: allData.map((entry) => ({
        symbol: entry.symbol,
        interval: entry.interval,
        candleCount: entry.candles.length,
        lastUpdated: new Date(entry.lastUpdated),
      })),
    };
  } catch (error) {
    console.warn('Failed to get cache stats:', error);
    return { totalEntries: 0, totalCandles: 0, entries: [] };
  }
};
