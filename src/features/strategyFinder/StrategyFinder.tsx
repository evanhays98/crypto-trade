import React, { useState, useMemo, useCallback } from 'react';
import { cn } from '@/shared/utils/cn';
import { Button } from '@/shared/components/Button';
import { Loader } from '@/shared/components/Loader';
import { useCryptoStore } from '@/features/crypto/store/cryptoStoreHooks';
import { useOHLCQuery } from '@/features/crypto/hooks/useCryptoQueries';
import { useTradingStrategyStoreFn } from '@/features/strategy/store/tradingStrategyStoreHooks';
import { runBacktest } from '@/features/strategy/services/strategyBacktest';
import { BacktestResult, Strategy } from '@/features/strategy/types/strategyTypes';
import { STRATEGY_TEMPLATES, CATEGORY_INFO, StrategyTemplate } from './services/strategyTemplates';
import { BiPlay, BiPlus, BiCheck, BiTrendingUp, BiTrendingDown, BiFilter, BiSort, BiX } from 'react-icons/bi';

// ============= Types =============

interface StrategyResult {
  template: StrategyTemplate;
  strategy: Strategy;
  backtest: BacktestResult;
}

type SortField = 'winRate' | 'totalPnl' | 'trades' | 'profitFactor' | 'maxDrawdown';
type SortDirection = 'asc' | 'desc';
type CategoryFilter = StrategyTemplate['category'] | 'all';

// ============= Result Card Component =============

interface ResultCardProps {
  result: StrategyResult;
  rank: number;
  onAddToStrategies: (strategy: Strategy) => void;
  isAdded: boolean;
}

const ResultCard: React.FC<ResultCardProps> = ({ result, rank, onAddToStrategies, isAdded }) => {
  const [expanded, setExpanded] = useState(false);
  const { template, strategy, backtest } = result;
  const { stats } = backtest;
  const categoryInfo = CATEGORY_INFO[template.category];
  
  const isProfitable = stats.totalPnlPercent > 0;
  const isGoodWinRate = stats.winRate >= 50;
  
  return (
    <div className={cn(
      'bg-slate-800/50 rounded-xl border overflow-hidden transition-colors',
      isProfitable ? 'border-green-500/20 hover:border-green-500/40' : 'border-red-500/20 hover:border-red-500/30'
    )}>
      {/* Header */}
      <div 
        className="p-4 cursor-pointer"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-start justify-between gap-4">
          {/* Left: Rank + Name */}
          <div className="flex items-center gap-3">
            <div className={cn(
              'w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold',
              rank <= 3 ? 'bg-yellow-500/20 text-yellow-400' : 'bg-slate-700 text-white/60'
            )}>
              {rank}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg">{categoryInfo.icon}</span>
                <h3 className="text-white font-semibold">{template.name}</h3>
              </div>
              <p className="text-xs text-white/50 mt-0.5">{template.description}</p>
            </div>
          </div>
          
          {/* Right: Key Stats */}
          <div className="flex items-center gap-4">
            {/* Win Rate */}
            <div className="text-center">
              <div className={cn(
                'text-lg font-bold',
                isGoodWinRate ? 'text-green-400' : 'text-red-400'
              )}>
                {stats.winRate.toFixed(1)}%
              </div>
              <div className="text-[10px] text-white/40">Win Rate</div>
            </div>
            
            {/* Total PnL */}
            <div className="text-center">
              <div className={cn(
                'text-lg font-bold flex items-center gap-1',
                isProfitable ? 'text-green-400' : 'text-red-400'
              )}>
                {isProfitable ? <BiTrendingUp /> : <BiTrendingDown />}
                {stats.totalPnlPercent > 0 ? '+' : ''}{stats.totalPnlPercent.toFixed(1)}%
              </div>
              <div className="text-[10px] text-white/40">Total PnL</div>
            </div>
            
            {/* Trades */}
            <div className="text-center">
              <div className="text-lg font-bold text-white">
                {stats.totalTrades}
              </div>
              <div className="text-[10px] text-white/40">Trades</div>
            </div>
            
            {/* Expand indicator */}
            <span className={cn('text-white/30 transition-transform', expanded && 'rotate-180')}>▼</span>
          </div>
        </div>
      </div>
      
      {/* Expanded Details */}
      {expanded && (
        <div className="px-4 pb-4 pt-2 border-t border-white/5 space-y-4">
          {/* Stats Grid */}
          <div className="grid grid-cols-5 gap-3">
            <StatBox label="Winning" value={stats.winningTrades} color="text-green-400" />
            <StatBox label="Losing" value={stats.losingTrades} color="text-red-400" />
            <StatBox label="Avg PnL" value={`${stats.averagePnlPercent.toFixed(2)}%`} color={stats.averagePnlPercent >= 0 ? 'text-green-400' : 'text-red-400'} />
            <StatBox label="Max DD" value={`-${stats.maxDrawdownPercent.toFixed(1)}%`} color="text-orange-400" />
            <StatBox label="Profit Factor" value={stats.profitFactor.toFixed(2)} color={stats.profitFactor >= 1 ? 'text-green-400' : 'text-red-400'} />
          </div>
          
          {/* Strategy Settings */}
          <div className="flex flex-wrap gap-2">
            <span className="px-2 py-1 bg-slate-700/50 rounded text-xs text-white/70">
              TP: {strategy.takeProfitPercent}%
            </span>
            <span className="px-2 py-1 bg-slate-700/50 rounded text-xs text-white/70">
              SL: {strategy.stopLossPercent}%
            </span>
            {strategy.trailingStopPercent && (
              <span className="px-2 py-1 bg-slate-700/50 rounded text-xs text-white/70">
                Trailing: {strategy.trailingStopPercent}%
              </span>
            )}
            <span className="px-2 py-1 bg-blue-500/20 rounded text-xs text-blue-400">
              {strategy.entryConditions.length} entry conditions
            </span>
            {strategy.exitConditions.length > 0 && (
              <span className="px-2 py-1 bg-purple-500/20 rounded text-xs text-purple-400">
                {strategy.exitConditions.length} exit signals
              </span>
            )}
          </div>
          
          {/* Add Button */}
          <div className="flex justify-end">
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (!isAdded) onAddToStrategies(strategy);
              }}
              disabled={isAdded}
              className={cn(
                'flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors',
                isAdded
                  ? 'bg-green-500/20 text-green-400 cursor-default'
                  : 'bg-blue-500/20 text-blue-400 hover:bg-blue-500/30'
              )}
            >
              {isAdded ? (
                <>
                  <BiCheck size={18} />
                  Added to Strategies
                </>
              ) : (
                <>
                  <BiPlus size={18} />
                  Add to My Strategies
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const StatBox: React.FC<{ label: string; value: string | number; color?: string }> = ({ 
  label, value, color = 'text-white' 
}) => (
  <div className="bg-slate-700/30 rounded-lg p-2 text-center">
    <div className={cn('text-sm font-bold', color)}>{value}</div>
    <div className="text-[10px] text-white/40">{label}</div>
  </div>
);

// ============= Main Component =============

export const StrategyFinder: React.FC = () => {
  const { selectedCoin, candleInterval } = useCryptoStore();
  const { data: ohlcData = [] } = useOHLCQuery(selectedCoin?.symbol ?? null, candleInterval);
  const { importStrategy } = useTradingStrategyStoreFn();
  
  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState<StrategyResult[]>([]);
  const [addedStrategies, setAddedStrategies] = useState<Set<string>>(new Set());
  
  // Filters & Sorting
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [sortField, setSortField] = useState<SortField>('totalPnl');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [showOnlyProfitable, setShowOnlyProfitable] = useState(false);
  
  // Run all strategy backtests
  const runAllBacktests = useCallback(async () => {
    if (!ohlcData || ohlcData.length < 100) return;
    
    setIsRunning(true);
    setResults([]);
    setProgress(0);
    
    const allResults: StrategyResult[] = [];
    const total = STRATEGY_TEMPLATES.length;
    
    for (let i = 0; i < total; i++) {
      const template = STRATEGY_TEMPLATES[i];
      const strategy = template.createStrategy();
      
      // Run backtest
      try {
        const backtest = runBacktest(strategy, ohlcData);
        allResults.push({ template, strategy, backtest });
      } catch (error) {
        console.error(`Backtest failed for ${template.name}:`, error);
      }
      
      setProgress(((i + 1) / total) * 100);
      
      // Small delay to allow UI updates
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    
    setResults(allResults);
    setIsRunning(false);
  }, [ohlcData]);
  
  // Filter and sort results
  const filteredResults = useMemo(() => {
    let filtered = [...results];
    
    // Category filter
    if (categoryFilter !== 'all') {
      filtered = filtered.filter(r => r.template.category === categoryFilter);
    }
    
    // Profitable filter
    if (showOnlyProfitable) {
      filtered = filtered.filter(r => r.backtest.stats.totalPnlPercent > 0);
    }
    
    // Sort
    filtered.sort((a, b) => {
      let aVal: number, bVal: number;
      
      switch (sortField) {
        case 'winRate':
          aVal = a.backtest.stats.winRate;
          bVal = b.backtest.stats.winRate;
          break;
        case 'totalPnl':
          aVal = a.backtest.stats.totalPnlPercent;
          bVal = b.backtest.stats.totalPnlPercent;
          break;
        case 'trades':
          aVal = a.backtest.stats.totalTrades;
          bVal = b.backtest.stats.totalTrades;
          break;
        case 'profitFactor':
          aVal = a.backtest.stats.profitFactor;
          bVal = b.backtest.stats.profitFactor;
          break;
        case 'maxDrawdown':
          aVal = -a.backtest.stats.maxDrawdownPercent;
          bVal = -b.backtest.stats.maxDrawdownPercent;
          break;
        default:
          aVal = 0;
          bVal = 0;
      }
      
      return sortDirection === 'desc' ? bVal - aVal : aVal - bVal;
    });
    
    return filtered;
  }, [results, categoryFilter, sortField, sortDirection, showOnlyProfitable]);
  
  // Add strategy handler
  const handleAddStrategy = useCallback((strategy: Strategy) => {
    // Import the full strategy with all conditions
    importStrategy({
      name: strategy.name,
      direction: strategy.direction,
      entryConditions: strategy.entryConditions,
      exitConditions: strategy.exitConditions,
      takeProfitPercent: strategy.takeProfitPercent,
      stopLossPercent: strategy.stopLossPercent,
      trailingStopPercent: strategy.trailingStopPercent,
    });
    setAddedStrategies(prev => new Set([...prev, strategy.id]));
  }, [importStrategy]);
  
  // Stats summary
  const summary = useMemo(() => {
    if (results.length === 0) return null;
    
    const profitable = results.filter(r => r.backtest.stats.totalPnlPercent > 0).length;
    const bestResult = [...results].sort((a, b) => 
      b.backtest.stats.totalPnlPercent - a.backtest.stats.totalPnlPercent
    )[0];
    const bestWinRate = [...results].sort((a, b) => 
      b.backtest.stats.winRate - a.backtest.stats.winRate
    )[0];
    
    return {
      total: results.length,
      profitable,
      unprofitable: results.length - profitable,
      bestPnl: bestResult,
      bestWinRate,
    };
  }, [results]);
  
  const hasData = ohlcData && ohlcData.length >= 100;
  
  return (
    <div className="h-full flex flex-col bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      {/* Header */}
      <div className="p-4 border-b border-white/10">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-white flex items-center gap-2">
              🔍 Strategy Finder
            </h1>
            <p className="text-sm text-white/50 mt-1">
              Test {STRATEGY_TEMPLATES.length} strategies and find the best performers
            </p>
          </div>
          
          <div className="flex items-center gap-3">
            {!hasData && (
              <span className="text-sm text-orange-400">
                Load chart data first (100+ candles needed)
              </span>
            )}
            
            <Button
              onClick={runAllBacktests}
              disabled={!hasData || isRunning}
              className="flex items-center gap-2"
            >
              {isRunning ? (
                <>
                  <Loader size={16} />
                  Testing... {progress.toFixed(0)}%
                </>
              ) : (
                <>
                  <BiPlay size={18} />
                  Run All Tests
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
      
      {/* Results */}
      <div className="flex-1 overflow-auto p-4">
        {results.length === 0 ? (
          <div className="h-full flex items-center justify-center">
            <div className="text-center space-y-4">
              <div className="text-6xl">🎯</div>
              <h2 className="text-xl font-semibold text-white">Find Your Best Strategy</h2>
              <p className="text-white/50 max-w-md">
                Click "Run All Tests" to backtest {STRATEGY_TEMPLATES.length} different strategies
                on your current chart data and compare their performance.
              </p>
              <div className="flex flex-wrap justify-center gap-2 mt-4">
                {Object.entries(CATEGORY_INFO).map(([key, info]) => (
                  <span key={key} className="px-3 py-1 bg-slate-700/50 rounded-full text-sm text-white/70">
                    {info.icon} {info.label}
                  </span>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Summary */}
            {summary && (
              <div className="bg-slate-800/50 rounded-xl p-4 border border-white/10">
                <div className="grid grid-cols-4 gap-4">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-white">{summary.total}</div>
                    <div className="text-xs text-white/50">Strategies Tested</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-green-400">{summary.profitable}</div>
                    <div className="text-xs text-white/50">Profitable</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-red-400">{summary.unprofitable}</div>
                    <div className="text-xs text-white/50">Unprofitable</div>
                  </div>
                  <div className="text-center">
                    <div className="text-lg font-bold text-yellow-400">
                      🏆 {summary.bestPnl?.template.name}
                    </div>
                    <div className="text-xs text-white/50">
                      Best: +{summary.bestPnl?.backtest.stats.totalPnlPercent.toFixed(1)}%
                    </div>
                  </div>
                </div>
              </div>
            )}
            
            {/* Filters */}
            <div className="flex items-center gap-4 flex-wrap">
              {/* Category Filter */}
              <div className="flex items-center gap-2">
                <BiFilter className="text-white/50" />
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value as CategoryFilter)}
                  className="bg-slate-700 text-white text-sm rounded-lg px-3 py-1.5 border border-white/10"
                >
                  <option value="all">All Categories</option>
                  {Object.entries(CATEGORY_INFO).map(([key, info]) => (
                    <option key={key} value={key}>{info.icon} {info.label}</option>
                  ))}
                </select>
              </div>
              
              {/* Sort */}
              <div className="flex items-center gap-2">
                <BiSort className="text-white/50" />
                <select
                  value={sortField}
                  onChange={(e) => setSortField(e.target.value as SortField)}
                  className="bg-slate-700 text-white text-sm rounded-lg px-3 py-1.5 border border-white/10"
                >
                  <option value="totalPnl">Total PnL</option>
                  <option value="winRate">Win Rate</option>
                  <option value="profitFactor">Profit Factor</option>
                  <option value="trades">Trade Count</option>
                  <option value="maxDrawdown">Max Drawdown</option>
                </select>
                <button
                  onClick={() => setSortDirection(d => d === 'desc' ? 'asc' : 'desc')}
                  className="px-2 py-1.5 bg-slate-700 rounded-lg text-white/70 hover:text-white"
                >
                  {sortDirection === 'desc' ? '↓' : '↑'}
                </button>
              </div>
              
              {/* Profitable Only Toggle */}
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showOnlyProfitable}
                  onChange={(e) => setShowOnlyProfitable(e.target.checked)}
                  className="w-4 h-4 rounded bg-slate-700 border-white/20"
                />
                <span className="text-sm text-white/70">Profitable only</span>
              </label>
              
              {/* Results count */}
              <span className="text-sm text-white/40 ml-auto">
                Showing {filteredResults.length} of {results.length}
              </span>
            </div>
            
            {/* Results List */}
            <div className="space-y-3">
              {filteredResults.map((result, index) => (
                <ResultCard
                  key={result.template.id}
                  result={result}
                  rank={index + 1}
                  onAddToStrategies={handleAddStrategy}
                  isAdded={addedStrategies.has(result.strategy.id)}
                />
              ))}
            </div>
            
            {filteredResults.length === 0 && (
              <div className="text-center py-8 text-white/50">
                No strategies match the current filters
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
