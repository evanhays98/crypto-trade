import React from 'react';
import { cn } from '@/shared/utils/cn';
import { useStrategyStore, useStrategyStoreFn } from '@/features/strategy/store/strategyStoreHooks';
import { Condition, ConditionSource, ComparisonOperator } from '@/features/strategy/types/strategy';
import { BiPlus, BiTrash } from 'react-icons/bi';

const SOURCE_OPTIONS: { value: ConditionSource; label: string }[] = [
  { value: 'price', label: 'Price' },
  { value: 'RSI', label: 'RSI' },
  { value: 'MACD_line', label: 'MACD Line' },
  { value: 'MACD_signal', label: 'MACD Signal' },
  { value: 'SMA', label: 'SMA' },
  { value: 'EMA', label: 'EMA' },
  { value: 'BB_upper', label: 'BB Upper' },
  { value: 'BB_lower', label: 'BB Lower' },
  { value: 'Stochastic_K', label: 'Stoch %K' },
  { value: 'Stochastic_D', label: 'Stoch %D' },
];

const OPERATOR_OPTIONS: { value: ComparisonOperator; label: string }[] = [
  { value: 'lessThan', label: '<' },
  { value: 'greaterThan', label: '>' },
  { value: 'crossesAbove', label: 'Crosses ↑' },
  { value: 'crossesBelow', label: 'Crosses ↓' },
];

interface ConditionRowProps {
  condition: Condition;
  onToggle: () => void;
  onRemove: () => void;
  onValueChange: (value: number) => void;
}

const ConditionRow: React.FC<ConditionRowProps> = ({ condition, onToggle, onRemove, onValueChange }) => {
  const sourceLabel = SOURCE_OPTIONS.find((s) => s.value === condition.source)?.label ?? condition.source;
  const operatorLabel = OPERATOR_OPTIONS.find((o) => o.value === condition.operator)?.label ?? condition.operator;

  return (
    <div className={cn(
      'flex items-center gap-2 p-2 rounded-md',
      condition.enabled ? 'bg-slate-700/30' : 'bg-slate-800/20 opacity-50'
    )}>
      <input
        type="checkbox"
        checked={condition.enabled}
        onChange={onToggle}
        className="w-3.5 h-3.5 rounded bg-slate-600 border-slate-500 text-blue-500"
      />
      <span className="text-xs text-white/80">{sourceLabel}</span>
      <span className="text-xs text-blue-400 font-medium">{operatorLabel}</span>
      {condition.target === 'value' ? (
        <input
          type="number"
          value={condition.targetValue ?? 0}
          onChange={(e) => onValueChange(Number(e.target.value))}
          className="w-14 px-1.5 py-0.5 text-xs bg-slate-600 text-white rounded border border-slate-500 focus:border-blue-500 outline-none"
        />
      ) : (
        <span className="text-xs text-white/80">{condition.target}</span>
      )}
      <button
        type="button"
        onClick={onRemove}
        className="ml-auto p-1 text-white/40 hover:text-red-400 transition-colors"
      >
        <BiTrash size={14} />
      </button>
    </div>
  );
};

interface Props {
  className?: string;
}

export const ConditionsPanel: React.FC<Props> = ({ className }) => {
  const { strategy } = useStrategyStore();
  const {
    setBuyConditionLogic,
    setSellConditionLogic,
    addBuyCondition,
    addSellCondition,
    removeBuyCondition,
    removeSellCondition,
    toggleBuyCondition,
    toggleSellCondition,
    updateBuyConditionValue,
    updateSellConditionValue,
  } = useStrategyStoreFn();

  return (
    <div className={cn('space-y-4', className)}>
      {/* Buy Conditions */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xs font-semibold text-green-400 uppercase tracking-wider">Buy When</h3>
          <select
            value={strategy.buyConditions.logic}
            onChange={(e) => setBuyConditionLogic(e.target.value as 'AND' | 'OR')}
            className="text-xs bg-slate-700 text-white px-2 py-1 rounded border border-slate-600"
          >
            <option value="AND">ALL (AND)</option>
            <option value="OR">ANY (OR)</option>
          </select>
        </div>
        
        <div className="space-y-1.5">
          {strategy.buyConditions.conditions.map((condition) => (
            <ConditionRow
              key={condition.id}
              condition={condition}
              onToggle={() => toggleBuyCondition(condition.id)}
              onRemove={() => removeBuyCondition(condition.id)}
              onValueChange={(v) => updateBuyConditionValue(condition.id, v)}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => addBuyCondition('RSI', 'lessThan', 'value', 30)}
          className="mt-2 flex items-center gap-1 text-xs text-green-400 hover:text-green-300 transition-colors"
        >
          <BiPlus size={14} />
          Add condition
        </button>
      </div>

      {/* Sell Conditions */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xs font-semibold text-red-400 uppercase tracking-wider">Sell When</h3>
          <select
            value={strategy.sellConditions.logic}
            onChange={(e) => setSellConditionLogic(e.target.value as 'AND' | 'OR')}
            className="text-xs bg-slate-700 text-white px-2 py-1 rounded border border-slate-600"
          >
            <option value="AND">ALL (AND)</option>
            <option value="OR">ANY (OR)</option>
          </select>
        </div>
        
        <div className="space-y-1.5">
          {strategy.sellConditions.conditions.map((condition) => (
            <ConditionRow
              key={condition.id}
              condition={condition}
              onToggle={() => toggleSellCondition(condition.id)}
              onRemove={() => removeSellCondition(condition.id)}
              onValueChange={(v) => updateSellConditionValue(condition.id, v)}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => addSellCondition('RSI', 'greaterThan', 'value', 70)}
          className="mt-2 flex items-center gap-1 text-xs text-red-400 hover:text-red-300 transition-colors"
        >
          <BiPlus size={14} />
          Add condition
        </button>
      </div>
    </div>
  );
};
