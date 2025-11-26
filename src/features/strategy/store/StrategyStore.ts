import { v4 as uuid } from 'uuid';
import {
  BacktestConfig,
  BacktestResults,
  ConditionGroup,
  DEFAULT_BACKTEST_CONFIG,
  DEFAULT_INDICATOR_PARAMS,
  DEFAULT_RISK_MANAGEMENT,
  IndicatorConfig,
  IndicatorType,
  PresetStrategyId,
  RiskManagement,
  Strategy,
} from '@/features/strategy/types/strategy';
import { ObservableStore } from '@/shared/globalStore/store/ObservableStore';

const createDefaultIndicators = (): IndicatorConfig[] => [
  { type: 'RSI', enabled: true, params: { ...DEFAULT_INDICATOR_PARAMS.RSI } },
  { type: 'MACD', enabled: false, params: { ...DEFAULT_INDICATOR_PARAMS.MACD } },
  { type: 'SMA', enabled: true, params: { ...DEFAULT_INDICATOR_PARAMS.SMA } },
  { type: 'EMA', enabled: false, params: { ...DEFAULT_INDICATOR_PARAMS.EMA } },
  { type: 'BollingerBands', enabled: false, params: { ...DEFAULT_INDICATOR_PARAMS.BollingerBands } },
  { type: 'Stochastic', enabled: false, params: { ...DEFAULT_INDICATOR_PARAMS.Stochastic } },
  { type: 'ATR', enabled: false, params: { ...DEFAULT_INDICATOR_PARAMS.ATR } },
];

const createDefaultStrategy = (): Strategy => ({
  id: uuid(),
  name: 'Custom Strategy',
  indicators: createDefaultIndicators(),
  buyConditions: {
    logic: 'AND',
    conditions: [
      { id: uuid(), source: 'RSI', operator: 'lessThan', target: 'value', targetValue: 30, enabled: true },
    ],
  },
  sellConditions: {
    logic: 'OR',
    conditions: [
      { id: uuid(), source: 'RSI', operator: 'greaterThan', target: 'value', targetValue: 70, enabled: true },
    ],
  },
  riskManagement: { ...DEFAULT_RISK_MANAGEMENT },
});

export class StrategyStore extends ObservableStore {
  // Current strategy configuration
  strategy: Strategy = createDefaultStrategy();
  
  // Backtest configuration
  backtestConfig: BacktestConfig = { ...DEFAULT_BACKTEST_CONFIG };
  
  // Backtest results (null when not calculated yet)
  backtestResults: BacktestResults | null = null;
  
  // UI state
  isCalculating: boolean = false;
  isPanelOpen: boolean = true;
  selectedPreset: PresetStrategyId = 'custom';

  // ============ STRATEGY ACTIONS ============

  setStrategy(strategy: Strategy) {
    this.strategy = strategy;
    this.backtestResults = null;
  }

  setStrategyName(name: string) {
    this.strategy = { ...this.strategy, name };
  }

  // ============ INDICATOR ACTIONS ============

  toggleIndicator(type: IndicatorType) {
    this.strategy = {
      ...this.strategy,
      indicators: this.strategy.indicators.map((ind) =>
        ind.type === type ? { ...ind, enabled: !ind.enabled } : ind
      ),
    };
    this.backtestResults = null;
  }

  updateIndicatorParams(type: IndicatorType, params: Partial<IndicatorConfig['params']>) {
    this.strategy = {
      ...this.strategy,
      indicators: this.strategy.indicators.map((ind) =>
        ind.type === type ? { ...ind, params: { ...ind.params, ...params } } : ind
      ),
    };
    this.backtestResults = null;
  }

  // ============ CONDITION ACTIONS ============

  setBuyConditions(conditions: ConditionGroup) {
    this.strategy = { ...this.strategy, buyConditions: conditions };
    this.backtestResults = null;
  }

  setSellConditions(conditions: ConditionGroup) {
    this.strategy = { ...this.strategy, sellConditions: conditions };
    this.backtestResults = null;
  }

  setBuyConditionLogic(logic: 'AND' | 'OR') {
    this.strategy = {
      ...this.strategy,
      buyConditions: { ...this.strategy.buyConditions, logic },
    };
    this.backtestResults = null;
  }

  setSellConditionLogic(logic: 'AND' | 'OR') {
    this.strategy = {
      ...this.strategy,
      sellConditions: { ...this.strategy.sellConditions, logic },
    };
    this.backtestResults = null;
  }

  addBuyCondition(source: string, operator: string, target: string, targetValue?: number) {
    const newCondition = {
      id: uuid(),
      source: source as any,
      operator: operator as any,
      target: target as any,
      targetValue,
      enabled: true,
    };
    this.strategy = {
      ...this.strategy,
      buyConditions: {
        ...this.strategy.buyConditions,
        conditions: [...this.strategy.buyConditions.conditions, newCondition],
      },
    };
    this.backtestResults = null;
  }

  addSellCondition(source: string, operator: string, target: string, targetValue?: number) {
    const newCondition = {
      id: uuid(),
      source: source as any,
      operator: operator as any,
      target: target as any,
      targetValue,
      enabled: true,
    };
    this.strategy = {
      ...this.strategy,
      sellConditions: {
        ...this.strategy.sellConditions,
        conditions: [...this.strategy.sellConditions.conditions, newCondition],
      },
    };
    this.backtestResults = null;
  }

  removeBuyCondition(conditionId: string) {
    this.strategy = {
      ...this.strategy,
      buyConditions: {
        ...this.strategy.buyConditions,
        conditions: this.strategy.buyConditions.conditions.filter((c) => c.id !== conditionId),
      },
    };
    this.backtestResults = null;
  }

  removeSellCondition(conditionId: string) {
    this.strategy = {
      ...this.strategy,
      sellConditions: {
        ...this.strategy.sellConditions,
        conditions: this.strategy.sellConditions.conditions.filter((c) => c.id !== conditionId),
      },
    };
    this.backtestResults = null;
  }

  toggleBuyCondition(conditionId: string) {
    this.strategy = {
      ...this.strategy,
      buyConditions: {
        ...this.strategy.buyConditions,
        conditions: this.strategy.buyConditions.conditions.map((c) =>
          c.id === conditionId ? { ...c, enabled: !c.enabled } : c
        ),
      },
    };
    this.backtestResults = null;
  }

  toggleSellCondition(conditionId: string) {
    this.strategy = {
      ...this.strategy,
      sellConditions: {
        ...this.strategy.sellConditions,
        conditions: this.strategy.sellConditions.conditions.map((c) =>
          c.id === conditionId ? { ...c, enabled: !c.enabled } : c
        ),
      },
    };
    this.backtestResults = null;
  }

  updateBuyConditionValue(conditionId: string, targetValue: number) {
    this.strategy = {
      ...this.strategy,
      buyConditions: {
        ...this.strategy.buyConditions,
        conditions: this.strategy.buyConditions.conditions.map((c) =>
          c.id === conditionId ? { ...c, targetValue } : c
        ),
      },
    };
    this.backtestResults = null;
  }

  updateSellConditionValue(conditionId: string, targetValue: number) {
    this.strategy = {
      ...this.strategy,
      sellConditions: {
        ...this.strategy.sellConditions,
        conditions: this.strategy.sellConditions.conditions.map((c) =>
          c.id === conditionId ? { ...c, targetValue } : c
        ),
      },
    };
    this.backtestResults = null;
  }

  // ============ RISK MANAGEMENT ACTIONS ============

  setRiskManagement(riskManagement: Partial<RiskManagement>) {
    this.strategy = {
      ...this.strategy,
      riskManagement: { ...this.strategy.riskManagement, ...riskManagement },
    };
    this.backtestResults = null;
  }

  // ============ BACKTEST ACTIONS ============

  setBacktestConfig(config: Partial<BacktestConfig>) {
    this.backtestConfig = { ...this.backtestConfig, ...config };
    this.backtestResults = null;
  }

  setBacktestResults(results: BacktestResults | null) {
    this.backtestResults = results;
  }

  setIsCalculating(isCalculating: boolean) {
    this.isCalculating = isCalculating;
  }

  // ============ UI ACTIONS ============

  togglePanel() {
    this.isPanelOpen = !this.isPanelOpen;
  }

  setPanelOpen(isOpen: boolean) {
    this.isPanelOpen = isOpen;
  }

  setSelectedPreset(preset: PresetStrategyId) {
    this.selectedPreset = preset;
  }

  // ============ RESET ============

  resetStrategy() {
    this.strategy = createDefaultStrategy();
    this.backtestResults = null;
    this.selectedPreset = 'custom';
  }
}
