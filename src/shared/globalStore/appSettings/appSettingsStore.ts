import { createStore } from '@/shared/globalStore/store';
import { storesName } from '@/shared/globalStore/AppStoreConst';
import { AppSettings } from '@/shared/globalStore/appSettings/appSettings';

export const appSettingsStore = createStore(storesName.AppSettings, new AppSettings());

// Hook: subscribe to the entire store reactively
export const useAppSettingsStore = () => appSettingsStore.useReactiveStore();
// Hook: access store methods (auto-bound)
export const useAppSettingsFn = () => appSettingsStore.useStoreFn();

// Hook: subscribe to specific fields by key
export const useAppSettings = (keys: (keyof AppSettings)[]) => appSettingsStore.useStore(keys);