import { createStore } from '@/shared/globalStore/store';
import { storesName } from '@/shared/globalStore/AppStoreConst';
import { CryptoStore } from './CryptoStore';

export const cryptoStore = createStore(storesName.Crypto, new CryptoStore());

export const useCryptoStore = () => cryptoStore.useReactiveStore();
export const useCryptoStoreFn = () => cryptoStore.useStoreFn();
export const useCrypto = (keys: (keyof CryptoStore)[]) => cryptoStore.useStore(keys);
