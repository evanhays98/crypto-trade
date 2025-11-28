import axios from 'axios';
import { COINGECKO_CONFIG, OHLC_INTERVAL_CONFIG, CHART_INTERVAL_CONFIG, OHLCInterval, ChartInterval } from '@/features/crypto/config/coingeckoConfig';
import { Coin, OHLCPoint, PricePoint } from '@/features/crypto/types/crypto';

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

export const fetchOHLCData = async (
  coinId: string,
  ohlcInterval: OHLCInterval,
): Promise<OHLCPoint[]> => {
  const { days } = OHLC_INTERVAL_CONFIG[ohlcInterval];

  const response = await axios.get(`${COINGECKO_CONFIG.baseUrl}/coins/${coinId}/ohlc`, {
    params: {
      ...COINGECKO_CONFIG.getAuthParams(),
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
