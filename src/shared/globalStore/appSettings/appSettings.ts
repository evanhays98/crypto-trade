import { ObservableStore } from '@/shared/globalStore/store/ObservableStore';
import { getFromDb, saveInDb } from '@/shared/utils/dbHelp';

export class AppSettings extends ObservableStore {
  coingeckoApi: string = '';

  static fromJson(json: any) {
    const settings = new AppSettings();
    settings.coingeckoApi = json.coingeckoApi ?? '';
    return settings;
  }

  async loadDb(): Promise<AppSettings | null> {
    const data = await getFromDb<any>(this.storeName);
    if (!data) return null;
    const dbAppSettings = AppSettings.fromJson(data);
    this.coingeckoApi = dbAppSettings.coingeckoApi;
    this.notify();
    return this;
  }

  setOpenaiApiKey(coingeckoApi: string) {
    this.coingeckoApi = coingeckoApi;
  }

  toJson() {
    return {
      coingeckoApi: this.coingeckoApi,
    };
  }

  async saveInDb() {
    await saveInDb({ tableName: this.storeName, data: this.toJson() });
  }
}
