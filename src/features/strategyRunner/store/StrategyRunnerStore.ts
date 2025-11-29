import { ObservableStore } from '@/shared/globalStore/store/ObservableStore';
import { createStore } from '@/shared/globalStore/store';
import { storesName } from '@/shared/globalStore/AppStoreConst';
import { BinanceInterval } from '@/features/crypto/types/crypto';
import { Strategy } from '@/features/strategy/types/strategyTypes';

// ============= Types =============

export type SignalType = 'buy' | 'sell';

export interface RunnerSignal {
  id: string;
  strategyId: string;
  strategyName: string;
  type: SignalType;
  timestamp: number;
  price: number;
  candleTimestamp: number;
  dismissed: boolean;
}

export interface RunnerState {
  isRunning: boolean;
  selectedStrategyId: string | null;
  selectedCoin: string | null;
  selectedInterval: BinanceInterval;
  signals: RunnerSignal[];
  lastRefetchTime: number | null;
  nextRefetchTime: number | null;
  currentPosition: 'none' | 'long' | 'short';
  entryPrice: number | null;
  entryTimestamp: number | null;
}

// ============= Interval to milliseconds mapping =============

export const INTERVAL_MS: Record<BinanceInterval, number> = {
  '1m': 60 * 1000,
  '5m': 5 * 60 * 1000,
  '15m': 15 * 60 * 1000,
  '30m': 30 * 60 * 1000,
  '1h': 60 * 60 * 1000,
  '4h': 4 * 60 * 60 * 1000,
  '1d': 24 * 60 * 60 * 1000,
  '1w': 7 * 24 * 60 * 60 * 1000,
};

// ============= Strategy Runner Store =============

export class StrategyRunnerStore extends ObservableStore {
  isRunning: boolean = false;
  selectedStrategyId: string | null = null;
  selectedCoin: string | null = 'BTC';
  selectedInterval: BinanceInterval = '15m';
  signals: RunnerSignal[] = [];
  lastRefetchTime: number | null = null;
  nextRefetchTime: number | null = null;
  currentPosition: 'none' | 'long' | 'short' = 'none';
  entryPrice: number | null = null;
  entryTimestamp: number | null = null;

  // ============= Runner Control =============

  startRunner(): void {
    this.isRunning = true;
    this.updateNextRefetchTime();
  }

  stopRunner(): void {
    this.isRunning = false;
    this.nextRefetchTime = null;
  }

  // ============= Selection Methods =============

  setSelectedStrategy(strategyId: string | null): void {
    this.selectedStrategyId = strategyId;
    // Reset position when changing strategy
    this.resetPosition();
  }

  setSelectedCoin(coin: string): void {
    this.selectedCoin = coin;
    // Reset position when changing coin
    this.resetPosition();
  }

  setSelectedInterval(interval: BinanceInterval): void {
    this.selectedInterval = interval;
    this.updateNextRefetchTime();
    // Reset position when changing interval
    this.resetPosition();
  }

  // ============= Position Management =============

  resetPosition(): void {
    this.currentPosition = 'none';
    this.entryPrice = null;
    this.entryTimestamp = null;
  }

  setPosition(position: 'none' | 'long' | 'short', price: number | null, timestamp: number | null): void {
    this.currentPosition = position;
    this.entryPrice = price;
    this.entryTimestamp = timestamp;
  }

  // ============= Signal Management =============

  addSignal(signal: Omit<RunnerSignal, 'id' | 'dismissed'>): void {
    const newSignal: RunnerSignal = {
      ...signal,
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      dismissed: false,
    };
    this.signals = [newSignal, ...this.signals].slice(0, 100); // Keep last 100 signals
  }

  dismissSignal(signalId: string): void {
    this.signals = this.signals.map(s => 
      s.id === signalId ? { ...s, dismissed: true } : s
    );
  }

  clearSignals(): void {
    this.signals = [];
  }

  // ============= Refetch Time Management =============

  updateNextRefetchTime(): void {
    if (!this.isRunning) {
      this.nextRefetchTime = null;
      return;
    }

    const intervalMs = INTERVAL_MS[this.selectedInterval];
    const now = Date.now();
    
    // Calculate the current candle start time
    const currentCandleStart = Math.floor(now / intervalMs) * intervalMs;
    
    // Next candle starts at currentCandleStart + intervalMs
    // We want to refetch 5 seconds before that
    const nextCandleStart = currentCandleStart + intervalMs;
    const refetchTime = nextCandleStart - 5000; // 5 seconds before

    // If refetch time is in the past (less than now), calculate for next candle
    this.nextRefetchTime = refetchTime > now ? refetchTime : nextCandleStart + intervalMs - 5000;
  }

  setLastRefetchTime(time: number): void {
    this.lastRefetchTime = time;
    this.updateNextRefetchTime();
  }

  // ============= Computed Getters =============

  getActiveSignals(): RunnerSignal[] {
    return this.signals.filter(s => !s.dismissed);
  }

  getTimeUntilRefetch(): number | null {
    if (!this.nextRefetchTime) return null;
    return Math.max(0, this.nextRefetchTime - Date.now());
  }
}

// ============= Create Store Instance =============

export const strategyRunnerStore = createStore(
  storesName.StrategyRunner,
  new StrategyRunnerStore()
);

// ============= Hook Exports =============

export const useStrategyRunnerStore = () => strategyRunnerStore.useReactiveStore();
export const useStrategyRunnerStoreFn = () => strategyRunnerStore.useStoreFn();
export const useStrategyRunnerSelector = <T>(selector: (store: StrategyRunnerStore) => T, deps?: any[]) =>
  strategyRunnerStore.useSelectorStore(selector, deps);
