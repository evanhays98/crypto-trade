import { ObservableStore } from '@/shared/globalStore/store/ObservableStore';
import { 
  CustomGridConfig, 
  CustomGridBacktestResult,
} from '@/features/gridStrategy/types/gridTypes';
import { getFromDb, saveInDb } from '@/shared/utils/dbHelp';
import { v4 as uuidv4 } from 'uuid';

// ============= Custom Grid Strategy Store =============

export class CustomGridStrategyStore extends ObservableStore {
  // Custom grid configurations
  customGridConfigs: CustomGridConfig[] = [];
  activeCustomGridId: string | null = null;
  
  // Backtest results (not persisted)
  customBacktestResults: Map<string, CustomGridBacktestResult> = new Map();
  isBacktesting: boolean = false;

  // ============= Persistence =============

  static fromJson(json: any): CustomGridStrategyStore {
    const store = new CustomGridStrategyStore();
    store.customGridConfigs = Array.isArray(json?.customGridConfigs) ? json.customGridConfigs : [];
    store.activeCustomGridId = json?.activeCustomGridId ?? null;
    return store;
  }

  toJson() {
    return {
      customGridConfigs: this.customGridConfigs,
      activeCustomGridId: this.activeCustomGridId,
    };
  }

  async loadDb(): Promise<CustomGridStrategyStore | null> {
    const data = await getFromDb<any>(this.storeName);
    if (!data) return null;
    const dbStore = CustomGridStrategyStore.fromJson(data);
    this.customGridConfigs = dbStore.customGridConfigs;
    this.activeCustomGridId = dbStore.activeCustomGridId;
    this.notify();
    return this;
  }

  async saveInDb() {
    await saveInDb({ tableName: this.storeName, data: this.toJson() });
  }

  // ============= Custom Grid Management =============

  createCustomGrid(
    name: string,
    gridSpacingPercent: number,
    stopAtPercent: number,
    totalInvestment: number,
    feePercent: number = 0.1,
    stopLossEnabled: boolean = false,
    stopLossPercent: number = 10,
  ): string {
    const id = uuidv4();
    const newGrid: CustomGridConfig = {
      id,
      name,
      gridSpacingPercent,
      stopAtPercent,
      totalInvestment,
      feePercent,
      stopLossEnabled,
      stopLossPercent,
      enabled: true,
      createdAt: Date.now(),
    };
    this.customGridConfigs = [...this.customGridConfigs, newGrid];
    this.activeCustomGridId = id;
    return id;
  }

  deleteCustomGrid(gridId: string): void {
    this.customGridConfigs = this.customGridConfigs.filter(g => g.id !== gridId);
    this.customBacktestResults.delete(gridId);
    if (this.activeCustomGridId === gridId) {
      this.activeCustomGridId = this.customGridConfigs[0]?.id ?? null;
    }
  }

  setActiveCustomGrid(gridId: string | null): void {
    this.activeCustomGridId = gridId;
  }

  toggleCustomGrid(gridId: string): void {
    this.customGridConfigs = this.customGridConfigs.map(g =>
      g.id === gridId ? { ...g, enabled: !g.enabled } : g
    );
  }

  // ============= Custom Grid Updates =============

  updateCustomGridName(gridId: string, name: string): void {
    this.customGridConfigs = this.customGridConfigs.map(g =>
      g.id === gridId ? { ...g, name } : g
    );
  }

  updateCustomGridSpacing(gridId: string, gridSpacingPercent: number): void {
    this.customGridConfigs = this.customGridConfigs.map(g =>
      g.id === gridId ? { ...g, gridSpacingPercent } : g
    );
    this.customBacktestResults.delete(gridId);
  }

  updateCustomGridStopAt(gridId: string, stopAtPercent: number): void {
    this.customGridConfigs = this.customGridConfigs.map(g =>
      g.id === gridId ? { ...g, stopAtPercent } : g
    );
    this.customBacktestResults.delete(gridId);
  }

  updateCustomGridInvestment(gridId: string, totalInvestment: number): void {
    this.customGridConfigs = this.customGridConfigs.map(g =>
      g.id === gridId ? { ...g, totalInvestment } : g
    );
    this.customBacktestResults.delete(gridId);
  }

  updateCustomGridFees(gridId: string, feePercent: number): void {
    this.customGridConfigs = this.customGridConfigs.map(g =>
      g.id === gridId ? { ...g, feePercent } : g
    );
    this.customBacktestResults.delete(gridId);
  }

  updateCustomGridStopLoss(gridId: string, stopLossEnabled: boolean, stopLossPercent: number): void {
    this.customGridConfigs = this.customGridConfigs.map(g =>
      g.id === gridId ? { ...g, stopLossEnabled, stopLossPercent } : g
    );
    this.customBacktestResults.delete(gridId);
  }

  // ============= Backtest Results =============

  setCustomBacktestResult(gridId: string, result: CustomGridBacktestResult): void {
    this.customBacktestResults = new Map(this.customBacktestResults);
    this.customBacktestResults.set(gridId, result);
  }

  clearCustomBacktestResult(gridId: string): void {
    this.customBacktestResults = new Map(this.customBacktestResults);
    this.customBacktestResults.delete(gridId);
  }

  setIsBacktesting(value: boolean): void {
    this.isBacktesting = value;
  }

  // ============= Getters =============

  getActiveCustomGrid(): CustomGridConfig | null {
    if (!this.activeCustomGridId) return null;
    return this.customGridConfigs.find(g => g.id === this.activeCustomGridId) ?? null;
  }

  getCustomBacktestResult(gridId: string): CustomGridBacktestResult | undefined {
    return this.customBacktestResults.get(gridId);
  }
}
