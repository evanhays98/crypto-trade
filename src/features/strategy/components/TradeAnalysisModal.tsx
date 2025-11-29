import React, { useState, useMemo } from 'react';
import { cn } from '@/shared/utils/cn';
import { Dialog } from '@/shared/components/dialog';
import { Button } from '@/shared/components/Button';
import { Loader } from '@/shared/components/Loader';
import { Trade, StrategyCondition, ConditionOperator } from '@/features/strategy/types/strategyTypes';
import { OHLCPoint } from '@/features/crypto/types/crypto';
import { 
  analyzeLosingTrades, 
  TradeAnalysisResult, 
  AnalysisCategory, 
  TradeAnalysis,
  IndicatorSnapshot,
  AnalysisCondition
} from '@/features/strategy/services/tradeAnalysis';
import { useTradingStrategyStore, useTradingStrategyStoreFn } from '../store/tradingStrategyStoreHooks';
import { IndicatorType } from '@/features/crypto/services/indicators';
import { v4 as uuidv4 } from 'uuid';

interface TradeAnalysisModalProps {
  isOpen: boolean;
  onClose: () => void;
  trades: Trade[];
  ohlcData: OHLCPoint[];
}

// ============= Sub Components =============

const InsightCard: React.FC<{ insight: string }> = ({ insight }) => (
  <div className="px-3 py-2 bg-slate-700/30 rounded text-xs text-white">
    {insight}
  </div>
);

// Map analysis source to indicator type for TradingStrategyStore
const mapSourceToIndicatorType = (source: string): IndicatorType | null => {
  const map: Record<string, IndicatorType> = {
    'RSI': 'rsi',
    'MACD_line': 'macd',
    'MACD_histogram': 'macd',
    'MACD_signal': 'macd',
    'EMA': 'ema',
    'SMA': 'sma',
    'BB_upper': 'bollinger',
    'BB_lower': 'bollinger',
    'BB_middle': 'bollinger',
    'Supertrend': 'supertrend',
    'ADX': 'adx',
    'Volume': 'volumeSma',
  };
  return map[source] ?? null;
};

// Get indicator field from source
const getIndicatorField = (source: string): 'value' | 'upper' | 'lower' | 'signal' | 'histogram' | 'direction' => {
  if (source.includes('upper') || source === 'BB_upper') return 'upper';
  if (source.includes('lower') || source === 'BB_lower') return 'lower';
  if (source.includes('signal') || source === 'MACD_signal' || source === 'Stochastic_D') return 'signal';
  if (source.includes('histogram') || source === 'MACD_histogram') return 'histogram';
  if (source === 'Supertrend') return 'direction';
  return 'value';
};

// Map analysis operator to TradingStrategyStore operator
const mapOperatorToStrategy = (operator: string): ConditionOperator | null => {
  const map: Record<string, ConditionOperator> = {
    'greaterThan': 'greater_than',
    'lessThan': 'less_than',
    'crossesAbove': 'crosses_above',
    'crossesBelow': 'crosses_below',
  };
  return map[operator] ?? null;
};

// Check if source is price-based
const isPriceSource = (source: string): boolean => {
  return source === 'price' || source.startsWith('price_');
};

// Convert AnalysisCondition to StrategyCondition for TradingStrategyStore
const convertToStrategyCondition = (cond: AnalysisCondition): StrategyCondition | null => {
  const operator = mapOperatorToStrategy(cond.operator);
  if (!operator) return null;
  
  // Build source
  let source: StrategyCondition['source'];
  if (isPriceSource(cond.source)) {
    source = { type: 'price_close' };
  } else {
    const indicatorType = mapSourceToIndicatorType(cond.source);
    if (!indicatorType) return null;
    
    const indicatorField = getIndicatorField(cond.source);
    const params: Record<string, number> = {};
    
    // Set default params based on indicator type
    if (indicatorType === 'rsi') params.period = 14;
    if (indicatorType === 'ema') params.period = cond.targetValue ?? 20;
    if (indicatorType === 'sma') params.period = cond.targetValue ?? 20;
    if (indicatorType === 'macd') {
      params.fastPeriod = 12;
      params.slowPeriod = 26;
      params.signalPeriod = 9;
    }
    if (indicatorType === 'bollinger') {
      params.period = 20;
      params.stdDev = 2;
    }
    if (indicatorType === 'adx') {
      params.period = 14;
    }
    if (indicatorType === 'volumeSma') {
      params.period = 20;
    }
    
    source = {
      type: 'indicator',
      indicator: { type: indicatorType, params, field: indicatorField },
      indicatorField,
    };
  }
  
  // Build target
  let target: StrategyCondition['target'];
  if (cond.target === 'value' && cond.targetValue !== undefined) {
    target = { type: 'value', value: cond.targetValue };
  } else if (cond.target === 'price') {
    target = { type: 'price', priceField: 'close' };
  } else {
    // Target is another indicator
    const targetIndicatorType = mapSourceToIndicatorType(cond.target);
    if (targetIndicatorType) {
      const params: Record<string, number> = {};
      if (targetIndicatorType === 'ema') params.period = cond.targetValue ?? 20;
      if (targetIndicatorType === 'sma') params.period = cond.targetValue ?? 20;
      if (targetIndicatorType === 'bollinger') {
        params.period = 20;
        params.stdDev = 2;
      }
      
      target = {
        type: 'indicator',
        indicator: { type: targetIndicatorType, params },
      };
    } else {
      // Fallback to value
      target = { type: 'value', value: cond.targetValue ?? 0 };
    }
  }
  
  return {
    id: uuidv4(),
    source,
    operator,
    target,
    enabled: true,
  };
};

// Check if a condition can be added to the strategy
const isConditionAddable = (cond: AnalysisCondition): boolean => {
  if (cond.source === 'info') return false;
  return convertToStrategyCondition(cond) !== null;
};

// Condition badge component
const ConditionBadge: React.FC<{ condition: AnalysisCondition }> = ({ condition }) => {
  const isInfo = condition.source === 'info';
  const isMappable = isConditionAddable(condition);
  
  return (
    <div className={cn(
      'px-2 py-1 rounded text-[10px] font-mono',
      isInfo ? 'bg-slate-600/30 text-white/50' : 
      isMappable ? 'bg-blue-500/15 text-blue-300 border border-blue-500/20' :
      'bg-orange-500/15 text-orange-300 border border-orange-500/20'
    )}>
      {condition.description}
      {!isInfo && !isMappable && <span className="ml-1 text-[8px]">⚠️</span>}
    </div>
  );
};

interface CategoryCardProps {
  category: AnalysisCategory;
  isExpanded: boolean;
  onToggle: () => void;
  onAddConditions: (conditions: AnalysisCondition[], type: 'buy' | 'sell') => void;
}

const CategoryCard: React.FC<CategoryCardProps> = ({ 
  category, 
  isExpanded, 
  onToggle, 
  onAddConditions
}) => {
  const [showConditions, setShowConditions] = useState(false);
  const [addedType, setAddedType] = useState<'buy' | 'sell' | null>(null);
  
  // Check which conditions can actually be added to the strategy
  const mappableConditions = category.conditions.filter(isConditionAddable);
  
  const hasValidConditions = mappableConditions.length > 0;
  
  const handleAddToStrategy = (type: 'buy' | 'sell') => {
    const addableConditions = category.conditions.filter(isConditionAddable);
    if (addableConditions.length > 0) {
      onAddConditions(addableConditions, type);
      setAddedType(type);
      setTimeout(() => setAddedType(null), 2000);
    }
  };
  
  return (
    <div className="border border-white/10 rounded-lg overflow-hidden bg-slate-700/30">
      <button
        onClick={onToggle}
        className="w-full px-3 py-2.5 flex items-center justify-between hover:bg-slate-700/50 transition-colors"
      >
        <div className="flex items-center gap-2">
          <span className="text-lg">{category.icon}</span>
          <div className="text-left">
            <h4 className="text-sm font-medium text-white">{category.name}</h4>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {/* Loss rate badge */}
          <div className={cn(
            'px-2 py-0.5 rounded text-xs font-bold',
            category.lossRate > 70 ? 'bg-red-500/20 text-red-400' : 
            category.lossRate > 50 ? 'bg-orange-500/20 text-orange-400' : 'bg-yellow-500/20 text-yellow-400'
          )}>
            {category.lossRate.toFixed(0)}%
          </div>
          {/* Win/Loss counts */}
          <div className="flex items-center gap-1 text-[10px]">
            <span className="text-red-400">{category.count}L</span>
            <span className="text-white/20">/</span>
            <span className="text-green-400">{category.winCount}W</span>
          </div>
          <span className={cn('text-white/30 text-xs transition-transform', isExpanded && 'rotate-180')}>▼</span>
        </div>
      </button>
    
      {isExpanded && (
        <div className="px-3 pb-3 pt-2 border-t border-white/5 space-y-3 bg-slate-800/30">
          {/* Stats row */}
          <div className="flex items-center gap-2">
            <div className="flex-1 bg-red-500/10 rounded px-2 py-1.5 text-center">
              <div className="text-sm font-bold text-red-400">{category.count}</div>
              <div className="text-[9px] text-white/40">Losses</div>
            </div>
            <div className="flex-1 bg-green-500/10 rounded px-2 py-1.5 text-center">
              <div className="text-sm font-bold text-green-400">{category.winCount}</div>
              <div className="text-[9px] text-white/40">Wins</div>
            </div>
            <div className="flex-1 bg-slate-700/50 rounded px-2 py-1.5 text-center">
              <div className="text-sm font-bold text-white">{category.avgLoss.toFixed(1)}%</div>
              <div className="text-[9px] text-white/40">Avg Loss</div>
            </div>
          </div>

          {/* Conditions Section */}
          <div className="space-y-2">
            <button
              onClick={() => setShowConditions(!showConditions)}
              className="flex items-center gap-2 text-[10px] text-blue-400 hover:text-blue-300 transition-colors"
            >
              <span>{showConditions ? '▼' : '▶'}</span>
              <span className="uppercase font-medium">
                Conditions ({mappableConditions.length}/{category.conditions.length} can add)
              </span>
            </button>
            
            {showConditions && (
              <div className="space-y-2 pl-3">
                <div className="flex flex-wrap gap-1">
                  {category.conditions.map((cond, i) => (
                    <ConditionBadge key={i} condition={cond} />
                  ))}
                </div>
                
                {/* Add to Strategy buttons */}
                {hasValidConditions && (
                  <div className="flex items-center gap-2 pt-2 border-t border-white/5">
                    <span className="text-[9px] text-white/40">Add {mappableConditions.length} to strategy:</span>
                    <button
                      onClick={() => handleAddToStrategy('sell')}
                      className={cn(
                        'px-2 py-1 rounded text-[10px] font-medium transition-colors',
                        addedType === 'sell' 
                          ? 'bg-green-500/30 text-green-400' 
                          : 'bg-red-500/20 text-red-400 hover:bg-red-500/30'
                      )}
                    >
                      {addedType === 'sell' ? '✓ Added!' : '🛑 Sell Condition'}
                    </button>
                    <button
                      onClick={() => handleAddToStrategy('buy')}
                      className={cn(
                        'px-2 py-1 rounded text-[10px] font-medium transition-colors',
                        addedType === 'buy' 
                          ? 'bg-green-500/30 text-green-400' 
                          : 'bg-green-500/20 text-green-400 hover:bg-green-500/30'
                      )}
                    >
                      {addedType === 'buy' ? '✓ Added!' : '📈 Buy Condition'}
                    </button>
                  </div>
                )}
                
                {!hasValidConditions && (
                  <p className="text-[9px] text-white/30 italic">
                    Complex conditions - can't be added automatically
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Common patterns */}
          <div className="flex flex-wrap gap-1">
            {category.commonPatterns.map((pattern, i) => (
              <span 
                key={i}
                className="px-1.5 py-0.5 bg-white/5 text-white/60 text-[10px] rounded"
              >
                {pattern}
              </span>
            ))}
          </div>
        
          {/* Losing trades */}
          <div>
            <h5 className="text-[10px] text-white/40 uppercase mb-1">Losing trades</h5>
            <div className="space-y-1 max-h-[120px] overflow-y-auto">
              {category.trades.slice(0, 5).map(trade => (
                <TradeRow key={trade.tradeId} trade={trade} isLoss />
              ))}
              {category.trades.length > 5 && (
                <div className="text-[10px] text-white/30 text-center py-1">
                  +{category.trades.length - 5} more
                </div>
              )}
            </div>
          </div>

          {/* Winning trades */}
          {category.winCount > 0 && (
            <div>
              <h5 className="text-[10px] text-white/40 uppercase mb-1">Winning trades (same condition)</h5>
              <div className="space-y-1 max-h-[120px] overflow-y-auto">
                {category.winningTrades.slice(0, 5).map(trade => (
                  <TradeRow key={trade.tradeId} trade={trade} isLoss={false} />
                ))}
                {category.winningTrades.length > 5 && (
                  <div className="text-[10px] text-white/30 text-center py-1">
                    +{category.winningTrades.length - 5} more
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const TradeRow: React.FC<{ trade: TradeAnalysis; isLoss?: boolean }> = ({ trade, isLoss = true }) => {
  const [showDetails, setShowDetails] = useState(false);
  
  return (
    <div className="bg-slate-700/30 rounded px-2 py-1.5">
      <button 
        onClick={() => setShowDetails(!showDetails)}
        className="w-full flex items-center justify-between text-white"
      >
        <div className="text-[10px] text-white/60">
          {new Date(trade.entryTimestamp).toLocaleDateString()}
        </div>
        <div className={cn(
          'text-xs font-medium',
          isLoss ? 'text-red-400' : 'text-green-400'
        )}>
          {trade.pnlPercent && trade.pnlPercent > 0 ? '+' : ''}{trade.pnlPercent?.toFixed(2)}%
        </div>
      </button>
      
      {showDetails && (
        <div className="mt-2 pt-2 border-t border-white/5 grid grid-cols-2 gap-1">
          {trade.indicatorSnapshots.slice(0, 8).map((snap, i) => (
            <IndicatorBadge key={i} snapshot={snap} />
          ))}
        </div>
      )}
    </div>
  );
};

const IndicatorBadge: React.FC<{ snapshot: IndicatorSnapshot }> = ({ snapshot }) => {
  const getInterpretationColor = (interpretation: string): string => {
    if (interpretation.includes('bullish') || interpretation === 'oversold') return 'bg-green-500/10 text-green-400';
    if (interpretation.includes('bearish') || interpretation === 'overbought') return 'bg-red-500/10 text-red-400';
    if (interpretation.includes('above')) return 'bg-blue-500/10 text-blue-400';
    if (interpretation.includes('below')) return 'bg-orange-500/10 text-orange-400';
    return 'bg-white/5 text-white/60';
  };
  
  return (
    <div className={cn(
      'px-1.5 py-0.5 rounded text-[9px]',
      getInterpretationColor(snapshot.interpretation)
    )}>
      <span className="font-medium">{snapshot.name.replace(' ', '')}:</span>{' '}
      <span>{snapshot.interpretation.replace(/_/g, ' ')}</span>
    </div>
  );
};

const ComparisonTable: React.FC<{ 
  losingTrades: TradeAnalysis[]; 
  winningTrades: TradeAnalysis[];
}> = ({ losingTrades, winningTrades }) => {
  const indicators = ['RSI 14', 'ADX', 'Volume', 'EMA 50', 'MACD'];
  
  const getAverageInterpretation = (trades: TradeAnalysis[], indicatorName: string): Map<string, number> => {
    const interpretations = new Map<string, number>();
    trades.forEach(trade => {
      const snap = trade.indicatorSnapshots.find(s => s.name === indicatorName);
      if (snap) {
        const count = interpretations.get(snap.interpretation) ?? 0;
        interpretations.set(snap.interpretation, count + 1);
      }
    });
    return interpretations;
  };
  
  const getTopInterpretation = (interpretations: Map<string, number>, total: number): string => {
    let maxCount = 0;
    let topInterp = 'N/A';
    interpretations.forEach((count, interp) => {
      if (count > maxCount) {
        maxCount = count;
        topInterp = `${interp.replace(/_/g, ' ')} (${Math.round(count/total*100)}%)`;
      }
    });
    return topInterp;
  };
  
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-white/10">
            <th className="text-left py-1.5 px-2 text-white/50 font-medium">Indicator</th>
            <th className="text-left py-1.5 px-2 text-red-400/80 font-medium">Losses</th>
            <th className="text-left py-1.5 px-2 text-green-400/80 font-medium">Wins</th>
          </tr>
        </thead>
        <tbody>
          {indicators.map(indicator => {
            const losingInterps = getAverageInterpretation(losingTrades, indicator);
            const winningInterps = getAverageInterpretation(winningTrades, indicator);
            
            return (
              <tr key={indicator} className="border-b border-white/5">
                <td className="py-1.5 px-2 font-medium text-white/80">{indicator}</td>
                <td className="py-1.5 px-2 text-red-300/80 text-[11px]">
                  {getTopInterpretation(losingInterps, losingTrades.length)}
                </td>
                <td className="py-1.5 px-2 text-green-300/80 text-[11px]">
                  {getTopInterpretation(winningInterps, winningTrades.length)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

// ============= Main Component =============

export const TradeAnalysisModal: React.FC<TradeAnalysisModalProps> = ({
  isOpen,
  onClose,
  trades,
  ohlcData,
}) => {
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'categories' | 'comparison' | 'all'>('categories');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<TradeAnalysisResult | null>(null);
  
  const { activeStrategyId } = useTradingStrategyStore();
  const { addEntryCondition, addExitCondition } = useTradingStrategyStoreFn();
  
  const runAnalysis = () => {
    setIsAnalyzing(true);
    // Use setTimeout to allow UI to update before heavy computation
    setTimeout(() => {
      const result = analyzeLosingTrades(trades, ohlcData);
      setAnalysis(result);
      setIsAnalyzing(false);
    }, 100);
  };
  
  // Handle adding conditions from analysis categories
  const handleAddConditions = (conditions: AnalysisCondition[], type: 'buy' | 'sell') => {
    if (!activeStrategyId) {
      console.warn('No active strategy selected');
      return;
    }
    
    conditions.forEach(cond => {
      const strategyCondition = convertToStrategyCondition(cond);
      if (!strategyCondition) return;
      
      console.log(`Adding ${type} condition to strategy:`, strategyCondition);
      
      if (type === 'buy') {
        // Entry condition for long strategy
        addEntryCondition(activeStrategyId, strategyCondition);
      } else {
        // Exit condition
        addExitCondition(activeStrategyId, strategyCondition);
      }
    });
  };
  
  const losingCount = trades.filter(t => t.status === 'closed_loss').length;
  const winningCount = trades.filter(t => t.status === 'closed_profit').length;
  
  return (
    <Dialog 
      open={isOpen} 
      onClose={onClose}
      className={cn(
        'bg-slate-800/95 border-slate-700/50',
        analysis ? 'max-w-2xl' : 'max-w-sm'
      )}
    >
      <div className="p-5 pt-0 space-y-4">
        {/* Header */}
        <div className="text-center">
          <h2 className="text-lg font-bold text-white">🔍 Trade Analysis</h2>
          {!analysis && (
            <p className="text-xs text-white/50 mt-1">
              Find patterns in your losing trades
            </p>
          )}
        </div>

        {!analysis ? (
          /* Initial state - compact centered */
          <div className="flex flex-col items-center gap-4 py-4">
            <div className="text-center space-y-2">
              <div className="flex items-center justify-center gap-4 text-sm">
                <span className="text-red-400">{losingCount} losses</span>
                <span className="text-white/30">vs</span>
                <span className="text-green-400">{winningCount} wins</span>
              </div>
              <p className="text-xs text-white/40">
                Analyzes 20+ indicators to find common patterns
              </p>
            </div>
            
            {isAnalyzing ? (
              <div className="flex items-center gap-3">
                <Loader size={20} />
                <span className="text-white/70">Analyzing...</span>
              </div>
            ) : (
              <Button onClick={runAnalysis} disabled={losingCount === 0}>
                Run Analysis
              </Button>
            )}
            
            {losingCount === 0 && (
              <p className="text-yellow-400 text-xs">No losing trades to analyze!</p>
            )}
          </div>
        ) : (
          /* Analysis results */
          <div className="space-y-4 max-h-[70vh] overflow-y-auto">
            {/* Insights */}
            <div className="space-y-2">
              <h3 className="text-xs font-medium text-white/60 uppercase">Key Insights</h3>
              {analysis.insights.map((insight, i) => (
                <InsightCard key={i} insight={insight} />
              ))}
            </div>
            
            {/* Tabs */}
            <div className="flex gap-1 border-b border-white/10 pb-2">
              <button
                onClick={() => setActiveTab('categories')}
                className={cn(
                  'px-3 py-1.5 rounded-t text-xs transition-colors',
                  activeTab === 'categories' 
                    ? 'bg-slate-700/50 text-white border-b-2 border-blue-400' 
                    : 'text-white/50 hover:text-white'
                )}
              >
                Categories ({analysis.categories.length})
              </button>
              <button
                onClick={() => setActiveTab('comparison')}
                className={cn(
                  'px-3 py-1.5 rounded-t text-xs transition-colors',
                  activeTab === 'comparison' 
                    ? 'bg-slate-700/50 text-white border-b-2 border-blue-400' 
                    : 'text-white/50 hover:text-white'
                )}
              >
                Win vs Loss
              </button>
              <button
                onClick={() => setActiveTab('all')}
                className={cn(
                  'px-3 py-1.5 rounded-t text-xs transition-colors',
                  activeTab === 'all' 
                    ? 'bg-slate-700/50 text-white border-b-2 border-blue-400' 
                    : 'text-white/50 hover:text-white'
                )}
              >
                All Losing ({analysis.losingTrades.length})
              </button>
            </div>
            
            {/* Tab content */}
            {activeTab === 'categories' && (
              <div className="space-y-3">
                {analysis.categories.length === 0 ? (
                  <p className="text-white/50 text-center py-4 text-sm">
                    No clear patterns found in losing trades
                  </p>
                ) : (
                  analysis.categories.map(category => (
                    <CategoryCard
                      key={category.id}
                      category={category}
                      isExpanded={expandedCategory === category.id}
                      onToggle={() => setExpandedCategory(
                        expandedCategory === category.id ? null : category.id
                      )}
                      onAddConditions={handleAddConditions}
                    />
                  ))
                )}
              </div>
            )}
            
            {activeTab === 'comparison' && (
              <ComparisonTable 
                losingTrades={analysis.losingTrades}
                winningTrades={analysis.winningTrades}
              />
            )}
            
            {activeTab === 'all' && (
              <div className="space-y-2 max-h-[300px] overflow-y-auto">
                {analysis.losingTrades
                  .sort((a, b) => (a.pnlPercent ?? 0) - (b.pnlPercent ?? 0))
                  .map(trade => (
                    <TradeRow key={trade.tradeId} trade={trade} isLoss />
                  ))}
              </div>
            )}
            
            {/* Footer actions */}
            <div className="pt-3 border-t border-white/10 flex justify-between items-center">
              <button
                onClick={() => setAnalysis(null)}
                className="text-xs text-white/50 hover:text-white"
              >
                ← Run again
              </button>
              <Button size="sm" variant="ghost" onClick={onClose}>
                Close
              </Button>
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
};
