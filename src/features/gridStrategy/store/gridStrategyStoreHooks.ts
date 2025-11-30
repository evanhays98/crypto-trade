import { createStore } from '@/shared/globalStore/store';
import { storesName } from '@/shared/globalStore/AppStoreConst';
import { GridStrategyStore } from './GridStrategyStore';
import { CustomGridStrategyStore } from './CustomGridStrategyStore';

// Standard Grid Store
export const gridStrategyStore = createStore(
  storesName.GridStrategy,
  new GridStrategyStore()
);

export const useGridStrategyStore = () => gridStrategyStore.useReactiveStore();
export const useGridStrategyStoreFn = () => gridStrategyStore.useStoreFn();
export const useGridStrategySelector = <T>(
  selector: (store: GridStrategyStore) => T,
  deps?: unknown[]
) => gridStrategyStore.useSelectorStore(selector, deps);

// Custom Grid Store
export const customGridStrategyStore = createStore(
  storesName.CustomGridStrategy,
  new CustomGridStrategyStore()
);

export const useCustomGridStrategyStore = () => customGridStrategyStore.useReactiveStore();
export const useCustomGridStrategyStoreFn = () => customGridStrategyStore.useStoreFn();
export const useCustomGridStrategySelector = <T>(
  selector: (store: CustomGridStrategyStore) => T,
  deps?: unknown[]
) => customGridStrategyStore.useSelectorStore(selector, deps);
