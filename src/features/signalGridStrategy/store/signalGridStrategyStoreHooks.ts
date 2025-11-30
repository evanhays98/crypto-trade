import { createStore } from '@/shared/globalStore/store';
import { storesName } from '@/shared/globalStore/AppStoreConst';
import { SignalGridStrategyStore } from './SignalGridStrategyStore';

// Signal Grid Store
export const signalGridStrategyStore = createStore(
  storesName.SignalGridStrategy,
  new SignalGridStrategyStore()
);

export const useSignalGridStrategyStore = () => signalGridStrategyStore.useReactiveStore();
export const useSignalGridStrategyStoreFn = () => signalGridStrategyStore.useStoreFn();
export const useSignalGridStrategySelector = <T>(
  selector: (store: SignalGridStrategyStore) => T,
  deps?: unknown[]
) => signalGridStrategyStore.useSelectorStore(selector, deps);
