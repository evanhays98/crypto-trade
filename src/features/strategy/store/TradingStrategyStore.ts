import { ObservableStore } from '@/shared/globalStore/store/ObservableStore';
import { 
  Strategy, 
  StrategyCondition, 
  BacktestResult,
  StrategyDirection,
  ConditionOperator,
  StrategyIndicatorConfig,
  Trade,
  ResetCondition,
} from '@/features/strategy/types/strategyTypes';
import { IndicatorType, INDICATOR_DEFAULTS } from '@/features/crypto/services/indicators';
import { getFromDb, saveInDb } from '@/shared/utils/dbHelp';
import { v4 as uuidv4 } from 'uuid';

// ============= Default Conditions =============

const createDefaultCondition = (): StrategyCondition => ({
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

// ============= Trading Strategy Store =============

export class TradingStrategyStore extends ObservableStore {
  strategies: Strategy[] = [];
  activeStrategyId: string | null = null;
  backtestResults: Map<string, BacktestResult> = new Map();
  isBacktesting: boolean = false;
  
  // Trade detail view
  selectedTradeId: string | null = null;
  focusTradeTimestamp: { entryTimestamp: number; exitTimestamp: number | null } | null = null;

  // ============= Persistence =============

  static fromJson(json: any): TradingStrategyStore {
    const store = new TradingStrategyStore();
    store.strategies = Array.isArray(json?.strategies) ? json.strategies : [];
    store.activeStrategyId = json?.activeStrategyId ?? null;
    return store;
  }

  toJson() {
    return {
      strategies: this.strategies,
      activeStrategyId: this.activeStrategyId,
    };
  }

  async loadDb(): Promise<TradingStrategyStore | null> {
    const data = await getFromDb<any>(this.storeName);
    if (!data) return null;
    const dbStore = TradingStrategyStore.fromJson(data);
    this.strategies = dbStore.strategies;
    this.activeStrategyId = dbStore.activeStrategyId;
    this.notify();
    return this;
  }

  async saveInDb() {
    await saveInDb({ tableName: this.storeName, data: this.toJson() });
  }

  // ============= Strategy Management =============

  createStrategy(name: string, direction: StrategyDirection): string {
    const id = uuidv4();
    const newStrategy: Strategy = {
      id,
      name,
      direction,
      entryConditions: [],
      exitConditions: [],
      takeProfitPercent: 5,
      stopLossPercent: 2,
      trailingStopPercent: null,
      allowMultipleOpenTrades: false,
      enabled: true,
    };
    this.strategies = [...this.strategies, newStrategy];
    this.activeStrategyId = id;
    return id;
  }

  importStrategy(strategyData: Omit<Strategy, 'id' | 'enabled'>): string {
    const id = uuidv4();
    
    // Deep clone and regenerate IDs for conditions
    const entryConditions = strategyData.entryConditions.map(c => ({
      ...c,
      id: uuidv4(),
    }));
    
    const exitConditions = strategyData.exitConditions.map(c => ({
      ...c,
      id: uuidv4(),
    }));
    
    const newStrategy: Strategy = {
      id,
      name: strategyData.name,
      direction: strategyData.direction,
      entryConditions,
      exitConditions,
      takeProfitPercent: strategyData.takeProfitPercent,
      stopLossPercent: strategyData.stopLossPercent,
      trailingStopPercent: strategyData.trailingStopPercent,
      allowMultipleOpenTrades: strategyData.allowMultipleOpenTrades ?? false,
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

  addEntryCondition(strategyId: string, condition?: StrategyCondition): void {
    this.strategies = this.strategies.map(s => {
      if (s.id !== strategyId) return s;
      return {
        ...s,
        entryConditions: [...s.entryConditions, condition ?? createDefaultCondition()],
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
    const updateConditions = (conditions: StrategyCondition[]) => 
      conditions.map(c => {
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
      });

    this.strategies = this.strategies.map(s => {
      if (s.id !== strategyId) return s;
      return {
        ...s,
        entryConditions: updateConditions(s.entryConditions),
        exitConditions: updateConditions(s.exitConditions),
      };
    });
  }

  updateSourceIndicatorField(strategyId: string, conditionId: string, field: StrategyIndicatorConfig['field']): void {
    const updateConditions = (conditions: StrategyCondition[]) => 
      conditions.map(c => {
        if (c.id !== conditionId || !c.source.indicator) return c;
        return {
          ...c,
          source: {
            ...c.source,
            indicator: {
              ...c.source.indicator,
              field,
            },
            indicatorField: field,
          },
        };
      });

    this.strategies = this.strategies.map(s => {
      if (s.id !== strategyId) return s;
      return {
        ...s,
        entryConditions: updateConditions(s.entryConditions),
        exitConditions: updateConditions(s.exitConditions),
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
    const updateConditions = (conditions: StrategyCondition[]) => 
      conditions.map(c => {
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
      });

    this.strategies = this.strategies.map(s => {
      if (s.id !== strategyId) return s;
      return {
        ...s,
        entryConditions: updateConditions(s.entryConditions),
        exitConditions: updateConditions(s.exitConditions),
      };
    });
  }

  updateTargetIndicatorField(strategyId: string, conditionId: string, field: StrategyIndicatorConfig['field']): void {
    const updateConditions = (conditions: StrategyCondition[]) => 
      conditions.map(c => {
        if (c.id !== conditionId || !c.target.indicator) return c;
        return {
          ...c,
          target: {
            ...c.target,
            indicator: {
              ...c.target.indicator,
              field,
            },
          },
        };
      });

    this.strategies = this.strategies.map(s => {
      if (s.id !== strategyId) return s;
      return {
        ...s,
        entryConditions: updateConditions(s.entryConditions),
        exitConditions: updateConditions(s.exitConditions),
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
        exitConditions: s.exitConditions.map(c => 
          c.id === conditionId ? { ...c, enabled: !c.enabled } : c
        ),
      };
    });
  }

  // New: Update lookback period for is_rising/is_falling operators
  updateConditionLookback(strategyId: string, conditionId: string, lookbackPeriod: number): void {
    this.strategies = this.strategies.map(s => {
      if (s.id !== strategyId) return s;
      return {
        ...s,
        entryConditions: s.entryConditions.map(c => 
          c.id === conditionId ? { ...c, lookbackPeriod } : c
        ),
        exitConditions: s.exitConditions.map(c => 
          c.id === conditionId ? { ...c, lookbackPeriod } : c
        ),
      };
    });
  }

  // New: Update reset condition (cooldown)
  updateConditionResetCondition(strategyId: string, conditionId: string, resetCondition: ResetCondition | undefined): void {
    this.strategies = this.strategies.map(s => {
      if (s.id !== strategyId) return s;
      return {
        ...s,
        entryConditions: s.entryConditions.map(c => 
          c.id === conditionId ? { ...c, resetCondition } : c
        ),
      };
    });
  }

  // ============= Exit Conditions (Signal-based) =============

  addExitCondition(strategyId: string, condition?: StrategyCondition): void {
    this.strategies = this.strategies.map(s => {
      if (s.id !== strategyId) return s;
      return {
        ...s,
        exitConditions: [...s.exitConditions, condition ?? createDefaultCondition()],
      };
    });
  }

  removeExitCondition(strategyId: string, conditionId: string): void {
    this.strategies = this.strategies.map(s => {
      if (s.id !== strategyId) return s;
      return {
        ...s,
        exitConditions: s.exitConditions.filter(c => c.id !== conditionId),
      };
    });
  }

  updateExitConditionSource(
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
        exitConditions: s.exitConditions.map(c => 
          c.id === conditionId 
            ? { ...c, source: { type: sourceType, indicator, indicatorField } } 
            : c
        ),
      };
    });
  }

  updateExitSourceIndicatorType(strategyId: string, conditionId: string, indicatorType: IndicatorType): void {
    this.strategies = this.strategies.map(s => {
      if (s.id !== strategyId) return s;
      return {
        ...s,
        exitConditions: s.exitConditions.map(c => {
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

  updateExitSourceIndicatorParams(strategyId: string, conditionId: string, params: Record<string, number>): void {
    this.strategies = this.strategies.map(s => {
      if (s.id !== strategyId) return s;
      return {
        ...s,
        exitConditions: s.exitConditions.map(c => {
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

  updateExitSourceIndicatorField(strategyId: string, conditionId: string, field: StrategyIndicatorConfig['field']): void {
    this.strategies = this.strategies.map(s => {
      if (s.id !== strategyId) return s;
      return {
        ...s,
        exitConditions: s.exitConditions.map(c => {
          if (c.id !== conditionId || !c.source.indicator) return c;
          return {
            ...c,
            source: {
              ...c.source,
              indicator: {
                ...c.source.indicator,
                field,
              },
              indicatorField: field,
            },
          };
        }),
      };
    });
  }

  updateExitConditionOperator(strategyId: string, conditionId: string, operator: ConditionOperator): void {
    this.strategies = this.strategies.map(s => {
      if (s.id !== strategyId) return s;
      return {
        ...s,
        exitConditions: s.exitConditions.map(c => 
          c.id === conditionId ? { ...c, operator } : c
        ),
      };
    });
  }

  updateExitConditionTarget(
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
        exitConditions: s.exitConditions.map(c => 
          c.id === conditionId 
            ? { ...c, target: { type: targetType, value, indicator, priceField } } 
            : c
        ),
      };
    });
  }

  updateExitTargetIndicatorType(strategyId: string, conditionId: string, indicatorType: IndicatorType): void {
    this.strategies = this.strategies.map(s => {
      if (s.id !== strategyId) return s;
      return {
        ...s,
        exitConditions: s.exitConditions.map(c => {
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

  updateExitTargetIndicatorParams(strategyId: string, conditionId: string, params: Record<string, number>): void {
    this.strategies = this.strategies.map(s => {
      if (s.id !== strategyId) return s;
      return {
        ...s,
        exitConditions: s.exitConditions.map(c => {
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

  updateExitTargetIndicatorField(strategyId: string, conditionId: string, field: StrategyIndicatorConfig['field']): void {
    this.strategies = this.strategies.map(s => {
      if (s.id !== strategyId) return s;
      return {
        ...s,
        exitConditions: s.exitConditions.map(c => {
          if (c.id !== conditionId || !c.target.indicator) return c;
          return {
            ...c,
            target: {
              ...c.target,
              indicator: {
                ...c.target.indicator,
                field,
              },
            },
          };
        }),
      };
    });
  }

  toggleExitCondition(strategyId: string, conditionId: string): void {
    this.strategies = this.strategies.map(s => {
      if (s.id !== strategyId) return s;
      return {
        ...s,
        exitConditions: s.exitConditions.map(c => 
          c.id === conditionId ? { ...c, enabled: !c.enabled } : c
        ),
      };
    });
  }

  // ============= Percentage-based Exit (TP/SL) =============

  updateTakeProfitPercent(strategyId: string, value: number | null): void {
    this.strategies = this.strategies.map(s => 
      s.id === strategyId ? { ...s, takeProfitPercent: value } : s
    );
  }

  updateStopLossPercent(strategyId: string, value: number | null): void {
    this.strategies = this.strategies.map(s => 
      s.id === strategyId ? { ...s, stopLossPercent: value } : s
    );
  }

  updateTrailingStopPercent(strategyId: string, value: number | null): void {
    this.strategies = this.strategies.map(s => 
      s.id === strategyId ? { ...s, trailingStopPercent: value } : s
    );
  }

  updateAllowMultipleOpenTrades(strategyId: string, value: boolean): void {
    this.strategies = this.strategies.map(s => 
      s.id === strategyId ? { ...s, allowMultipleOpenTrades: value } : s
    );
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

  // ============= Trade Detail & Focus =============

  selectTrade(tradeId: string | null): void {
    this.selectedTradeId = tradeId;
  }

  setFocusTradeTimestamp(timestamps: { entryTimestamp: number; exitTimestamp: number | null } | null): void {
    this.focusTradeTimestamp = timestamps;
  }

  clearFocusTradeTimestamp(): void {
    this.focusTradeTimestamp = null;
  }

  getSelectedTrade(): { trade: Trade; strategy: Strategy } | null {
    if (!this.selectedTradeId) return null;
    
    for (const strategy of this.strategies) {
      const result = this.backtestResults.get(strategy.id);
      if (result) {
        const trade = result.trades.find(t => t.id === this.selectedTradeId);
        if (trade) {
          return { trade, strategy };
        }
      }
    }
    return null;
  }
}
