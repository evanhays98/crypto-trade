import { ObservableStore } from '@/shared/globalStore/store/ObservableStore';
import { createStore } from '@/shared/globalStore/store';
import { storesName } from '@/shared/globalStore/AppStoreConst';
import { BinanceInterval } from '@/features/crypto/types/crypto';

// ============= Types =============

export type SignalType = 'buy' | 'sell';

export interface RunnerSignal {
  id: string;
  runnerId: string;  // Which running strategy produced this signal
  strategyId: string;
  strategyName: string;
  coinSymbol: string;
  interval: BinanceInterval;
  type: SignalType;
  timestamp: number;
  price: number;
  candleTimestamp: number;
  dismissed: boolean;
}

// Individual running strategy configuration
export interface RunningStrategy {
  id: string;
  strategyId: string;
  coinSymbol: string;
  interval: BinanceInterval;
  isRunning: boolean;
  currentPosition: 'none' | 'long' | 'short';
  entryPrice: number | null;
  entryTimestamp: number | null;
  lastRefetchTime: number | null;
  nextRefetchTime: number | null;
  lastCheckedCandleTimestamp: number | null;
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
  // Multiple running strategies
  runningStrategies: RunningStrategy[] = [];
  
  // All signals from all running strategies
  signals: RunnerSignal[] = [];
  
  // Selected runner for expanded view (null = grid view)
  selectedRunnerId: string | null = null;

  // ============= Running Strategy Management =============

  addRunningStrategy(strategyId: string, coinSymbol: string, interval: BinanceInterval): string {
    const id = `runner-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const newRunner: RunningStrategy = {
      id,
      strategyId,
      coinSymbol,
      interval,
      isRunning: false,
      currentPosition: 'none',
      entryPrice: null,
      entryTimestamp: null,
      lastRefetchTime: null,
      nextRefetchTime: null,
      lastCheckedCandleTimestamp: null,
    };
    this.runningStrategies = [...this.runningStrategies, newRunner];
    return id;
  }

  removeRunningStrategy(runnerId: string): void {
    this.runningStrategies = this.runningStrategies.filter(r => r.id !== runnerId);
    // Also remove signals from this runner
    this.signals = this.signals.filter(s => s.runnerId !== runnerId);
    // Clear selection if this was selected
    if (this.selectedRunnerId === runnerId) {
      this.selectedRunnerId = null;
    }
  }

  updateRunningStrategy(runnerId: string, updates: Partial<RunningStrategy>): void {
    this.runningStrategies = this.runningStrategies.map(r =>
      r.id === runnerId ? { ...r, ...updates } : r
    );
  }

  // ============= Runner Control =============

  startRunner(runnerId: string): void {
    const runner = this.runningStrategies.find(r => r.id === runnerId);
    if (runner) {
      this.updateRunningStrategy(runnerId, {
        isRunning: true,
        nextRefetchTime: this.calculateNextRefetchTime(runner.interval),
      });
    }
  }

  stopRunner(runnerId: string): void {
    this.updateRunningStrategy(runnerId, {
      isRunning: false,
      nextRefetchTime: null,
    });
  }

  startAllRunners(): void {
    this.runningStrategies = this.runningStrategies.map(r => ({
      ...r,
      isRunning: true,
      nextRefetchTime: this.calculateNextRefetchTime(r.interval),
    }));
  }

  stopAllRunners(): void {
    this.runningStrategies = this.runningStrategies.map(r => ({
      ...r,
      isRunning: false,
      nextRefetchTime: null,
    }));
  }

  // ============= Selection =============

  setSelectedRunner(runnerId: string | null): void {
    this.selectedRunnerId = runnerId;
  }

  // ============= Position Management =============

  setPosition(runnerId: string, position: 'none' | 'long' | 'short', price: number | null, timestamp: number | null): void {
    this.updateRunningStrategy(runnerId, {
      currentPosition: position,
      entryPrice: price,
      entryTimestamp: timestamp,
    });
  }

  resetPosition(runnerId: string): void {
    this.setPosition(runnerId, 'none', null, null);
  }

  // ============= Signal Management =============

  addSignal(signal: Omit<RunnerSignal, 'id' | 'dismissed'>): void {
    const newSignal: RunnerSignal = {
      ...signal,
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      dismissed: false,
    };
    this.signals = [newSignal, ...this.signals].slice(0, 200); // Keep last 200 signals
  }

  dismissSignal(signalId: string): void {
    this.signals = this.signals.map(s => 
      s.id === signalId ? { ...s, dismissed: true } : s
    );
  }

  clearSignals(): void {
    this.signals = [];
  }

  clearRunnerSignals(runnerId: string): void {
    this.signals = this.signals.filter(s => s.runnerId !== runnerId);
  }

  // ============= Refetch Time Management =============

  calculateNextRefetchTime(interval: BinanceInterval): number {
    const intervalMs = INTERVAL_MS[interval];
    const now = Date.now();
    const currentCandleStart = Math.floor(now / intervalMs) * intervalMs;
    const nextCandleStart = currentCandleStart + intervalMs;
    const refetchTime = nextCandleStart - 5000; // 5 seconds before
    return refetchTime > now ? refetchTime : nextCandleStart + intervalMs - 5000;
  }

  setLastRefetchTime(runnerId: string, time: number): void {
    const runner = this.runningStrategies.find(r => r.id === runnerId);
    if (runner) {
      this.updateRunningStrategy(runnerId, {
        lastRefetchTime: time,
        nextRefetchTime: runner.isRunning ? this.calculateNextRefetchTime(runner.interval) : null,
      });
    }
  }

  setLastCheckedCandle(runnerId: string, timestamp: number | null): void {
    this.updateRunningStrategy(runnerId, {
      lastCheckedCandleTimestamp: timestamp,
    });
  }

  // ============= Computed Getters =============

  getActiveSignals(): RunnerSignal[] {
    return this.signals.filter(s => !s.dismissed);
  }

  getRunnerSignals(runnerId: string): RunnerSignal[] {
    return this.signals.filter(s => s.runnerId === runnerId);
  }

  getRunningCount(): number {
    return this.runningStrategies.filter(r => r.isRunning).length;
  }

  getRunner(runnerId: string): RunningStrategy | undefined {
    return this.runningStrategies.find(r => r.id === runnerId);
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
