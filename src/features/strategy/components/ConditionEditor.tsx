import React, { useState, useMemo } from 'react';
import { cn } from '@/shared/utils/cn';
import { BiX, BiCog, BiChevronDown, BiChevronUp, BiPlus, BiRefresh } from 'react-icons/bi';
import {
  StrategyCondition,
  ConditionOperator,
  ResetCondition,
} from '@/features/strategy/types/strategyTypes';
import {
  INDICATOR_PRESETS,
  ConditionPreset,
  OPERATOR_LABELS,
  isStateOperator,
  createConditionFromPreset,
  formatConditionLabel,
} from '@/features/strategy/config/conditionPresets';
import { IndicatorType, INDICATOR_DEFAULTS } from '@/features/crypto/services/indicators';
import { useTradingStrategyStoreFn } from '@/features/strategy/store/tradingStrategyStoreHooks';

// ============= Preset Selector Modal =============

interface PresetSelectorProps {
  onSelect: (condition: StrategyCondition) => void;
  onClose: () => void;
}

const PresetSelector: React.FC<PresetSelectorProps> = ({ onSelect, onClose }) => {
  const [selectedIndicator, setSelectedIndicator] = useState<IndicatorType | null>(null);
  
  const selectedGroup = useMemo(() => {
    return INDICATOR_PRESETS.find(g => g.indicatorType === selectedIndicator);
  }, [selectedIndicator]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div 
        className="bg-slate-800 rounded-xl border border-white/10 w-[500px] max-h-[80vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
          <h3 className="text-white font-medium">Add Condition</h3>
          <button onClick={onClose} className="text-white/40 hover:text-white">
            <BiX size={20} />
          </button>
        </div>
        
        {/* Indicator Selection */}
        {!selectedIndicator ? (
          <div className="p-4">
            <p className="text-white/60 text-sm mb-3">Choose an indicator:</p>
            <div className="grid grid-cols-2 gap-2">
              {INDICATOR_PRESETS.map((group) => (
                <button
                  key={group.indicatorType}
                  onClick={() => setSelectedIndicator(group.indicatorType)}
                  className="flex items-center gap-3 p-3 bg-slate-700/50 hover:bg-slate-700 rounded-lg transition-colors text-left"
                >
                  <span className="text-2xl">{group.icon}</span>
                  <div>
                    <div className="text-white font-medium">{group.label}</div>
                    <div className="text-white/40 text-xs">{group.description}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="p-4">
            {/* Back button */}
            <button
              onClick={() => setSelectedIndicator(null)}
              className="text-blue-400 text-sm mb-3 hover:underline flex items-center gap-1"
            >
              ← Back to indicators
            </button>
            
            <div className="flex items-center gap-2 mb-3">
              <span className="text-2xl">{selectedGroup?.icon}</span>
              <h4 className="text-white font-medium">{selectedGroup?.label} Conditions</h4>
            </div>
            
            {/* Preset list */}
            <div className="space-y-2 max-h-[400px] overflow-y-auto">
              {selectedGroup?.presets.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => {
                    onSelect(createConditionFromPreset(preset));
                    onClose();
                  }}
                  className="w-full flex items-center gap-3 p-3 bg-slate-700/50 hover:bg-slate-700 rounded-lg transition-colors text-left"
                >
                  <span className="text-xl">{preset.icon}</span>
                  <div className="flex-1">
                    <div className="text-white font-medium">{preset.label}</div>
                    <div className="text-white/40 text-xs">{preset.description}</div>
                  </div>
                  <span className={cn(
                    'text-[10px] px-2 py-0.5 rounded',
                    preset.category === 'state' && 'bg-purple-500/20 text-purple-400',
                    preset.category === 'comparison' && 'bg-blue-500/20 text-blue-400',
                    preset.category === 'crossover' && 'bg-green-500/20 text-green-400',
                    preset.category === 'slope' && 'bg-orange-500/20 text-orange-400',
                  )}>
                    {preset.category}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ============= Reset Condition Editor =============

interface ResetConditionEditorProps {
  strategyId: string;
  conditionId: string;
  resetCondition?: ResetCondition;
  onUpdate: (resetCondition: ResetCondition | undefined) => void;
}

const ResetConditionEditor: React.FC<ResetConditionEditorProps> = ({
  strategyId,
  conditionId,
  resetCondition,
  onUpdate,
}) => {
  const [showPresetSelector, setShowPresetSelector] = useState(false);
  
  const handleSelectPreset = (condition: StrategyCondition) => {
    onUpdate({
      enabled: true,
      condition: {
        source: condition.source,
        operator: condition.operator,
        target: condition.target,
        lookbackPeriod: condition.lookbackPeriod,
      },
    });
    setShowPresetSelector(false);
  };

  if (!resetCondition?.enabled) {
    return (
      <>
        <button
          onClick={() => setShowPresetSelector(true)}
          className="w-full flex items-center justify-center gap-2 p-2 bg-slate-700/30 hover:bg-slate-700/50 rounded-lg text-white/40 hover:text-white text-xs transition-colors"
        >
          <BiRefresh size={14} />
          Add Cooldown (Reset Condition)
        </button>
        
        {showPresetSelector && (
          <PresetSelector
            onSelect={handleSelectPreset}
            onClose={() => setShowPresetSelector(false)}
          />
        )}
      </>
    );
  }

  const resetLabel = resetCondition.condition 
    ? formatConditionLabel({
        id: 'temp',
        source: resetCondition.condition.source,
        operator: resetCondition.condition.operator,
        target: resetCondition.condition.target,
        enabled: true,
        lookbackPeriod: resetCondition.condition.lookbackPeriod,
      })
    : 'Select condition';

  return (
    <div className="mt-2 p-2 bg-orange-500/10 border border-orange-500/20 rounded-lg">
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-2">
          <BiRefresh size={14} className="text-orange-400" />
          <span className="text-orange-400 text-[10px] font-medium">COOLDOWN</span>
        </div>
        <button
          onClick={() => onUpdate(undefined)}
          className="text-white/40 hover:text-red-400"
        >
          <BiX size={14} />
        </button>
      </div>
      <p className="text-white/60 text-[10px] mb-2">
        Must see this condition before re-entering:
      </p>
      <div className="bg-slate-700/50 rounded p-2 text-xs text-white">
        {resetLabel}
      </div>
      
      {showPresetSelector && (
        <PresetSelector
          onSelect={handleSelectPreset}
          onClose={() => setShowPresetSelector(false)}
        />
      )}
    </div>
  );
};

// ============= Condition Display Card =============

interface ConditionCardProps {
  condition: StrategyCondition;
  strategyId: string;
  isEntryCondition: boolean;
}

export const ConditionCard: React.FC<ConditionCardProps> = ({
  condition,
  strategyId,
  isEntryCondition,
}) => {
  const [showDetails, setShowDetails] = useState(false);
  
  const {
    toggleCondition,
    removeEntryCondition,
    removeExitCondition,
    updateConditionLookback,
    updateConditionResetCondition,
    updateSourceIndicatorParams,
    updateTargetIndicatorParams,
  } = useTradingStrategyStoreFn();

  const label = formatConditionLabel(condition);
  const hasLookback = condition.operator === 'is_rising' || condition.operator === 'is_falling';
  const sourceIndicator = condition.source.indicator;
  const targetIndicator = condition.target.indicator;

  const handleRemove = () => {
    if (isEntryCondition) {
      removeEntryCondition(strategyId, condition.id);
    } else {
      removeExitCondition(strategyId, condition.id);
    }
  };

  const handleUpdateResetCondition = (resetCondition: ResetCondition | undefined) => {
    updateConditionResetCondition(strategyId, condition.id, resetCondition);
  };

  return (
    <div className={cn(
      'bg-slate-700/30 rounded-lg overflow-hidden',
      !condition.enabled && 'opacity-50'
    )}>
      {/* Main row */}
      <div className="flex items-center gap-2 p-2">
        {/* Toggle */}
        <button
          onClick={() => toggleCondition(strategyId, condition.id)}
          className={cn(
            'text-[10px] px-1.5 py-0.5 rounded shrink-0',
            condition.enabled ? 'bg-green-500/20 text-green-400' : 'bg-slate-600 text-white/40'
          )}
        >
          {condition.enabled ? 'ON' : 'OFF'}
        </button>
        
        {/* Condition label */}
        <div className="flex-1 text-sm text-white truncate">
          {label}
        </div>
        
        {/* Cooldown indicator */}
        {condition.resetCondition?.enabled && (
          <span className="text-orange-400 text-[10px]">
            <BiRefresh size={14} />
          </span>
        )}
        
        {/* Settings toggle */}
        <button
          onClick={() => setShowDetails(!showDetails)}
          className={cn(
            'p-1 rounded transition-colors',
            showDetails ? 'bg-blue-500/20 text-blue-400' : 'text-white/40 hover:text-white'
          )}
        >
          {showDetails ? <BiChevronUp size={14} /> : <BiCog size={14} />}
        </button>
        
        {/* Remove */}
        <button
          onClick={handleRemove}
          className="p-1 text-white/40 hover:text-red-400 transition-colors"
        >
          <BiX size={14} />
        </button>
      </div>
      
      {/* Details panel */}
      {showDetails && (
        <div className="px-2 pb-2 space-y-2 border-t border-white/5 pt-2">
          {/* Lookback period for slope operators */}
          {hasLookback && (
            <div className="flex items-center gap-2">
              <label className="text-[10px] text-white/50 w-20">Lookback</label>
              <input
                type="number"
                value={condition.lookbackPeriod ?? 3}
                onChange={(e) => updateConditionLookback(strategyId, condition.id, Number(e.target.value))}
                className="flex-1 px-2 py-1 text-xs bg-slate-600/50 text-white rounded border border-white/10 outline-none"
                min={2}
                max={20}
              />
              <span className="text-[10px] text-white/40">candles</span>
            </div>
          )}
          
          {/* Source indicator params */}
          {sourceIndicator && (
            <div className="space-y-1">
              <label className="text-[10px] text-white/40">Source Parameters</label>
              {Object.entries(sourceIndicator.params).map(([key, value]) => (
                <div key={key} className="flex items-center gap-2">
                  <label className="text-[10px] text-white/50 w-20 capitalize">{key}</label>
                  <input
                    type="number"
                    value={value}
                    onChange={(e) => updateSourceIndicatorParams(strategyId, condition.id, { [key]: Number(e.target.value) })}
                    className="flex-1 px-2 py-1 text-xs bg-slate-600/50 text-white rounded border border-white/10 outline-none"
                    min={1}
                  />
                </div>
              ))}
            </div>
          )}
          
          {/* Target indicator params */}
          {targetIndicator && (
            <div className="space-y-1">
              <label className="text-[10px] text-white/40">Target Parameters</label>
              {Object.entries(targetIndicator.params).map(([key, value]) => (
                <div key={key} className="flex items-center gap-2">
                  <label className="text-[10px] text-white/50 w-20 capitalize">{key}</label>
                  <input
                    type="number"
                    value={value}
                    onChange={(e) => updateTargetIndicatorParams(strategyId, condition.id, { [key]: Number(e.target.value) })}
                    className="flex-1 px-2 py-1 text-xs bg-slate-600/50 text-white rounded border border-white/10 outline-none"
                    min={1}
                  />
                </div>
              ))}
            </div>
          )}
          
          {/* Target value for comparison operators */}
          {condition.target.type === 'value' && !isStateOperator(condition.operator) && (
            <div className="flex items-center gap-2">
              <label className="text-[10px] text-white/50 w-20">Value</label>
              <input
                type="number"
                value={condition.target.value ?? 0}
                onChange={(e) => {
                  // This needs a separate handler - we'll keep target type as value
                }}
                className="flex-1 px-2 py-1 text-xs bg-slate-600/50 text-white rounded border border-white/10 outline-none"
              />
            </div>
          )}
          
          {/* Reset condition (cooldown) - only for entry conditions */}
          {isEntryCondition && (
            <ResetConditionEditor
              strategyId={strategyId}
              conditionId={condition.id}
              resetCondition={condition.resetCondition}
              onUpdate={handleUpdateResetCondition}
            />
          )}
        </div>
      )}
    </div>
  );
};

// ============= Add Condition Button =============

interface AddConditionButtonProps {
  strategyId: string;
  isEntryCondition: boolean;
}

export const AddConditionButton: React.FC<AddConditionButtonProps> = ({
  strategyId,
  isEntryCondition,
}) => {
  const [showSelector, setShowSelector] = useState(false);
  const { addEntryCondition, addExitCondition } = useTradingStrategyStoreFn();

  const handleSelect = (condition: StrategyCondition) => {
    if (isEntryCondition) {
      addEntryCondition(strategyId, condition);
    } else {
      addExitCondition(strategyId, condition);
    }
  };

  return (
    <>
      <button
        onClick={() => setShowSelector(true)}
        className="w-full flex items-center justify-center gap-2 p-2 bg-slate-700/30 hover:bg-slate-700/50 rounded-lg text-white/60 hover:text-white text-sm transition-colors"
      >
        <BiPlus size={16} />
        Add {isEntryCondition ? 'Entry' : 'Exit'} Condition
      </button>
      
      {showSelector && (
        <PresetSelector
          onSelect={handleSelect}
          onClose={() => setShowSelector(false)}
        />
      )}
    </>
  );
};
