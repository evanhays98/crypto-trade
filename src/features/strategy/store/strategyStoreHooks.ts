import { createStore } from '@/shared/globalStore/store';
import { storesName } from '@/shared/globalStore/AppStoreConst';
import { StrategyStore } from './StrategyStore';

export const strategyStore = createStore(storesName.Strategy, new StrategyStore());

export const useStrategyStore = () => strategyStore.useReactiveStore();
export const useStrategyStoreFn = () => strategyStore.useStoreFn();
export const useStrategy = (keys: (keyof StrategyStore)[]) => strategyStore.useStore(keys);
