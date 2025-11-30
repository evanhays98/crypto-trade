import { createStore } from '@/shared/globalStore/store';
import { storesName } from '@/shared/globalStore/AppStoreConst';
import { GridStrategyStore } from './GridStrategyStore';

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
