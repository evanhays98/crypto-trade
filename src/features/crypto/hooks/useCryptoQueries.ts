import { useQuery } from 'react-query';
import { fetchCoinList, fetchOHLCData, fetchPriceHistory } from '@/features/crypto/services/cryptoApi';
import { CandleInterval, TimeRange } from '@/features/crypto/types/crypto';

export const useCoinListQuery = () => {
  return useQuery({
    queryKey: ['coinList'],
    queryFn: fetchCoinList,
    staleTime: 5 * 60 * 1000, // 5 minutes
    cacheTime: 30 * 60 * 1000, // 30 minutes
    refetchOnWindowFocus: false,
  });
};

export const usePriceHistoryQuery = (coinId: string | null, timeRange: TimeRange) => {
  return useQuery({
    queryKey: ['priceHistory', coinId, timeRange],
    queryFn: () => fetchPriceHistory(coinId!, timeRange),
    enabled: !!coinId,
    staleTime: 60 * 1000, // 1 minute
    cacheTime: 10 * 60 * 1000, // 10 minutes
    refetchOnWindowFocus: false,
  });
};

export const useOHLCQuery = (coinId: string | null, candleInterval: CandleInterval) => {
  return useQuery({
    queryKey: ['ohlc', coinId, candleInterval],
    queryFn: () => fetchOHLCData(coinId!, candleInterval),
    enabled: !!coinId,
    staleTime: 60 * 1000, // 1 minute
    cacheTime: 10 * 60 * 1000, // 10 minutes
    refetchOnWindowFocus: false,
  });
};
