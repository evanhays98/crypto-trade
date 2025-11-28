import { createStore } from '@/shared/globalStore/store';
import { storesName } from '@/shared/globalStore/AppStoreConst';
import { IndicatorStore } from './IndicatorStore';

export const indicatorStore = createStore(storesName.IndicatorStore, new IndicatorStore());

export const useIndicatorStore = () => indicatorStore.useReactiveStore();
export const useIndicatorStoreFn = () => indicatorStore.useStoreFn();
