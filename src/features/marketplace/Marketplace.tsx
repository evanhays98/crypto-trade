import React, { useState, useCallback } from 'react';
import { cn } from '@/shared/utils/cn';
import { useTradingStrategyStoreFn } from '@/features/strategy/store/tradingStrategyStoreHooks';
import {
  MARKETPLACE_STRATEGIES,
  RISK_LEVEL_INFO,
  CATEGORY_INFO,
  MarketplaceStrategy,
  RiskLevel,
} from '@/features/marketplace/data/marketplaceStrategies';
import {
  BiPlus,
  BiCheck,
  BiInfoCircle,
  BiTrendingUp,
  BiTrendingDown,
  BiFilter,
  BiX,
} from 'react-icons/bi';
import { v4 as uuidv4 } from 'uuid';

// ============= Filter Types =============

type CategoryFilter = MarketplaceStrategy['category'] | 'all';
type RiskFilter = RiskLevel | 'all';

// ============= Strategy Card Component =============

interface StrategyCardProps {
  strategy: MarketplaceStrategy;
  onAdd: (strategy: MarketplaceStrategy) => void;
  isAdded: boolean;
}

const StrategyCard: React.FC<StrategyCardProps> = ({ strategy, onAdd, isAdded }) => {
  const [showDetails, setShowDetails] = useState(false);
  const riskInfo = RISK_LEVEL_INFO[strategy.riskLevel];
  const categoryInfo = CATEGORY_INFO[strategy.category];

  return (
    <div className="bg-slate-800/50 rounded-xl border border-white/10 overflow-hidden hover:border-white/20 transition-colors">
      {/* Header */}
      <div className="p-4 border-b border-white/5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-lg">{categoryInfo.icon}</span>
              <h3 className="text-white font-semibold truncate">{strategy.name}</h3>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className={cn('text-xs px-2 py-0.5 rounded-full', riskInfo.bgColor, riskInfo.color)}>
                {riskInfo.label}
              </span>
              <span className="text-xs text-white/40">{categoryInfo.label}</span>
            </div>
          </div>
          
          <button
            onClick={() => !isAdded && onAdd(strategy)}
            disabled={isAdded}
            className={cn(
              'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors',
              isAdded
                ? 'bg-green-500/20 text-green-400 cursor-default'
                : 'bg-blue-500/20 text-blue-400 hover:bg-blue-500/30'
            )}
          >
            {isAdded ? (
              <>
                <BiCheck size={16} />
                Added
              </>
            ) : (
              <>
                <BiPlus size={16} />
                Add
              </>
            )}
          </button>
        </div>
      </div>

      {/* Description */}
      <div className="p-4">
        <p className="text-sm text-white/60 leading-relaxed">{strategy.description}</p>
        
        {/* Quick Stats */}
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="bg-slate-700/30 rounded-lg p-2">
            <div className="text-[10px] text-white/40 mb-0.5">Expected Win Rate</div>
            <div className="text-sm font-medium text-white">{strategy.expectedWinRate}</div>
          </div>
          <div className="bg-slate-700/30 rounded-lg p-2">
            <div className="text-[10px] text-white/40 mb-0.5">Timeframes</div>
            <div className="text-sm font-medium text-white">{strategy.recommendedTimeframes.join(', ')}</div>
          </div>
        </div>

        {/* Tags */}
        <div className="mt-3 flex flex-wrap gap-1">
          {strategy.tags.map((tag) => (
            <span
              key={tag}
              className="text-[10px] px-2 py-0.5 rounded-full bg-white/5 text-white/50"
            >
              {tag}
            </span>
          ))}
        </div>

        {/* Toggle Details */}
        <button
          onClick={() => setShowDetails(!showDetails)}
          className="mt-3 flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 transition-colors"
        >
          <BiInfoCircle size={14} />
          {showDetails ? 'Hide Details' : 'View Strategy Details'}
        </button>

        {/* Expanded Details */}
        {showDetails && (
          <div className="mt-3 pt-3 border-t border-white/10 space-y-3">
            {/* Direction */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-white/40">Direction:</span>
              <span className={cn(
                'flex items-center gap-1 text-xs font-medium',
                strategy.strategy.direction === 'long' ? 'text-green-400' : 'text-red-400'
              )}>
                {strategy.strategy.direction === 'long' ? (
                  <><BiTrendingUp size={14} /> Long</>
                ) : (
                  <><BiTrendingDown size={14} /> Short</>
                )}
              </span>
            </div>

            {/* Entry Conditions */}
            <div>
              <div className="text-xs text-white/60 font-medium mb-1">
                Entry Conditions ({strategy.strategy.entryConditions.length})
              </div>
              <div className="space-y-1">
                {strategy.strategy.entryConditions.map((cond, idx) => (
                  <div key={idx} className="text-[10px] text-white/40 bg-slate-700/30 px-2 py-1 rounded">
                    {formatCondition(cond)}
                  </div>
                ))}
              </div>
            </div>

            {/* Exit Conditions */}
            {strategy.strategy.exitConditions.length > 0 && (
              <div>
                <div className="text-xs text-white/60 font-medium mb-1">
                  Exit Signals ({strategy.strategy.exitConditions.length})
                </div>
                <div className="space-y-1">
                  {strategy.strategy.exitConditions.map((cond, idx) => (
                    <div key={idx} className="text-[10px] text-white/40 bg-slate-700/30 px-2 py-1 rounded">
                      {formatCondition(cond)}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Risk Management */}
            <div>
              <div className="text-xs text-white/60 font-medium mb-1">Risk Management</div>
              <div className="flex flex-wrap gap-2">
                {strategy.strategy.takeProfitPercent !== null && (
                  <span className="text-[10px] px-2 py-0.5 rounded bg-green-500/10 text-green-400">
                    TP: {strategy.strategy.takeProfitPercent}%
                  </span>
                )}
                {strategy.strategy.stopLossPercent !== null && (
                  <span className="text-[10px] px-2 py-0.5 rounded bg-red-500/10 text-red-400">
                    SL: {strategy.strategy.stopLossPercent}%
                  </span>
                )}
                {strategy.strategy.trailingStopPercent !== null && (
                  <span className="text-[10px] px-2 py-0.5 rounded bg-yellow-500/10 text-yellow-400">
                    Trailing: {strategy.strategy.trailingStopPercent}%
                  </span>
                )}
              </div>
            </div>

            {/* Author */}
            <div className="text-[10px] text-white/30">
              Created by {strategy.author}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ============= Format Condition Helper =============

const formatCondition = (condition: MarketplaceStrategy['strategy']['entryConditions'][0]): string => {
  const formatSource = () => {
    if (condition.source.type === 'indicator' && condition.source.indicator) {
      const ind = condition.source.indicator;
      const field = condition.source.indicatorField || ind.field || 'value';
      const params = Object.values(ind.params).join(',');
      return `${ind.type.toUpperCase()}(${params})${field !== 'value' ? `.${field}` : ''}`;
    }
    return condition.source.type.replace('price_', '').toUpperCase();
  };

  const formatTarget = () => {
    if (condition.target.type === 'indicator' && condition.target.indicator) {
      const ind = condition.target.indicator;
      const field = ind.field || 'value';
      const params = Object.values(ind.params).join(',');
      return `${ind.type.toUpperCase()}(${params})${field !== 'value' ? `.${field}` : ''}`;
    }
    if (condition.target.type === 'value') {
      return String(condition.target.value);
    }
    if (condition.target.type === 'price') {
      return `Price ${condition.target.priceField?.toUpperCase() || 'CLOSE'}`;
    }
    return '';
  };

  const opLabels: Record<string, string> = {
    'crosses_above': '↗ crosses above',
    'crosses_below': '↘ crosses below',
    'greater_than': '>',
    'less_than': '<',
    'equals': '=',
  };

  return `${formatSource()} ${opLabels[condition.operator] || condition.operator} ${formatTarget()}`;
};

// ============= Main Marketplace Component =============

export const Marketplace: React.FC = () => {
  const { importStrategy } = useTradingStrategyStoreFn();
  
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [riskFilter, setRiskFilter] = useState<RiskFilter>('all');
  const [addedStrategies, setAddedStrategies] = useState<Set<string>>(new Set());
  const [showFilters, setShowFilters] = useState(false);

  const filteredStrategies = MARKETPLACE_STRATEGIES.filter((s) => {
    if (categoryFilter !== 'all' && s.category !== categoryFilter) return false;
    if (riskFilter !== 'all' && s.riskLevel !== riskFilter) return false;
    return true;
  });

  const handleAddStrategy = useCallback((marketplaceStrategy: MarketplaceStrategy) => {
    const { strategy } = marketplaceStrategy;
    
    // Import the complete strategy with all conditions
    importStrategy(strategy);
    
    setAddedStrategies((prev) => new Set([...prev, marketplaceStrategy.id]));
  }, [importStrategy]);

  const categories = Object.entries(CATEGORY_INFO).map(([key, info]) => ({
    value: key as MarketplaceStrategy['category'],
    label: info.label,
    icon: info.icon,
  }));

  const riskLevels = Object.entries(RISK_LEVEL_INFO).map(([key, info]) => ({
    value: key as RiskLevel,
    label: info.label,
    color: info.color,
  }));

  return (
    <div className="h-full flex flex-col">
      {/* Page Header */}
      <div className="flex-shrink-0 px-6 py-4 border-b border-white/10">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold text-white">Strategy Marketplace</h2>
            <p className="text-sm text-white/50 mt-1">
              Browse and add pre-built trading strategies to your collection
            </p>
          </div>
          
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors',
              showFilters ? 'bg-blue-500/20 text-blue-400' : 'bg-white/5 text-white/60 hover:text-white'
            )}
          >
            <BiFilter size={18} />
            Filters
            {(categoryFilter !== 'all' || riskFilter !== 'all') && (
              <span className="w-2 h-2 rounded-full bg-blue-400" />
            )}
          </button>
        </div>

        {/* Filters */}
        {showFilters && (
          <div className="mt-4 p-4 bg-slate-800/50 rounded-xl border border-white/10">
            <div className="flex flex-wrap gap-6">
              {/* Category Filter */}
              <div>
                <div className="text-xs text-white/40 mb-2">Category</div>
                <div className="flex flex-wrap gap-1">
                  <button
                    onClick={() => setCategoryFilter('all')}
                    className={cn(
                      'px-3 py-1 rounded-lg text-xs font-medium transition-colors',
                      categoryFilter === 'all'
                        ? 'bg-blue-500/20 text-blue-400'
                        : 'bg-white/5 text-white/50 hover:text-white'
                    )}
                  >
                    All
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat.value}
                      onClick={() => setCategoryFilter(cat.value)}
                      className={cn(
                        'px-3 py-1 rounded-lg text-xs font-medium transition-colors flex items-center gap-1',
                        categoryFilter === cat.value
                          ? 'bg-blue-500/20 text-blue-400'
                          : 'bg-white/5 text-white/50 hover:text-white'
                      )}
                    >
                      <span>{cat.icon}</span>
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Risk Filter */}
              <div>
                <div className="text-xs text-white/40 mb-2">Risk Level</div>
                <div className="flex flex-wrap gap-1">
                  <button
                    onClick={() => setRiskFilter('all')}
                    className={cn(
                      'px-3 py-1 rounded-lg text-xs font-medium transition-colors',
                      riskFilter === 'all'
                        ? 'bg-blue-500/20 text-blue-400'
                        : 'bg-white/5 text-white/50 hover:text-white'
                    )}
                  >
                    All
                  </button>
                  {riskLevels.map((risk) => (
                    <button
                      key={risk.value}
                      onClick={() => setRiskFilter(risk.value)}
                      className={cn(
                        'px-3 py-1 rounded-lg text-xs font-medium transition-colors',
                        riskFilter === risk.value
                          ? 'bg-blue-500/20 text-blue-400'
                          : 'bg-white/5 text-white/50 hover:text-white',
                        riskFilter === risk.value && risk.color
                      )}
                    >
                      {risk.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Clear Filters */}
              {(categoryFilter !== 'all' || riskFilter !== 'all') && (
                <button
                  onClick={() => { setCategoryFilter('all'); setRiskFilter('all'); }}
                  className="flex items-center gap-1 text-xs text-white/40 hover:text-white transition-colors self-end"
                >
                  <BiX size={14} />
                  Clear filters
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Strategy Grid */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredStrategies.map((strategy) => (
            <StrategyCard
              key={strategy.id}
              strategy={strategy}
              onAdd={handleAddStrategy}
              isAdded={addedStrategies.has(strategy.id)}
            />
          ))}
        </div>

        {filteredStrategies.length === 0 && (
          <div className="text-center py-12 text-white/40">
            No strategies match your filters
          </div>
        )}
      </div>
    </div>
  );
};
