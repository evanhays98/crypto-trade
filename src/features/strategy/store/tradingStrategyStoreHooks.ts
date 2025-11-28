import { createStore } from '@/shared/globalStore/store';
import { storesName } from '@/shared/globalStore/AppStoreConst';
import { TradingStrategyStore } from './TradingStrategyStore';

export const tradingStrategyStore = createStore(
  storesName.TradingStrategy,
  new TradingStrategyStore()
);

export const useTradingStrategyStore = () => tradingStrategyStore.useReactiveStore();
export const useTradingStrategyStoreFn = () => tradingStrategyStore.useStoreFn();
export const useTradingStrategySelector = <T>(
  selector: (store: TradingStrategyStore) => T,
  deps?: unknown[]
) => tradingStrategyStore.useSelectorStore(selector, deps);
