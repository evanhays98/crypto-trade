import { ObservableStore } from '@/shared/globalStore/store/ObservableStore';
import { CandleInterval, ChartType, Coin, TimeRange } from '@/features/crypto/types/crypto';
import { getFromDb, saveInDb } from '@/shared/utils/dbHelp';

export class CryptoStore extends ObservableStore {
  selectedCoin: Coin | null = null;
  timeRange: TimeRange = '7d';
  chartType: ChartType = 'candlestick';
  candleInterval: CandleInterval = '15m';

  // ============= Persistence =============

  static fromJson(json: any): CryptoStore {
    const store = new CryptoStore();
    store.selectedCoin = json?.selectedCoin ?? null;
    store.timeRange = json?.timeRange ?? '7d';
    store.chartType = json?.chartType ?? 'candlestick';
    store.candleInterval = json?.candleInterval ?? '15m';
    return store;
  }

  toJson() {
    return {
      selectedCoin: this.selectedCoin,
      timeRange: this.timeRange,
      chartType: this.chartType,
      candleInterval: this.candleInterval,
    };
  }

  async loadDb(): Promise<CryptoStore | null> {
    const data = await getFromDb<any>(this.storeName);
    if (!data) return null;
    const dbStore = CryptoStore.fromJson(data);
    this.selectedCoin = dbStore.selectedCoin;
    this.timeRange = dbStore.timeRange;
    this.chartType = dbStore.chartType;
    this.candleInterval = dbStore.candleInterval;
    this.notify();
    return this;
  }

  async saveInDb() {
    await saveInDb({ tableName: this.storeName, data: this.toJson() });
  }

  // ============= Setters =============

  setSelectedCoin(coin: Coin | null) {
    this.selectedCoin = coin;
  }

  setTimeRange(range: TimeRange) {
    this.timeRange = range;
  }

  setChartType(type: ChartType) {
    this.chartType = type;
  }

  setCandleInterval(interval: CandleInterval) {
    this.candleInterval = interval;
  }
}
