import { useCallback, useEffect } from 'react';
import { useCryptoStoreFn, useCryptoStore } from '@/features/crypto/store/cryptoStoreHooks';
import { fetchCoinList, fetchOHLCData, fetchPriceHistory } from '@/features/crypto/services/cryptoApi';
import { ChartType, Coin, TimeRange } from '@/features/crypto/types/crypto';

export const useCryptoActions = () => {
  const {
    setCoinList,
    setSelectedCoin,
    setPriceHistory,
    setOHLCData,
    setTimeRange,
    setChartType,
    setLoadingCoins,
    setLoadingPrices,
    setError,
    clearError,
  } = useCryptoStoreFn();

  const { selectedCoin, timeRange, chartType } = useCryptoStore();

  const loadCoins = useCallback(async () => {
    setLoadingCoins(true);
    clearError();
    try {
      const coins = await fetchCoinList();
      setCoinList(coins);
    } catch (err) {
      setError('Failed to load coins');
    } finally {
      setLoadingCoins(false);
    }
  }, [setCoinList, setLoadingCoins, setError, clearError]);

  const loadChartData = useCallback(async (coinId: string, range: TimeRange, type: ChartType) => {
    setLoadingPrices(true);
    clearError();
    try {
      if (type === 'candlestick') {
        const ohlc = await fetchOHLCData(coinId, range);
        setOHLCData(ohlc);
      } else {
        const prices = await fetchPriceHistory(coinId, range);
        setPriceHistory(prices);
      }
    } catch (err) {
      setError('Failed to load chart data');
    } finally {
      setLoadingPrices(false);
    }
  }, [setPriceHistory, setOHLCData, setLoadingPrices, setError, clearError]);

  const selectCoin = useCallback((coin: Coin | null) => {
    setSelectedCoin(coin);
  }, [setSelectedCoin]);

  const changeTimeRange = useCallback((range: TimeRange) => {
    setTimeRange(range);
  }, [setTimeRange]);

  const changeChartType = useCallback((type: ChartType) => {
    setChartType(type);
  }, [setChartType]);

  useEffect(() => {
    if (selectedCoin) {
      loadChartData(selectedCoin.id, timeRange, chartType);
    }
  }, [selectedCoin, timeRange, chartType, loadChartData]);

  return {
    loadCoins,
    loadChartData,
    selectCoin,
    changeTimeRange,
    changeChartType,
  };
};
