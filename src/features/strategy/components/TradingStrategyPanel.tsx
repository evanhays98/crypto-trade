import React, { useState, useCallback, useMemo } from 'react';
import { cn } from '@/shared/utils/cn';
import {
  useTradingStrategyStore,
  useTradingStrategyStoreFn,
} from '@/features/strategy/store/tradingStrategyStoreHooks';
import { useCryptoStore } from '@/features/crypto/store/cryptoStoreHooks';
import { useOHLCQuery } from '@/features/crypto/hooks/useCryptoQueries';
import { INDICATOR_DEFAULTS, IndicatorType } from '@/features/crypto/services/indicators';
import { runBacktest } from '@/features/strategy/services/strategyBacktest';
import {
  Strategy,
  StrategyCondition,
  StrategyIndicatorConfig,
  ConditionOperator,
  BacktestResult,
  Trade,
} from '@/features/strategy/types/strategyTypes';
import { TradeDetailModal } from './TradeDetailModal';
import { TradeAnalysisModal } from './TradeAnalysisModal';
import { ConditionCard, AddConditionButton } from './ConditionEditor';
import { OHLCPoint } from '@/features/crypto/types/crypto';
import { 
  BiPlus, 
  BiTrash, 
  BiPlay,
  BiTrendingUp,
  BiTrendingDown,
  BiChevronDown,
  BiChevronUp,
  BiX,
  BiCog,
  BiEdit,
  BiLineChart,
} from 'react-icons/bi';

type PanelTab = 'edit' | 'results';

// ============= Indicator List =============

const INDICATOR_LIST: { type: IndicatorType; label: string }[] = [
  { type: 'sma', label: 'SMA' },
  { type: 'ema', label: 'EMA' },
  { type: 'bollinger', label: 'Bollinger' },
  { type: 'supertrend', label: 'Supertrend' },
  { type: 'rsi', label: 'RSI' },
  { type: 'macd', label: 'MACD' },
  { type: 'adx', label: 'ADX' },
  { type: 'volumeSma', label: 'Volume SMA' },
];

// Available fields per indicator type
const INDICATOR_FIELDS: Record<IndicatorType, { value: string; label: string }[]> = {
  sma: [{ value: 'value', label: 'Value' }],
  ema: [{ value: 'value', label: 'Value' }],
  bollinger: [
    { value: 'value', label: 'Middle' },
    { value: 'upper', label: 'Upper Band' },
    { value: 'lower', label: 'Lower Band' },
  ],
  supertrend: [
    { value: 'value', label: 'Line' },
    { value: 'direction', label: 'Direction (1=Green, -1=Red)' },
  ],
  rsi: [{ value: 'value', label: 'Value' }],
  macd: [
    { value: 'value', label: 'MACD Line' },
    { value: 'signal', label: 'Signal Line' },
    { value: 'histogram', label: 'Histogram' },
  ],
  adx: [
    { value: 'value', label: 'ADX (strength)' },
    { value: 'plusDI', label: '+DI (bullish)' },
    { value: 'minusDI', label: '-DI (bearish)' },
  ],
  volumeSma: [
    { value: 'value', label: 'Volume SMA' },
    { value: 'volumeRatio', label: 'Volume Ratio (>1 = above avg)' },
  ],
};

// ============= Condition Editor =============

const OPERATORS: { value: ConditionOperator; label: string }[] = [
  { value: 'crosses_above', label: 'Crosses Above' },
  { value: 'crosses_below', label: 'Crosses Below' },
  { value: 'greater_than', label: '>' },
  { value: 'less_than', label: '<' },
  { value: 'equals', label: '=' },
  { value: 'is_bullish', label: 'Is Bullish' },
  { value: 'is_bearish', label: 'Is Bearish' },
  { value: 'turns_bullish', label: 'Turns Bullish' },
  { value: 'turns_bearish', label: 'Turns Bearish' },
  { value: 'is_rising', label: 'Is Rising' },
  { value: 'is_falling', label: 'Is Falling' },
];

interface ConditionEditorProps {
  condition: StrategyCondition;
  strategyId: string;
}

const ConditionEditor: React.FC<ConditionEditorProps> = ({ condition, strategyId }) => {
  const [showSourceSettings, setShowSourceSettings] = useState(false);
  const [showTargetSettings, setShowTargetSettings] = useState(false);
  
  const {
    updateConditionSource,
    updateConditionOperator,
    updateConditionTarget,
    removeEntryCondition,
    toggleCondition,
    updateSourceIndicatorType,
    updateSourceIndicatorParams,
    updateSourceIndicatorField,
    updateTargetIndicatorType,
    updateTargetIndicatorParams,
    updateTargetIndicatorField,
  } = useTradingStrategyStoreFn();

  const sourceIndicator = condition.source.indicator;
  const targetIndicator = condition.target.indicator;
  
  // Get available fields for the current source indicator
  const sourceFields = sourceIndicator ? INDICATOR_FIELDS[sourceIndicator.type] : [];
  const hasMultipleSourceFields = sourceFields.length > 1;
  
  // Get available fields for the current target indicator
  const targetFields = targetIndicator ? INDICATOR_FIELDS[targetIndicator.type] : [];
  const hasMultipleTargetFields = targetFields.length > 1;

  return (
    <div className={cn(
      'bg-slate-700/30 rounded-lg p-2 space-y-2',
      !condition.enabled && 'opacity-50'
    )}>
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => toggleCondition(strategyId, condition.id)}
          className={cn(
            'text-[10px] px-1.5 py-0.5 rounded',
            condition.enabled ? 'bg-green-500/20 text-green-400' : 'bg-slate-600 text-white/40'
          )}
        >
          {condition.enabled ? 'ON' : 'OFF'}
        </button>
        <button
          type="button"
          onClick={() => removeEntryCondition(strategyId, condition.id)}
          className="p-1 text-white/40 hover:text-red-400 transition-colors"
        >
          <BiX size={14} />
        </button>
      </div>

      {/* Source selector */}
      <div className="space-y-1">
        <label className="text-[10px] text-white/40">Source</label>
        <div className="flex gap-1">
          <select
            value={condition.source.type === 'indicator' ? `indicator:${sourceIndicator?.type ?? 'sma'}` : condition.source.type}
            onChange={(e) => {
              const value = e.target.value;
              if (value.startsWith('indicator:')) {
                const indicatorType = value.replace('indicator:', '') as IndicatorType;
                const defaults = INDICATOR_DEFAULTS[indicatorType];
                updateConditionSource(strategyId, condition.id, 'indicator', {
                  type: indicatorType,
                  params: { ...defaults.params },
                  field: 'value',
                }, 'value');
              } else {
                updateConditionSource(strategyId, condition.id, value as StrategyCondition['source']['type']);
              }
            }}
            className="flex-1 px-2 py-1 text-xs bg-slate-600/50 text-white rounded border border-white/10 focus:border-blue-500/50 outline-none"
          >
            <option value="price_close">Price (Close)</option>
            <option value="price_open">Price (Open)</option>
            <option value="price_high">Price (High)</option>
            <option value="price_low">Price (Low)</option>
            <optgroup label="Indicators">
              {INDICATOR_LIST.map((ind) => (
                <option key={ind.type} value={`indicator:${ind.type}`}>
                  {ind.label}
                </option>
              ))}
            </optgroup>
          </select>
          
          {condition.source.type === 'indicator' && sourceIndicator && (
            <button
              type="button"
              onClick={() => setShowSourceSettings(!showSourceSettings)}
              className={cn(
                'p-1 rounded transition-colors',
                showSourceSettings ? 'bg-blue-500/20 text-blue-400' : 'text-white/40 hover:text-white'
              )}
            >
              <BiCog size={14} />
            </button>
          )}
        </div>
        
        {/* Source indicator params */}
        {showSourceSettings && sourceIndicator && (
          <div className="mt-1 p-2 bg-slate-600/30 rounded space-y-1">
            {/* Field selector for indicators with multiple outputs */}
            {hasMultipleSourceFields && (
              <div className="flex items-center gap-2">
                <label className="text-[10px] text-white/50 w-12">Field</label>
                <select
                  value={sourceIndicator.field ?? 'value'}
                  onChange={(e) => updateSourceIndicatorField(strategyId, condition.id, e.target.value as StrategyIndicatorConfig['field'])}
                  className="flex-1 px-2 py-0.5 text-xs bg-slate-600/50 text-white rounded border border-white/10 outline-none"
                >
                  {sourceFields.map((f) => (
                    <option key={f.value} value={f.value}>{f.label}</option>
                  ))}
                </select>
              </div>
            )}
            {Object.entries(sourceIndicator.params).map(([key, value]) => (
              <div key={key} className="flex items-center gap-2">
                <label className="text-[10px] text-white/50 w-12 capitalize">{key}</label>
                <input
                  type="number"
                  value={value}
                  onChange={(e) => updateSourceIndicatorParams(strategyId, condition.id, { [key]: Number(e.target.value) })}
                  className="flex-1 px-2 py-0.5 text-xs bg-slate-600/50 text-white rounded border border-white/10 outline-none"
                  min={1}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Operator selector */}
      <div className="space-y-1">
        <label className="text-[10px] text-white/40">Condition</label>
        <select
          value={condition.operator}
          onChange={(e) => updateConditionOperator(strategyId, condition.id, e.target.value as ConditionOperator)}
          className="w-full px-2 py-1 text-xs bg-slate-600/50 text-white rounded border border-white/10 focus:border-blue-500/50 outline-none"
        >
          {OPERATORS.map((op) => (
            <option key={op.value} value={op.value}>{op.label}</option>
          ))}
        </select>
      </div>

      {/* Target selector */}
      <div className="space-y-1">
        <label className="text-[10px] text-white/40">Target</label>
        <div className="flex gap-1">
          <select
            value={condition.target.type === 'indicator' ? `indicator:${targetIndicator?.type ?? 'sma'}` : condition.target.type}
            onChange={(e) => {
              const value = e.target.value;
              if (value === 'value') {
                updateConditionTarget(strategyId, condition.id, 'value', 0);
              } else if (value === 'price') {
                updateConditionTarget(strategyId, condition.id, 'price', undefined, undefined, 'close');
              } else if (value.startsWith('indicator:')) {
                const indicatorType = value.replace('indicator:', '') as IndicatorType;
                const defaults = INDICATOR_DEFAULTS[indicatorType];
                updateConditionTarget(strategyId, condition.id, 'indicator', undefined, {
                  type: indicatorType,
                  params: { ...defaults.params },
                  field: 'value',
                });
              }
            }}
            className="flex-1 px-2 py-1 text-xs bg-slate-600/50 text-white rounded border border-white/10 focus:border-blue-500/50 outline-none"
          >
            <option value="value">Fixed Value</option>
            <option value="price">Price</option>
            <optgroup label="Indicators">
              {INDICATOR_LIST.map((ind) => (
                <option key={ind.type} value={`indicator:${ind.type}`}>
                  {ind.label}
                </option>
              ))}
            </optgroup>
          </select>

          {condition.target.type === 'value' && (
            <input
              type="number"
              value={condition.target.value ?? 0}
              onChange={(e) => updateConditionTarget(strategyId, condition.id, 'value', Number(e.target.value))}
              className="w-20 px-2 py-1 text-xs bg-slate-600/50 text-white rounded border border-white/10 focus:border-blue-500/50 outline-none"
            />
          )}

          {condition.target.type === 'price' && (
            <select
              value={condition.target.priceField ?? 'close'}
              onChange={(e) => updateConditionTarget(strategyId, condition.id, 'price', undefined, undefined, e.target.value as 'close' | 'open' | 'high' | 'low')}
              className="w-20 px-2 py-1 text-xs bg-slate-600/50 text-white rounded border border-white/10 focus:border-blue-500/50 outline-none"
            >
              <option value="close">Close</option>
              <option value="open">Open</option>
              <option value="high">High</option>
              <option value="low">Low</option>
            </select>
          )}

          {condition.target.type === 'indicator' && targetIndicator && (
            <button
              type="button"
              onClick={() => setShowTargetSettings(!showTargetSettings)}
              className={cn(
                'p-1 rounded transition-colors',
                showTargetSettings ? 'bg-blue-500/20 text-blue-400' : 'text-white/40 hover:text-white'
              )}
            >
              <BiCog size={14} />
            </button>
          )}
        </div>
        
        {/* Target indicator params */}
        {showTargetSettings && targetIndicator && (
          <div className="mt-1 p-2 bg-slate-600/30 rounded space-y-1">
            {/* Field selector for indicators with multiple outputs */}
            {hasMultipleTargetFields && (
              <div className="flex items-center gap-2">
                <label className="text-[10px] text-white/50 w-12">Field</label>
                <select
                  value={targetIndicator.field ?? 'value'}
                  onChange={(e) => updateTargetIndicatorField(strategyId, condition.id, e.target.value as StrategyIndicatorConfig['field'])}
                  className="flex-1 px-2 py-0.5 text-xs bg-slate-600/50 text-white rounded border border-white/10 outline-none"
                >
                  {targetFields.map((f) => (
                    <option key={f.value} value={f.value}>{f.label}</option>
                  ))}
                </select>
              </div>
            )}
            {Object.entries(targetIndicator.params).map(([key, value]) => (
              <div key={key} className="flex items-center gap-2">
                <label className="text-[10px] text-white/50 w-12 capitalize">{key}</label>
                <input
                  type="number"
                  value={value}
                  onChange={(e) => updateTargetIndicatorParams(strategyId, condition.id, { [key]: Number(e.target.value) })}
                  className="flex-1 px-2 py-0.5 text-xs bg-slate-600/50 text-white rounded border border-white/10 outline-none"
                  min={1}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// ============= Exit Condition Editor =============

interface ExitConditionEditorProps {
  condition: StrategyCondition;
  strategyId: string;
}

const ExitConditionEditor: React.FC<ExitConditionEditorProps> = ({ condition, strategyId }) => {
  const [showSourceSettings, setShowSourceSettings] = useState(false);
  const [showTargetSettings, setShowTargetSettings] = useState(false);
  
  const {
    removeExitCondition,
    toggleExitCondition,
    updateExitSourceIndicatorType,
    updateExitSourceIndicatorParams,
    updateExitSourceIndicatorField,
    updateExitConditionOperator,
    updateExitTargetIndicatorType,
    updateExitTargetIndicatorParams,
    updateExitTargetIndicatorField,
    updateExitConditionTarget,
  } = useTradingStrategyStoreFn();

  const sourceIndicator = condition.source.indicator;
  const targetIndicator = condition.target.indicator;
  
  // Get available fields for the current source indicator
  const sourceFields = sourceIndicator ? INDICATOR_FIELDS[sourceIndicator.type] : [];
  const hasMultipleSourceFields = sourceFields.length > 1;
  
  // Get available fields for the current target indicator
  const targetFields = targetIndicator ? INDICATOR_FIELDS[targetIndicator.type] : [];
  const hasMultipleTargetFields = targetFields.length > 1;

  return (
    <div className={cn(
      'bg-slate-700/30 rounded-lg p-2 space-y-2',
      !condition.enabled && 'opacity-50'
    )}>
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => toggleExitCondition(strategyId, condition.id)}
          className={cn(
            'text-[10px] px-1.5 py-0.5 rounded',
            condition.enabled ? 'bg-orange-500/20 text-orange-400' : 'bg-slate-600 text-white/40'
          )}
        >
          {condition.enabled ? 'ON' : 'OFF'}
        </button>
        <button
          type="button"
          onClick={() => removeExitCondition(strategyId, condition.id)}
          className="p-1 text-white/40 hover:text-red-400 transition-colors"
        >
          <BiX size={14} />
        </button>
      </div>

      {/* Source selector */}
      <div className="space-y-1">
        <div className="flex items-center gap-1">
          <select
            value={sourceIndicator?.type ?? 'sma'}
            onChange={(e) => updateExitSourceIndicatorType(strategyId, condition.id, e.target.value as IndicatorType)}
            className="flex-1 px-2 py-1 text-[10px] bg-slate-600/50 text-white rounded border border-white/10 outline-none"
          >
            {INDICATOR_LIST.map((ind) => (
              <option key={ind.type} value={ind.type}>{ind.label}</option>
            ))}
          </select>
          {sourceIndicator && (
            <button
              type="button"
              onClick={() => setShowSourceSettings(!showSourceSettings)}
              className={cn(
                'p-1 rounded transition-colors',
                showSourceSettings ? 'bg-blue-500/20 text-blue-400' : 'text-white/40 hover:text-white'
              )}
            >
              <BiCog size={14} />
            </button>
          )}
        </div>
        
        {showSourceSettings && sourceIndicator && (
          <div className="p-2 bg-slate-600/30 rounded space-y-1">
            {/* Field selector for indicators with multiple outputs */}
            {hasMultipleSourceFields && (
              <div className="flex items-center gap-2">
                <label className="text-[10px] text-white/50 w-12">Field</label>
                <select
                  value={sourceIndicator.field ?? 'value'}
                  onChange={(e) => updateExitSourceIndicatorField(strategyId, condition.id, e.target.value as StrategyIndicatorConfig['field'])}
                  className="flex-1 px-2 py-0.5 text-xs bg-slate-600/50 text-white rounded border border-white/10 outline-none"
                >
                  {sourceFields.map((f) => (
                    <option key={f.value} value={f.value}>{f.label}</option>
                  ))}
                </select>
              </div>
            )}
            {Object.entries(sourceIndicator.params).map(([key, value]) => (
              <div key={key} className="flex items-center gap-2">
                <label className="text-[10px] text-white/50 w-12 capitalize">{key}</label>
                <input
                  type="number"
                  value={value}
                  onChange={(e) => updateExitSourceIndicatorParams(strategyId, condition.id, { [key]: Number(e.target.value) })}
                  className="flex-1 px-2 py-0.5 text-xs bg-slate-600/50 text-white rounded border border-white/10 outline-none"
                  min={1}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Operator */}
      <select
        value={condition.operator}
        onChange={(e) => updateExitConditionOperator(strategyId, condition.id, e.target.value as ConditionOperator)}
        className="w-full px-2 py-1 text-[10px] bg-slate-600/50 text-white rounded border border-white/10 outline-none"
      >
        {OPERATORS.map((op) => (
          <option key={op.value} value={op.value}>{op.label}</option>
        ))}
      </select>

      {/* Target selector */}
      <div className="space-y-1">
        <div className="flex items-center gap-1">
          <select
            value={condition.target.type === 'indicator' ? targetIndicator?.type : condition.target.type}
            onChange={(e) => {
              const value = e.target.value;
              if (value === 'price') {
                updateExitConditionTarget(strategyId, condition.id, 'price', undefined, undefined, 'close');
              } else if (value === 'value') {
                updateExitConditionTarget(strategyId, condition.id, 'value', 0);
              } else {
                updateExitTargetIndicatorType(strategyId, condition.id, value as IndicatorType);
              }
            }}
            className="flex-1 px-2 py-1 text-[10px] bg-slate-600/50 text-white rounded border border-white/10 outline-none"
          >
            <option value="price">Price</option>
            <option value="value">Value</option>
            <optgroup label="Indicators">
              {INDICATOR_LIST.map((ind) => (
                <option key={ind.type} value={ind.type}>{ind.label}</option>
              ))}
            </optgroup>
          </select>
          {targetIndicator && (
            <button
              type="button"
              onClick={() => setShowTargetSettings(!showTargetSettings)}
              className={cn(
                'p-1 rounded transition-colors',
                showTargetSettings ? 'bg-blue-500/20 text-blue-400' : 'text-white/40 hover:text-white'
              )}
            >
              <BiCog size={14} />
            </button>
          )}
        </div>
        
        {condition.target.type === 'value' && (
          <input
            type="number"
            value={condition.target.value ?? 0}
            onChange={(e) => updateExitConditionTarget(strategyId, condition.id, 'value', Number(e.target.value))}
            className="w-full px-2 py-1 text-[10px] bg-slate-600/50 text-white rounded border border-white/10 outline-none"
          />
        )}
        
        {showTargetSettings && targetIndicator && (
          <div className="p-2 bg-slate-600/30 rounded space-y-1">
            {/* Field selector for indicators with multiple outputs */}
            {hasMultipleTargetFields && (
              <div className="flex items-center gap-2">
                <label className="text-[10px] text-white/50 w-12">Field</label>
                <select
                  value={targetIndicator.field ?? 'value'}
                  onChange={(e) => updateExitTargetIndicatorField(strategyId, condition.id, e.target.value as StrategyIndicatorConfig['field'])}
                  className="flex-1 px-2 py-0.5 text-xs bg-slate-600/50 text-white rounded border border-white/10 outline-none"
                >
                  {targetFields.map((f) => (
                    <option key={f.value} value={f.value}>{f.label}</option>
                  ))}
                </select>
              </div>
            )}
            {Object.entries(targetIndicator.params).map(([key, value]) => (
              <div key={key} className="flex items-center gap-2">
                <label className="text-[10px] text-white/50 w-12 capitalize">{key}</label>
                <input
                  type="number"
                  value={value}
                  onChange={(e) => updateExitTargetIndicatorParams(strategyId, condition.id, { [key]: Number(e.target.value) })}
                  className="flex-1 px-2 py-0.5 text-xs bg-slate-600/50 text-white rounded border border-white/10 outline-none"
                  min={1}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// ============= Strategy Card =============

interface StrategyCardProps {
  strategy: Strategy;
  result?: BacktestResult;
  isActive: boolean;
  onSelect: () => void;
  onDelete: () => void;
  onRunBacktest: () => void;
}

const StrategyCard: React.FC<StrategyCardProps> = ({
  strategy,
  result,
  isActive,
  onSelect,
  onDelete,
  onRunBacktest,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const { 
    addEntryCondition, 
    addExitCondition,
    updateStrategyName,
    updateTakeProfitPercent,
    updateStopLossPercent,
    updateTrailingStopPercent,
    updateAllowMultipleOpenTrades,
  } = useTradingStrategyStoreFn();

  const stats = result?.stats;

  return (
    <div
      className={cn(
        'rounded-lg border transition-colors',
        isActive
          ? 'border-blue-500/50 bg-blue-500/10'
          : 'border-white/10 bg-slate-700/30 hover:bg-slate-700/50'
      )}
    >
      {/* Header */}
      <div
        className="flex items-center gap-2 p-2 cursor-pointer"
        onClick={onSelect}
      >
        <div className={cn(
          'p-1.5 rounded',
          strategy.direction === 'long' ? 'bg-green-500/20' : 'bg-red-500/20'
        )}>
          {strategy.direction === 'long' 
            ? <BiTrendingUp className="text-green-400" size={16} />
            : <BiTrendingDown className="text-red-400" size={16} />
          }
        </div>
        
        <div className="flex-1 min-w-0">
          <input
            type="text"
            value={strategy.name}
            onChange={(e) => updateStrategyName(strategy.id, e.target.value)}
            onClick={(e) => e.stopPropagation()}
            className="w-full bg-transparent text-xs font-medium text-white outline-none focus:bg-slate-600/50 rounded px-1"
          />
          {stats && (
            <div className="flex items-center gap-2 text-[10px] text-white/40">
              <span className={stats.totalPnlPercent >= 0 ? 'text-green-400' : 'text-red-400'}>
                {stats.totalPnlPercent >= 0 ? '+' : ''}{stats.totalPnlPercent.toFixed(2)}%
              </span>
              <span>{stats.totalTrades} trades</span>
              <span>{stats.winRate.toFixed(0)}% win</span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); setIsExpanded(!isExpanded); }}
          className="p-1 text-white/40 hover:text-white"
        >
          {isExpanded ? <BiChevronUp size={16} /> : <BiChevronDown size={16} />}
        </button>
      </div>

      {/* Expanded content */}
      {isExpanded && (
        <div className="px-2 pb-2 space-y-3 border-t border-white/5 pt-2">
          {/* Entry conditions */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-medium text-white/60 uppercase">Entry Conditions</span>
            </div>
            
            {strategy.entryConditions.length === 0 ? (
              <p className="text-[10px] text-white/30 text-center py-2 mb-2">No conditions yet</p>
            ) : (
              <div className="space-y-1 mb-2">
                {strategy.entryConditions.map((condition) => (
                  <ConditionCard 
                    key={condition.id} 
                    condition={condition} 
                    strategyId={strategy.id} 
                    isEntryCondition={true}
                  />
                ))}
              </div>
            )}
            
            <AddConditionButton strategyId={strategy.id} isEntryCondition={true} />
          </div>

          {/* Percentage-based Exit (TP/SL) */}
          <div>
            <span className="text-[10px] font-medium text-white/60 uppercase">Take Profit / Stop Loss</span>
            <div className="mt-1 space-y-1">
              {/* Take Profit */}
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={strategy.takeProfitPercent !== null}
                  onChange={(e) => updateTakeProfitPercent(strategy.id, e.target.checked ? 5 : null)}
                  className="w-3 h-3"
                />
                <span className="text-[10px] text-white/40 w-14">TP</span>
                <input
                  type="number"
                  value={strategy.takeProfitPercent ?? ''}
                  onChange={(e) => updateTakeProfitPercent(strategy.id, e.target.value ? Number(e.target.value) : null)}
                  disabled={strategy.takeProfitPercent === null}
                  className={cn(
                    'flex-1 px-2 py-0.5 text-xs bg-slate-600/50 text-white rounded border border-white/10 outline-none',
                    strategy.takeProfitPercent === null && 'opacity-50'
                  )}
                  step="0.5"
                  placeholder="disabled"
                />
                <span className="text-[10px] text-white/40">%</span>
              </div>
              
              {/* Stop Loss */}
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={strategy.stopLossPercent !== null}
                  onChange={(e) => updateStopLossPercent(strategy.id, e.target.checked ? 2 : null)}
                  className="w-3 h-3"
                />
                <span className="text-[10px] text-white/40 w-14">SL</span>
                <input
                  type="number"
                  value={strategy.stopLossPercent ?? ''}
                  onChange={(e) => updateStopLossPercent(strategy.id, e.target.value ? Number(e.target.value) : null)}
                  disabled={strategy.stopLossPercent === null}
                  className={cn(
                    'flex-1 px-2 py-0.5 text-xs bg-slate-600/50 text-white rounded border border-white/10 outline-none',
                    strategy.stopLossPercent === null && 'opacity-50'
                  )}
                  step="0.5"
                  placeholder="disabled"
                />
                <span className="text-[10px] text-white/40">%</span>
              </div>
              
              {/* Trailing Stop */}
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={strategy.trailingStopPercent !== null}
                  onChange={(e) => updateTrailingStopPercent(strategy.id, e.target.checked ? 3 : null)}
                  className="w-3 h-3"
                />
                <span className="text-[10px] text-white/40 w-14">Trail</span>
                <input
                  type="number"
                  value={strategy.trailingStopPercent ?? ''}
                  onChange={(e) => updateTrailingStopPercent(strategy.id, e.target.value ? Number(e.target.value) : null)}
                  disabled={strategy.trailingStopPercent === null}
                  className={cn(
                    'flex-1 px-2 py-0.5 text-xs bg-slate-600/50 text-white rounded border border-white/10 outline-none',
                    strategy.trailingStopPercent === null && 'opacity-50'
                  )}
                  step="0.5"
                  placeholder="disabled"
                />
                <span className="text-[10px] text-white/40">%</span>
              </div>
            </div>
          </div>

          {/* Allow Multiple Open Trades */}
          <div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={strategy.allowMultipleOpenTrades ?? false}
                onChange={(e) => updateAllowMultipleOpenTrades(strategy.id, e.target.checked)}
                className="w-3 h-3"
              />
              <span className="text-[10px] text-white/60">Allow multiple open trades</span>
            </div>
            <p className="text-[9px] text-white/30 mt-1 ml-5">
              Open new trades even when previous trades are still waiting for exit
            </p>
          </div>

          {/* Signal-based Exit Conditions */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-medium text-white/60 uppercase">Exit Signals</span>
            </div>
            
            {strategy.exitConditions.length === 0 ? (
              <p className="text-[10px] text-white/30 text-center py-1 mb-2">No signal-based exits (optional)</p>
            ) : (
              <div className="space-y-1 mb-2">
                {strategy.exitConditions.map((condition) => (
                  <ConditionCard 
                    key={condition.id} 
                    condition={condition} 
                    strategyId={strategy.id}
                    isEntryCondition={false}
                  />
                ))}
              </div>
            )}
            
            <AddConditionButton strategyId={strategy.id} isEntryCondition={false} />
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onRunBacktest}
              className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 text-xs font-medium bg-blue-500 hover:bg-blue-600 text-white rounded transition-colors"
            >
              <BiPlay size={14} />
              Run Backtest
            </button>
            <button
              type="button"
              onClick={onDelete}
              className="p-1.5 text-white/40 hover:text-red-400 hover:bg-red-500/10 rounded transition-colors"
            >
              <BiTrash size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

// ============= Trade List =============

interface TradeListProps {
  trades: Trade[];
  strategy: Strategy;
  onTradeClick: (trade: Trade) => void;
}

const TradeList: React.FC<TradeListProps> = ({ trades, strategy, onTradeClick }) => {
  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getTradeBackgroundColor = (status: string) => {
    switch (status) {
      case 'closed_profit': return 'bg-green-500/10 hover:bg-green-500/20';
      case 'closed_loss': return 'bg-red-500/10 hover:bg-red-500/20';
      case 'indeterminate': return 'bg-orange-500/15 hover:bg-orange-500/25';
      default: return 'bg-white/5 hover:bg-white/10';
    }
  };

  const getPnlDisplay = (trade: Trade) => {
    if (trade.status === 'indeterminate') {
      return <span className="text-orange-400 font-medium">?</span>;
    }
    const pnl = trade.pnlPercent ?? 0;
    return (
      <span className={cn('font-medium', pnl >= 0 ? 'text-green-400' : 'text-red-400')}>
        {pnl >= 0 ? '+' : ''}{pnl.toFixed(2)}%
      </span>
    );
  };

  return (
    <div className="space-y-1 max-h-48 overflow-y-auto">
      {trades.map((trade) => (
        <div
          key={trade.id}
          onClick={() => onTradeClick(trade)}
          className={cn(
            'flex items-center gap-2 px-2 py-1.5 rounded text-[10px] cursor-pointer transition-colors',
            getTradeBackgroundColor(trade.status)
          )}
        >
          <span className={cn(
            'font-medium',
            trade.direction === 'long' ? 'text-green-400' : 'text-red-400'
          )}>
            {trade.direction.toUpperCase()}
          </span>
          <span className="text-white/40">{formatDate(trade.entryTimestamp)}</span>
          <span className="text-white/60">${trade.entryPrice.toFixed(2)}</span>
          <span className="text-white/40">→</span>
          <span className={cn(
            'text-white/60',
            trade.status === 'indeterminate' && 'text-orange-400'
          )}>
            {trade.status === 'indeterminate' ? '?' : `$${trade.exitPrice?.toFixed(2)}`}
          </span>
          <span className="ml-auto">
            {getPnlDisplay(trade)}
          </span>
        </div>
      ))}
    </div>
  );
};

// ============= Backtest Results View =============

interface BacktestResultsViewProps {
  result: BacktestResult;
  strategy: Strategy;
  ohlcData: OHLCPoint[];
}

const BacktestResultsView: React.FC<BacktestResultsViewProps> = ({ result, strategy, ohlcData }) => {
  const { stats, trades } = result;
  const [selectedTrade, setSelectedTrade] = useState<Trade | null>(null);
  const [showAnalysis, setShowAnalysis] = useState(false);

  const handleTradeClick = useCallback((trade: Trade) => {
    setSelectedTrade(trade);
  }, []);

  const handleCloseModal = useCallback(() => {
    setSelectedTrade(null);
  }, []);

  return (
    <div className="space-y-4">
      {/* Trade Detail Modal */}
      {selectedTrade && (
        <TradeDetailModal
          trade={selectedTrade}
          strategy={strategy}
          open={!!selectedTrade}
          onClose={handleCloseModal}
        />
      )}

      {/* Analysis Modal */}
      <TradeAnalysisModal
        isOpen={showAnalysis}
        onClose={() => setShowAnalysis(false)}
        trades={trades}
        ohlcData={ohlcData}
      />

      {/* Strategy info header + Analysis button */}
      <div className="flex items-center justify-between pb-2 border-b border-white/10">
        <div className="flex items-center gap-2">
          <div className={cn(
            'p-1.5 rounded',
            strategy.direction === 'long' ? 'bg-green-500/20' : 'bg-red-500/20'
          )}>
            {strategy.direction === 'long' 
              ? <BiTrendingUp className="text-green-400" size={16} />
              : <BiTrendingDown className="text-red-400" size={16} />
            }
          </div>
          <div>
            <div className="text-xs font-medium text-white">{strategy.name}</div>
            <div className="text-[10px] text-white/40">
              {strategy.entryConditions.length} entry condition{strategy.entryConditions.length !== 1 ? 's' : ''}
            </div>
          </div>
        </div>
        <button
          onClick={() => setShowAnalysis(true)}
          className="px-2 py-1 text-[10px] bg-blue-500/20 text-blue-300 rounded hover:bg-blue-500/30 transition-colors flex items-center gap-1"
          title="Analyze losing trades with multiple indicators"
        >
          🔍 Analyze
        </button>
      </div>

      {/* Main stats */}
      <div className="grid grid-cols-2 gap-2">
        <div className="bg-slate-700/30 rounded-lg p-3">
          <div className="text-[10px] text-white/40 mb-1">Total PnL</div>
          <div className={cn(
            'text-lg font-bold',
            stats.totalPnlPercent >= 0 ? 'text-green-400' : 'text-red-400'
          )}>
            {stats.totalPnlPercent >= 0 ? '+' : ''}{stats.totalPnlPercent.toFixed(2)}%
          </div>
        </div>
        <div className="bg-slate-700/30 rounded-lg p-3">
          <div className="text-[10px] text-white/40 mb-1">Win Rate</div>
          <div className="text-lg font-bold text-white">{stats.winRate.toFixed(1)}%</div>
        </div>
      </div>

      {/* Secondary stats */}
      <div className="grid grid-cols-3 gap-2">
        <div className="bg-slate-700/30 rounded p-2 text-center">
          <div className="text-xs font-medium text-green-400">{stats.winningTrades}</div>
          <div className="text-[9px] text-white/40">Wins</div>
        </div>
        <div className="bg-slate-700/30 rounded p-2 text-center">
          <div className="text-xs font-medium text-red-400">{stats.losingTrades}</div>
          <div className="text-[9px] text-white/40">Losses</div>
        </div>
        <div className="bg-slate-700/30 rounded p-2 text-center">
          <div className="text-xs font-medium text-orange-400">{stats.indeterminateTrades}</div>
          <div className="text-[9px] text-white/40">Unknown</div>
        </div>
      </div>

      {/* Additional stats */}
      <div className="grid grid-cols-2 gap-2">
        <div className="bg-slate-700/30 rounded p-2">
          <div className="text-[10px] text-white/40">Total Trades</div>
          <div className="text-sm font-medium text-white">{stats.totalTrades}</div>
        </div>
        <div className="bg-slate-700/30 rounded p-2">
          <div className="text-[10px] text-white/40">Avg PnL/Trade</div>
          <div className={cn(
            'text-sm font-medium',
            stats.averagePnlPercent >= 0 ? 'text-green-400' : 'text-red-400'
          )}>
            {stats.averagePnlPercent >= 0 ? '+' : ''}{stats.averagePnlPercent.toFixed(2)}%
          </div>
        </div>
        <div className="bg-slate-700/30 rounded p-2">
          <div className="text-[10px] text-white/40">Max Drawdown</div>
          <div className="text-sm font-medium text-red-400">-{stats.maxDrawdownPercent.toFixed(2)}%</div>
        </div>
        <div className="bg-slate-700/30 rounded p-2">
          <div className="text-[10px] text-white/40">Profit Factor</div>
          <div className={cn(
            'text-sm font-medium',
            stats.profitFactor >= 1 ? 'text-green-400' : 'text-red-400'
          )}>
            {stats.profitFactor === Infinity ? '∞' : stats.profitFactor.toFixed(2)}
          </div>
        </div>
      </div>

      {/* Trade list */}
      <div>
        <h5 className="text-xs font-medium text-white/60 mb-2">Trade History (click for details)</h5>
        <TradeList 
          trades={trades.slice().reverse()} 
          strategy={strategy}
          onTradeClick={handleTradeClick}
        />
      </div>
    </div>
  );
};

// ============= Main Strategy Panel =============

interface Props {
  className?: string;
}

export const TradingStrategyPanel: React.FC<Props> = ({ className }) => {
  const { strategies, activeStrategyId, backtestResults, isBacktesting } = useTradingStrategyStore();
  const { createStrategy, deleteStrategy, setActiveStrategy, setBacktestResult, setIsBacktesting } = useTradingStrategyStoreFn();
  const { selectedCoin, candleInterval } = useCryptoStore();
  const { data: ohlcData = [] } = useOHLCQuery(selectedCoin?.symbol ?? null, candleInterval);
  
  const [activeTab, setActiveTab] = useState<PanelTab>('edit');

  const handleCreateStrategy = useCallback((direction: 'long' | 'short') => {
    createStrategy(`${direction === 'long' ? 'Long' : 'Short'} Strategy`, direction);
    setActiveTab('edit');
  }, [createStrategy]);

  const handleRunBacktest = useCallback((strategy: Strategy) => {
    if (ohlcData.length === 0) return;
    if (strategy.entryConditions.length === 0) return;

    setIsBacktesting(true);

    // Run backtest - indicators are calculated internally based on strategy conditions
    const result = runBacktest(strategy, ohlcData);
    setBacktestResult(strategy.id, result);

    setIsBacktesting(false);
    setActiveTab('results');
  }, [ohlcData, setBacktestResult, setIsBacktesting]);

  const activeStrategy = useMemo(() => {
    return strategies.find(s => s.id === activeStrategyId);
  }, [strategies, activeStrategyId]);

  const activeResult = useMemo(() => {
    if (!activeStrategyId) return undefined;
    return backtestResults.get(activeStrategyId);
  }, [activeStrategyId, backtestResults]);

  const hasResults = activeResult !== undefined;

  return (
    <div className={cn('flex flex-col h-full', className)}>
      {/* Header with tabs */}
      <div className="flex-shrink-0 mb-3">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-medium text-white">Strategies</h3>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => handleCreateStrategy('long')}
              className="flex items-center gap-1 px-2 py-1 text-[10px] font-medium bg-green-500/20 text-green-400 hover:bg-green-500/30 rounded transition-colors"
            >
              <BiTrendingUp size={12} />
              Long
            </button>
            <button
              type="button"
              onClick={() => handleCreateStrategy('short')}
              className="flex items-center gap-1 px-2 py-1 text-[10px] font-medium bg-red-500/20 text-red-400 hover:bg-red-500/30 rounded transition-colors"
            >
              <BiTrendingDown size={12} />
              Short
            </button>
          </div>
        </div>
        
        {/* Tab menu */}
        <div className="flex bg-slate-700/30 rounded-lg p-0.5">
          <button
            type="button"
            onClick={() => setActiveTab('edit')}
            className={cn(
              'flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors',
              activeTab === 'edit'
                ? 'bg-slate-600 text-white'
                : 'text-white/50 hover:text-white/70'
            )}
          >
            <BiEdit size={14} />
            Edit
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('results')}
            disabled={!hasResults}
            className={cn(
              'flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors',
              activeTab === 'results'
                ? 'bg-slate-600 text-white'
                : hasResults 
                  ? 'text-white/50 hover:text-white/70'
                  : 'text-white/20 cursor-not-allowed'
            )}
          >
            <BiLineChart size={14} />
            Results
            {hasResults && (
              <span className={cn(
                'ml-1 px-1 py-0.5 text-[9px] rounded',
                (activeResult?.stats.totalPnlPercent ?? 0) >= 0
                  ? 'bg-green-500/20 text-green-400'
                  : 'bg-red-500/20 text-red-400'
              )}>
                {(activeResult?.stats.totalPnlPercent ?? 0) >= 0 ? '+' : ''}
                {activeResult?.stats.totalPnlPercent.toFixed(1)}%
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Tab content */}
      {activeTab === 'edit' ? (
        /* Edit Tab - Strategy list */
        <div className="flex-1 overflow-y-auto space-y-2">
          {strategies.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-xs text-white/40 mb-2">No strategies yet</p>
              <p className="text-[10px] text-white/30">Create a Long or Short strategy to get started</p>
            </div>
          ) : (
            strategies.map((strategy) => (
              <StrategyCard
                key={strategy.id}
                strategy={strategy}
                result={backtestResults.get(strategy.id)}
                isActive={strategy.id === activeStrategyId}
                onSelect={() => setActiveStrategy(strategy.id)}
                onDelete={() => deleteStrategy(strategy.id)}
                onRunBacktest={() => handleRunBacktest(strategy)}
              />
            ))
          )}
        </div>
      ) : (
        /* Results Tab - Backtest results */
        <div className="flex-1 overflow-y-auto">
          {activeResult && activeStrategy ? (
            <BacktestResultsView result={activeResult} strategy={activeStrategy} ohlcData={ohlcData} />
          ) : (
            <div className="text-center py-8">
              <p className="text-xs text-white/40 mb-2">No results available</p>
              <p className="text-[10px] text-white/30">Run a backtest to see results</p>
            </div>
          )}
        </div>
      )}

      {/* Loading state */}
      {isBacktesting && (
        <div className="absolute inset-0 bg-slate-900/50 flex items-center justify-center">
          <div className="text-xs text-white/60">Running backtest...</div>
        </div>
      )}
    </div>
  );
};
