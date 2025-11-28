import { ObservableStore } from '@/shared/globalStore/store/ObservableStore';
import { 
  Strategy, 
  StrategyCondition, 
  ExitCondition,
  BacktestResult,
  StrategyDirection,
  ConditionOperator,
  StrategyIndicatorConfig,
} from '@/features/strategy/types/strategyTypes';
import { IndicatorType, INDICATOR_DEFAULTS } from '@/features/crypto/services/indicators';
import { v4 as uuidv4 } from 'uuid';

// ============= Default Conditions =============

const createDefaultEntryCondition = (): StrategyCondition => ({
  id: uuidv4(),
  source: {
    type: 'indicator',
    indicator: {
      type: 'sma',
      params: { period: 20 },
      field: 'value',
    },
    indicatorField: 'value',
  },
  operator: 'crosses_above',
  target: {
    type: 'price',
    priceField: 'close',
  },
  enabled: true,
});

const createDefaultExitConditions = (direction: StrategyDirection): ExitCondition[] => [
  { type: 'take_profit', value: direction === 'long' ? 5 : 5 },
  { type: 'stop_loss', value: direction === 'long' ? 2 : 2 },
];

// ============= Trading Strategy Store =============

export class TradingStrategyStore extends ObservableStore {
  strategies: Strategy[] = [];
  activeStrategyId: string | null = null;
  backtestResults: Map<string, BacktestResult> = new Map();
  isBacktesting: boolean = false;

  // ============= Strategy Management =============

  createStrategy(name: string, direction: StrategyDirection): string {
    const id = uuidv4();
    const newStrategy: Strategy = {
      id,
      name,
      direction,
      entryConditions: [],
      exitConditions: createDefaultExitConditions(direction),
      enabled: true,
    };
    this.strategies = [...this.strategies, newStrategy];
    this.activeStrategyId = id;
    return id;
  }

  deleteStrategy(strategyId: string): void {
    this.strategies = this.strategies.filter(s => s.id !== strategyId);
    this.backtestResults.delete(strategyId);
    if (this.activeStrategyId === strategyId) {
      this.activeStrategyId = this.strategies[0]?.id ?? null;
    }
  }

  setActiveStrategy(strategyId: string | null): void {
    this.activeStrategyId = strategyId;
  }

  updateStrategyName(strategyId: string, name: string): void {
    this.strategies = this.strategies.map(s => 
      s.id === strategyId ? { ...s, name } : s
    );
  }

  updateStrategyDirection(strategyId: string, direction: StrategyDirection): void {
    this.strategies = this.strategies.map(s => 
      s.id === strategyId ? { ...s, direction } : s
    );
  }

  toggleStrategy(strategyId: string): void {
    this.strategies = this.strategies.map(s => 
      s.id === strategyId ? { ...s, enabled: !s.enabled } : s
    );
  }

  // ============= Entry Conditions =============

  addEntryCondition(strategyId: string): void {
    this.strategies = this.strategies.map(s => {
      if (s.id !== strategyId) return s;
      return {
        ...s,
        entryConditions: [...s.entryConditions, createDefaultEntryCondition()],
      };
    });
  }

  removeEntryCondition(strategyId: string, conditionId: string): void {
    this.strategies = this.strategies.map(s => {
      if (s.id !== strategyId) return s;
      return {
        ...s,
        entryConditions: s.entryConditions.filter(c => c.id !== conditionId),
      };
    });
  }

  updateEntryCondition(strategyId: string, conditionId: string, updates: Partial<StrategyCondition>): void {
    this.strategies = this.strategies.map(s => {
      if (s.id !== strategyId) return s;
      return {
        ...s,
        entryConditions: s.entryConditions.map(c => 
          c.id === conditionId ? { ...c, ...updates } : c
        ),
      };
    });
  }

  updateConditionSource(
    strategyId: string, 
    conditionId: string, 
    sourceType: StrategyCondition['source']['type'],
    indicator?: StrategyIndicatorConfig,
    indicatorField?: StrategyCondition['source']['indicatorField']
  ): void {
    this.strategies = this.strategies.map(s => {
      if (s.id !== strategyId) return s;
      return {
        ...s,
        entryConditions: s.entryConditions.map(c => 
          c.id === conditionId 
            ? { ...c, source: { type: sourceType, indicator, indicatorField } } 
            : c
        ),
      };
    });
  }

  updateSourceIndicatorType(strategyId: string, conditionId: string, indicatorType: IndicatorType): void {
    this.strategies = this.strategies.map(s => {
      if (s.id !== strategyId) return s;
      return {
        ...s,
        entryConditions: s.entryConditions.map(c => {
          if (c.id !== conditionId) return c;
          const defaults = INDICATOR_DEFAULTS[indicatorType];
          return {
            ...c,
            source: {
              ...c.source,
              indicator: {
                type: indicatorType,
                params: { ...defaults.params },
                field: 'value',
              },
            },
          };
        }),
      };
    });
  }

  updateSourceIndicatorParams(strategyId: string, conditionId: string, params: Record<string, number>): void {
    this.strategies = this.strategies.map(s => {
      if (s.id !== strategyId) return s;
      return {
        ...s,
        entryConditions: s.entryConditions.map(c => {
          if (c.id !== conditionId || !c.source.indicator) return c;
          return {
            ...c,
            source: {
              ...c.source,
              indicator: {
                ...c.source.indicator,
                params: { ...c.source.indicator.params, ...params },
              },
            },
          };
        }),
      };
    });
  }

  updateConditionOperator(strategyId: string, conditionId: string, operator: ConditionOperator): void {
    this.strategies = this.strategies.map(s => {
      if (s.id !== strategyId) return s;
      return {
        ...s,
        entryConditions: s.entryConditions.map(c => 
          c.id === conditionId ? { ...c, operator } : c
        ),
      };
    });
  }

  updateConditionTarget(
    strategyId: string, 
    conditionId: string, 
    targetType: 'value' | 'indicator' | 'price',
    value?: number,
    indicator?: StrategyIndicatorConfig,
    priceField?: 'close' | 'open' | 'high' | 'low'
  ): void {
    this.strategies = this.strategies.map(s => {
      if (s.id !== strategyId) return s;
      return {
        ...s,
        entryConditions: s.entryConditions.map(c => 
          c.id === conditionId 
            ? { ...c, target: { type: targetType, value, indicator, priceField } } 
            : c
        ),
      };
    });
  }

  updateTargetIndicatorType(strategyId: string, conditionId: string, indicatorType: IndicatorType): void {
    this.strategies = this.strategies.map(s => {
      if (s.id !== strategyId) return s;
      return {
        ...s,
        entryConditions: s.entryConditions.map(c => {
          if (c.id !== conditionId) return c;
          const defaults = INDICATOR_DEFAULTS[indicatorType];
          return {
            ...c,
            target: {
              ...c.target,
              type: 'indicator' as const,
              indicator: {
                type: indicatorType,
                params: { ...defaults.params },
                field: 'value',
              },
            },
          };
        }),
      };
    });
  }

  updateTargetIndicatorParams(strategyId: string, conditionId: string, params: Record<string, number>): void {
    this.strategies = this.strategies.map(s => {
      if (s.id !== strategyId) return s;
      return {
        ...s,
        entryConditions: s.entryConditions.map(c => {
          if (c.id !== conditionId || !c.target.indicator) return c;
          return {
            ...c,
            target: {
              ...c.target,
              indicator: {
                ...c.target.indicator,
                params: { ...c.target.indicator.params, ...params },
              },
            },
          };
        }),
      };
    });
  }

  toggleCondition(strategyId: string, conditionId: string): void {
    this.strategies = this.strategies.map(s => {
      if (s.id !== strategyId) return s;
      return {
        ...s,
        entryConditions: s.entryConditions.map(c => 
          c.id === conditionId ? { ...c, enabled: !c.enabled } : c
        ),
      };
    });
  }

  // ============= Exit Conditions =============

  updateExitCondition(strategyId: string, exitType: ExitCondition['type'], value?: number): void {
    this.strategies = this.strategies.map(s => {
      if (s.id !== strategyId) return s;
      
      const existingExit = s.exitConditions.find(e => e.type === exitType);
      if (existingExit) {
        return {
          ...s,
          exitConditions: s.exitConditions.map(e => 
            e.type === exitType ? { ...e, value } : e
          ),
        };
      } else {
        return {
          ...s,
          exitConditions: [...s.exitConditions, { type: exitType, value }],
        };
      }
    });
  }

  removeExitCondition(strategyId: string, exitType: ExitCondition['type']): void {
    this.strategies = this.strategies.map(s => {
      if (s.id !== strategyId) return s;
      return {
        ...s,
        exitConditions: s.exitConditions.filter(e => e.type !== exitType),
      };
    });
  }

  // ============= Backtest Results =============

  setBacktestResult(strategyId: string, result: BacktestResult): void {
    this.backtestResults = new Map(this.backtestResults);
    this.backtestResults.set(strategyId, result);
  }

  clearBacktestResult(strategyId: string): void {
    this.backtestResults = new Map(this.backtestResults);
    this.backtestResults.delete(strategyId);
  }

  setIsBacktesting(value: boolean): void {
    this.isBacktesting = value;
  }

  // ============= Getters =============

  getActiveStrategy(): Strategy | null {
    return this.strategies.find(s => s.id === this.activeStrategyId) ?? null;
  }

  getBacktestResult(strategyId: string): BacktestResult | undefined {
    return this.backtestResults.get(strategyId);
  }

  getAllSignals(): { index: number; timestamp: number; price: number; type: string; strategyName: string }[] {
    const allSignals: { index: number; timestamp: number; price: number; type: string; strategyName: string }[] = [];
    
    this.strategies.forEach(strategy => {
      if (!strategy.enabled) return;
      const result = this.backtestResults.get(strategy.id);
      if (result) {
        allSignals.push(...result.signals);
      }
    });
    
    return allSignals.sort((a, b) => a.timestamp - b.timestamp);
  }
}
