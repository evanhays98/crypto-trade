import { ObservableStore } from '@/shared/globalStore/store/ObservableStore';
import { ChartType, Coin, OHLCPoint, PricePoint, TimeRange } from '@/features/crypto/types/crypto';

export class CryptoStore extends ObservableStore {
  coinList: Coin[] = [];
  selectedCoin: Coin | null = null;
  priceHistory: PricePoint[] = [];
  ohlcData: OHLCPoint[] = [];
  timeRange: TimeRange = '7d';
  chartType: ChartType = 'line';
  isLoadingCoins: boolean = false;
  isLoadingPrices: boolean = false;
  error: string | null = null;

  setCoinList(coins: Coin[]) {
    this.coinList = coins;
  }

  setSelectedCoin(coin: Coin | null) {
    this.selectedCoin = coin;
    this.priceHistory = [];
    this.ohlcData = [];
  }

  setPriceHistory(prices: PricePoint[]) {
    this.priceHistory = prices;
  }

  setOHLCData(data: OHLCPoint[]) {
    this.ohlcData = data;
  }

  setTimeRange(range: TimeRange) {
    this.timeRange = range;
  }

  setChartType(type: ChartType) {
    this.chartType = type;
  }

  setLoadingCoins(loading: boolean) {
    this.isLoadingCoins = loading;
  }

  setLoadingPrices(loading: boolean) {
    this.isLoadingPrices = loading;
  }

  setError(error: string | null) {
    this.error = error;
  }

  clearError() {
    this.error = null;
  }
}
