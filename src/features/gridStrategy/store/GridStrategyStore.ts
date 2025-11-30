import { ObservableStore } from '@/shared/globalStore/store/ObservableStore';
import { 
  GridConfig, 
  GridBacktestResult,
  GridMode,
  GRID_PRESETS,
} from '@/features/gridStrategy/types/gridTypes';
import { getFromDb, saveInDb } from '@/shared/utils/dbHelp';
import { v4 as uuidv4 } from 'uuid';

// ============= Grid Strategy Store =============

export class GridStrategyStore extends ObservableStore {
  // Grid configurations
  gridConfigs: GridConfig[] = [];
  activeGridId: string | null = null;
  
  // Backtest results (not persisted)
  backtestResults: Map<string, GridBacktestResult> = new Map();
  isBacktesting: boolean = false;

  // ============= Persistence =============

  static fromJson(json: any): GridStrategyStore {
    const store = new GridStrategyStore();
    store.gridConfigs = Array.isArray(json?.gridConfigs) ? json.gridConfigs : [];
    store.activeGridId = json?.activeGridId ?? null;
    return store;
  }

  toJson() {
    return {
      gridConfigs: this.gridConfigs,
      activeGridId: this.activeGridId,
    };
  }

  async loadDb(): Promise<GridStrategyStore | null> {
    const data = await getFromDb<any>(this.storeName);
    if (!data) return null;
    const dbStore = GridStrategyStore.fromJson(data);
    this.gridConfigs = dbStore.gridConfigs;
    this.activeGridId = dbStore.activeGridId;
    this.notify();
    return this;
  }

  async saveInDb() {
    await saveInDb({ tableName: this.storeName, data: this.toJson() });
  }

  // ============= Grid Management =============

  createGrid(
    name: string,
    upperPrice: number,
    lowerPrice: number,
    gridCount: number,
    mode: GridMode,
    totalInvestment: number,
    feePercent: number = 0.1,
  ): string {
    const id = uuidv4();
    const newGrid: GridConfig = {
      id,
      name,
      upperPrice,
      lowerPrice,
      gridCount,
      mode,
      totalInvestment,
      feePercent,
      enabled: true,
      createdAt: Date.now(),
    };
    this.gridConfigs = [...this.gridConfigs, newGrid];
    this.activeGridId = id;
    return id;
  }

  createGridFromPreset(
    presetId: string,
    currentPrice: number,
    investment: number,
    name?: string,
    feePercent: number = 0.1,
  ): string | null {
    const preset = GRID_PRESETS.find(p => p.id === presetId);
    if (!preset) return null;
    
    const halfRange = (preset.rangePercent / 100) * currentPrice / 2;
    
    return this.createGrid(
      name ?? `${preset.name} Grid`,
      currentPrice + halfRange,
      currentPrice - halfRange,
      preset.gridCount,
      preset.mode,
      investment,
      feePercent,
    );
  }

  deleteGrid(gridId: string): void {
    this.gridConfigs = this.gridConfigs.filter(g => g.id !== gridId);
    this.backtestResults.delete(gridId);
    if (this.activeGridId === gridId) {
      this.activeGridId = this.gridConfigs[0]?.id ?? null;
    }
  }

  setActiveGrid(gridId: string | null): void {
    this.activeGridId = gridId;
  }

  toggleGrid(gridId: string): void {
    this.gridConfigs = this.gridConfigs.map(g =>
      g.id === gridId ? { ...g, enabled: !g.enabled } : g
    );
  }

  // ============= Grid Updates =============

  updateGridName(gridId: string, name: string): void {
    this.gridConfigs = this.gridConfigs.map(g =>
      g.id === gridId ? { ...g, name } : g
    );
  }

  updateGridRange(gridId: string, upperPrice: number, lowerPrice: number): void {
    this.gridConfigs = this.gridConfigs.map(g =>
      g.id === gridId ? { ...g, upperPrice, lowerPrice } : g
    );
    // Clear cached backtest result
    this.backtestResults.delete(gridId);
  }

  updateGridCount(gridId: string, gridCount: number): void {
    this.gridConfigs = this.gridConfigs.map(g =>
      g.id === gridId ? { ...g, gridCount } : g
    );
    this.backtestResults.delete(gridId);
  }

  updateGridMode(gridId: string, mode: GridMode): void {
    this.gridConfigs = this.gridConfigs.map(g =>
      g.id === gridId ? { ...g, mode } : g
    );
    this.backtestResults.delete(gridId);
  }

  updateGridInvestment(gridId: string, totalInvestment: number): void {
    this.gridConfigs = this.gridConfigs.map(g =>
      g.id === gridId ? { ...g, totalInvestment } : g
    );
    this.backtestResults.delete(gridId);
  }

  updateGridFees(gridId: string, feePercent: number): void {
    this.gridConfigs = this.gridConfigs.map(g =>
      g.id === gridId ? { ...g, feePercent } : g
    );
    this.backtestResults.delete(gridId);
  }

  // ============= Backtest Results =============

  setBacktestResult(gridId: string, result: GridBacktestResult): void {
    this.backtestResults = new Map(this.backtestResults);
    this.backtestResults.set(gridId, result);
  }

  clearBacktestResult(gridId: string): void {
    this.backtestResults = new Map(this.backtestResults);
    this.backtestResults.delete(gridId);
  }

  setIsBacktesting(value: boolean): void {
    this.isBacktesting = value;
  }

  // ============= Getters =============

  getActiveGrid(): GridConfig | null {
    if (!this.activeGridId) return null;
    return this.gridConfigs.find(g => g.id === this.activeGridId) ?? null;
  }

  getBacktestResult(gridId: string): GridBacktestResult | undefined {
    return this.backtestResults.get(gridId);
  }
}
