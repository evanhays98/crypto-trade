import { useEffect, useState } from 'react';
import { useAppSettingsFn, useAppSettingsStore } from '@/shared/globalStore/appSettings/appSettingsStore';
import { useIndicatorStore, useIndicatorStoreFn } from '@/features/crypto/store/indicatorStoreHooks';
import { useCryptoStore, useCryptoStoreFn } from '@/features/crypto/store/cryptoStoreHooks';
import { useTradingStrategyStore, useTradingStrategyStoreFn } from '@/features/strategy/store/tradingStrategyStoreHooks';

export const useSaveAppSettings = () => {
  const appSettings = useAppSettingsStore();
  const { saveInDb: saveAppSettings, loadDb: loadAppSettings } = useAppSettingsFn();
  
  const indicatorStore = useIndicatorStore();
  const { saveInDb: saveIndicators, loadDb: loadIndicators } = useIndicatorStoreFn();
  
  const cryptoStore = useCryptoStore();
  const { saveInDb: saveCrypto, loadDb: loadCrypto } = useCryptoStoreFn();
  
  const strategyStore = useTradingStrategyStore();
  const { saveInDb: saveStrategies, loadDb: loadStrategies } = useTradingStrategyStoreFn();

  const [isLoaded, setIsLoaded] = useState(false);

  // Load all stores from IndexedDB on mount
  useEffect(() => {
    (async () => {
      await Promise.all([
        loadAppSettings(),
        loadIndicators(),
        loadCrypto(),
        loadStrategies(),
      ]);
      setIsLoaded(true);
    })();
  }, [loadAppSettings, loadIndicators, loadCrypto, loadStrategies]);

  // Save appSettings when it changes
  useEffect(() => {
    if (!isLoaded) return;
    (async () => {
      await saveAppSettings();
    })();
  }, [isLoaded, saveAppSettings, appSettings]);

  // Save indicators when they change
  useEffect(() => {
    if (!isLoaded) return;
    (async () => {
      await saveIndicators();
    })();
  }, [isLoaded, saveIndicators, indicatorStore.indicators]);

  // Save crypto settings when they change
  useEffect(() => {
    if (!isLoaded) return;
    (async () => {
      await saveCrypto();
    })();
  }, [isLoaded, saveCrypto, cryptoStore.selectedCoin, cryptoStore.candleInterval, cryptoStore.chartType, cryptoStore.timeRange]);

  // Save strategies when they change
  useEffect(() => {
    if (!isLoaded) return;
    (async () => {
      await saveStrategies();
    })();
  }, [isLoaded, saveStrategies, strategyStore.strategies, strategyStore.activeStrategyId]);

  return isLoaded;
};