import axios from 'axios';
import { CandleInterval, CANDLE_INTERVAL_CONFIG, Coin, OHLCPoint, PricePoint, TIME_RANGE_DAYS, TimeRange } from '@/features/crypto/types/crypto';

const BASE_URL = 'https://api.coingecko.com/api/v3';

export const fetchCoinList = async (): Promise<Coin[]> => {
  const response = await axios.get(`${BASE_URL}/coins/markets`, {
    params: {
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

export const fetchPriceHistory = async (
  coinId: string,
  timeRange: TimeRange,
): Promise<PricePoint[]> => {
  const days = TIME_RANGE_DAYS[timeRange];

  const response = await axios.get(`${BASE_URL}/coins/${coinId}/market_chart`, {
    params: {
      vs_currency: 'usd',
      days,
    },
  });

  return response.data.prices.map(([timestamp, price]: [number, number]) => ({
    timestamp,
    price,
  }));
};

export const fetchOHLCData = async (
  coinId: string,
  candleInterval: CandleInterval,
): Promise<OHLCPoint[]> => {
  const { days } = CANDLE_INTERVAL_CONFIG[candleInterval];

  const response = await axios.get(`${BASE_URL}/coins/${coinId}/ohlc`, {
    params: {
      vs_currency: 'usd',
      days,
    },
  });

  return response.data.map(([timestamp, open, high, low, close]: [number, number, number, number, number]) => ({
    timestamp,
    open,
    high,
    low,
    close,
  }));
};
