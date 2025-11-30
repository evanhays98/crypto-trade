import { useQuery, useQueryClient } from 'react-query';
import { fetchCoinList, fetchCoinMarketData, fetchOHLCData, fetchPriceHistory, fetchOlderOHLCData } from '@/features/crypto/services/cryptoApi';
import { CandleInterval, TimeRange } from '@/features/crypto/types/crypto';
import { useCallback } from 'react';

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

// Now uses coin symbol for Binance API with IndexedDB caching
export const useOHLCQuery = (coinSymbol: string | null, candleInterval: CandleInterval) => {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['ohlc', coinSymbol, candleInterval],
    queryFn: () => fetchOHLCData(coinSymbol!, candleInterval),
    enabled: !!coinSymbol,
    staleTime: 30 * 1000, // 30 seconds
    cacheTime: 5 * 60 * 1000, // 5 minutes
    refetchOnWindowFocus: false,
  });

  // Function to load more historical data
  const loadMoreHistory = useCallback(async (candlesToFetch: number = 500) => {
    if (!coinSymbol) return;
    
    const newData = await fetchOlderOHLCData(coinSymbol, candleInterval, candlesToFetch);
    
    // Update the query cache with the new merged data
    queryClient.setQueryData(['ohlc', coinSymbol, candleInterval], newData);
    
    return newData;
  }, [coinSymbol, candleInterval, queryClient]);

  return {
    ...query,
    loadMoreHistory,
  };
};

export const useCoinMarketDataQuery = (coinId: string | null) => {
  return useQuery({
    queryKey: ['coinMarketData', coinId],
    queryFn: () => fetchCoinMarketData(coinId!),
    enabled: !!coinId,
    staleTime: 5 * 60 * 1000, // 5 minutes
    cacheTime: 30 * 60 * 1000, // 30 minutes
    refetchOnWindowFocus: false,
  });
};
