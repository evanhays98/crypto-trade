import { ObservableStore } from '@/shared/globalStore/store/ObservableStore';
import {
  SignalGridConfig,
  SignalGridBacktestResult,
  defaultSignalGridConfig,
} from '@/features/signalGridStrategy/types/signalGridTypes';
import { getFromDb, saveInDb } from '@/shared/utils/dbHelp';
import { v4 as uuidv4 } from 'uuid';

// ============= Signal Grid Strategy Store =============

export class SignalGridStrategyStore extends ObservableStore {
  // Strategy configurations
  configs: SignalGridConfig[] = [];
  activeConfigId: string | null = null;

  // Backtest results (not persisted)
  backtestResults: Map<string, SignalGridBacktestResult> = new Map();
  isBacktesting: boolean = false;

  // ============= Persistence =============

  static fromJson(json: any): SignalGridStrategyStore {
    const store = new SignalGridStrategyStore();
    store.configs = Array.isArray(json?.configs) ? json.configs : [];
    store.activeConfigId = json?.activeConfigId ?? null;
    return store;
  }

  toJson() {
    return {
      configs: this.configs,
      activeConfigId: this.activeConfigId,
    };
  }

  async loadDb(): Promise<SignalGridStrategyStore | null> {
    const data = await getFromDb<any>(this.storeName);
    if (!data) return null;
    const dbStore = SignalGridStrategyStore.fromJson(data);
    this.configs = dbStore.configs;
    this.activeConfigId = dbStore.activeConfigId;
    this.notify();
    return this;
  }

  async saveInDb() {
    await saveInDb({ tableName: this.storeName, data: this.toJson() });
  }

  // ============= Config Management =============

  createConfig(
    name: string,
    coinId: string,
    amountPerTrade: number,
    takeProfitPercent: number,
    stopLossPercent: number,
    minSpacingPercent: number,
    supertrendPeriod: number = 10,
    supertrendMultiplier: number = 3,
    feePercent: number = 0.1
  ): string {
    const id = uuidv4();
    const newConfig: SignalGridConfig = {
      id,
      name,
      coinId,
      amountPerTrade,
      takeProfitPercent,
      stopLossPercent,
      minSpacingPercent,
      signalMode: 'supertrend',
      supertrendPeriod,
      supertrendMultiplier,
      feePercent,
      enabled: true,
      createdAt: Date.now(),
    };
    this.configs = [...this.configs, newConfig];
    this.activeConfigId = id;
    return id;
  }

  createDefaultConfig(coinId: string = 'bitcoin'): string {
    return this.createConfig(
      defaultSignalGridConfig.name,
      coinId,
      defaultSignalGridConfig.amountPerTrade,
      defaultSignalGridConfig.takeProfitPercent,
      defaultSignalGridConfig.stopLossPercent,
      defaultSignalGridConfig.minSpacingPercent,
      defaultSignalGridConfig.supertrendPeriod,
      defaultSignalGridConfig.supertrendMultiplier,
      defaultSignalGridConfig.feePercent
    );
  }

  deleteConfig(configId: string): void {
    this.configs = this.configs.filter((c) => c.id !== configId);
    this.backtestResults.delete(configId);
    if (this.activeConfigId === configId) {
      this.activeConfigId = this.configs[0]?.id ?? null;
    }
  }

  setActiveConfig(configId: string | null): void {
    this.activeConfigId = configId;
  }

  toggleConfig(configId: string): void {
    this.configs = this.configs.map((c) =>
      c.id === configId ? { ...c, enabled: !c.enabled } : c
    );
  }

  // ============= Config Updates =============

  updateConfigName(configId: string, name: string): void {
    this.configs = this.configs.map((c) =>
      c.id === configId ? { ...c, name } : c
    );
  }

  updateConfigCoin(configId: string, coinId: string): void {
    this.configs = this.configs.map((c) =>
      c.id === configId ? { ...c, coinId } : c
    );
    this.backtestResults.delete(configId);
  }

  updateAmountPerTrade(configId: string, amountPerTrade: number): void {
    this.configs = this.configs.map((c) =>
      c.id === configId ? { ...c, amountPerTrade } : c
    );
    this.backtestResults.delete(configId);
  }

  updateTakeProfitPercent(configId: string, takeProfitPercent: number): void {
    this.configs = this.configs.map((c) =>
      c.id === configId ? { ...c, takeProfitPercent } : c
    );
    this.backtestResults.delete(configId);
  }

  updateStopLossPercent(configId: string, stopLossPercent: number): void {
    this.configs = this.configs.map((c) =>
      c.id === configId ? { ...c, stopLossPercent } : c
    );
    this.backtestResults.delete(configId);
  }

  updateMinSpacingPercent(configId: string, minSpacingPercent: number): void {
    this.configs = this.configs.map((c) =>
      c.id === configId ? { ...c, minSpacingPercent } : c
    );
    this.backtestResults.delete(configId);
  }

  updateSupertrendPeriod(configId: string, supertrendPeriod: number): void {
    this.configs = this.configs.map((c) =>
      c.id === configId ? { ...c, supertrendPeriod } : c
    );
    this.backtestResults.delete(configId);
  }

  updateSupertrendMultiplier(configId: string, supertrendMultiplier: number): void {
    this.configs = this.configs.map((c) =>
      c.id === configId ? { ...c, supertrendMultiplier } : c
    );
    this.backtestResults.delete(configId);
  }

  updateFeePercent(configId: string, feePercent: number): void {
    this.configs = this.configs.map((c) =>
      c.id === configId ? { ...c, feePercent } : c
    );
    this.backtestResults.delete(configId);
  }

  // ============= Backtest Results =============

  setBacktestResult(configId: string, result: SignalGridBacktestResult): void {
    this.backtestResults = new Map(this.backtestResults);
    this.backtestResults.set(configId, result);
  }

  clearBacktestResult(configId: string): void {
    this.backtestResults = new Map(this.backtestResults);
    this.backtestResults.delete(configId);
  }

  setIsBacktesting(value: boolean): void {
    this.isBacktesting = value;
  }

  // ============= Getters =============

  getActiveConfig(): SignalGridConfig | null {
    if (!this.activeConfigId) return null;
    return this.configs.find((c) => c.id === this.activeConfigId) ?? null;
  }

  getBacktestResult(configId: string): SignalGridBacktestResult | undefined {
    return this.backtestResults.get(configId);
  }
}
