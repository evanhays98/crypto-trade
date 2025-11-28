import { ObservableStore } from '@/shared/globalStore/store/ObservableStore';
import { CandleInterval, ChartType, Coin, TimeRange } from '@/features/crypto/types/crypto';

export class CryptoStore extends ObservableStore {
  selectedCoin: Coin | null = null;
  timeRange: TimeRange = '7d';
  chartType: ChartType = 'candlestick';
  candleInterval: CandleInterval = '15m';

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
