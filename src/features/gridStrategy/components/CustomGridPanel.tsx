import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { cn } from '@/shared/utils/cn';
import { 
  BiPlus, BiTrash, BiRefresh, BiInfoCircle, BiDollar
} from 'react-icons/bi';
import { 
  useCustomGridStrategyStore, 
  useCustomGridStrategyStoreFn 
} from '@/features/gridStrategy/store/gridStrategyStoreHooks';
import { 
  CustomGridConfig, 
  CustomGridBacktestResult,
} from '@/features/gridStrategy/types/gridTypes';
import { 
  simulateCustomGridTrades,
  getCustomGridInfo,
  validateCustomGridConfig,
} from '@/features/gridStrategy/services/customGridBacktest';
import { OHLCPoint } from '@/features/crypto/types/crypto';

// ============= Helper Functions =============

const formatPrice = (price: number): string => {
  if (price >= 1000) return `$${price.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
  if (price >= 1) return `$${price.toFixed(2)}`;
  return `$${price.toFixed(6)}`;
};

const formatPercent = (value: number): string => {
  const sign = value >= 0 ? '+' : '';
  return `${sign}${value.toFixed(2)}%`;
};

const formatMoney = (value: number): string => {
  const sign = value >= 0 ? '+' : '';
  return `${sign}$${Math.abs(value).toFixed(2)}`;
};

// ============= Custom Grid Config Editor =============

interface CustomGridConfigEditorProps {
  config: CustomGridConfig;
  maxPrice: number;
  usingAth: boolean;
  onRunBacktest: () => void;
}

const CustomGridConfigEditor: React.FC<CustomGridConfigEditorProps> = ({ 
  config, 
  maxPrice,
  usingAth,
  onRunBacktest,
}) => {
  const { 
    updateCustomGridName, 
    updateCustomGridSpacing, 
    updateCustomGridStopAt,
    updateCustomGridInvestment,
    updateCustomGridFees,
    updateCustomGridStopLoss,
    deleteCustomGrid,
  } = useCustomGridStrategyStoreFn();
  
  const [localConfig, setLocalConfig] = useState({
    name: config.name,
    gridSpacingPercent: config.gridSpacingPercent.toString(),
    stopAtPercent: config.stopAtPercent.toString(),
    totalInvestment: config.totalInvestment.toString(),
    feePercent: (config.feePercent ?? 0.1).toString(),
    stopLossEnabled: config.stopLossEnabled ?? false,
    stopLossPercent: (config.stopLossPercent ?? 10).toString(),
  });
  
  useEffect(() => {
    setLocalConfig({
      name: config.name,
      gridSpacingPercent: config.gridSpacingPercent.toString(),
      stopAtPercent: config.stopAtPercent.toString(),
      totalInvestment: config.totalInvestment.toString(),
      feePercent: (config.feePercent ?? 0.1).toString(),
      stopLossEnabled: config.stopLossEnabled ?? false,
      stopLossPercent: (config.stopLossPercent ?? 10).toString(),
    });
  }, [config]);
  
  // Calculate grid info preview
  const gridInfo = useMemo(() => {
    const spacing = parseFloat(localConfig.gridSpacingPercent) || 1;
    const stopAt = parseFloat(localConfig.stopAtPercent) || 10;
    const investment = parseFloat(localConfig.totalInvestment) || 1000;
    
    if (maxPrice > 0) {
      return getCustomGridInfo(maxPrice, spacing, stopAt, investment);
    }
    return { gridCount: 0, minPrice: 0, investmentPerLevel: 0, profitPerGrid: spacing };
  }, [maxPrice, localConfig]);
  
  const handleApply = () => {
    const spacing = parseFloat(localConfig.gridSpacingPercent);
    const stopAt = parseFloat(localConfig.stopAtPercent);
    const investment = parseFloat(localConfig.totalInvestment);
    const fee = parseFloat(localConfig.feePercent);
    const stopLoss = parseFloat(localConfig.stopLossPercent);
    
    if (!isNaN(spacing) && spacing > 0 && spacing <= 50) {
      updateCustomGridSpacing(config.id, spacing);
    }
    if (!isNaN(stopAt) && stopAt > 0 && stopAt < 100) {
      updateCustomGridStopAt(config.id, stopAt);
    }
    if (!isNaN(investment) && investment > 0) {
      updateCustomGridInvestment(config.id, investment);
    }
    if (!isNaN(fee) && fee >= 0) {
      updateCustomGridFees(config.id, fee);
    }
    if (!isNaN(stopLoss) && stopLoss > 0) {
      updateCustomGridStopLoss(config.id, localConfig.stopLossEnabled, stopLoss);
    }
    if (localConfig.name.trim()) {
      updateCustomGridName(config.id, localConfig.name.trim());
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <input
          type="text"
          value={localConfig.name}
          onChange={(e) => setLocalConfig(prev => ({ ...prev, name: e.target.value }))}
          className="bg-transparent text-white font-medium text-lg outline-none border-b border-transparent hover:border-white/20 focus:border-blue-500"
        />
        <button
          onClick={() => deleteCustomGrid(config.id)}
          className="p-2 text-white/40 hover:text-red-400 transition-colors"
        >
          <BiTrash size={18} />
        </button>
      </div>
      
      {/* Explanation */}
      <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg">
        <div className="flex items-start gap-2">
          <BiInfoCircle className="text-blue-400 mt-0.5 shrink-0" size={16} />
          <div className="text-xs text-white/70">
            <strong className="text-blue-400">Custom Grid</strong> crée des niveaux espacés d'un pourcentage fixe, 
            du prix maximum jusqu'à un seuil minimum. Plus simple à configurer que le grid classique.
          </div>
        </div>
      </div>
      
      {/* Grid Configuration */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-white/50 text-xs mb-1 block">
            Grid Spacing (%)
          </label>
          <input
            type="number"
            value={localConfig.gridSpacingPercent}
            onChange={(e) => setLocalConfig(prev => ({ ...prev, gridSpacingPercent: e.target.value }))}
            className="w-full px-3 py-2 bg-slate-700/50 text-white rounded-lg border border-white/10 outline-none focus:border-blue-500"
            min={0.1}
            max={50}
            step={0.1}
          />
          <div className="text-white/30 text-xs mt-1">Écart entre les lignes</div>
        </div>
        <div>
          <label className="text-white/50 text-xs mb-1 block">
            Stop at (% du max)
          </label>
          <input
            type="number"
            value={localConfig.stopAtPercent}
            onChange={(e) => setLocalConfig(prev => ({ ...prev, stopAtPercent: e.target.value }))}
            className="w-full px-3 py-2 bg-slate-700/50 text-white rounded-lg border border-white/10 outline-none focus:border-blue-500"
            min={1}
            max={99}
            step={1}
          />
          <div className="text-white/30 text-xs mt-1">Limite basse de la grille</div>
        </div>
        <div>
          <label className="text-white/50 text-xs mb-1 block">Investment ($)</label>
          <input
            type="number"
            value={localConfig.totalInvestment}
            onChange={(e) => setLocalConfig(prev => ({ ...prev, totalInvestment: e.target.value }))}
            className="w-full px-3 py-2 bg-slate-700/50 text-white rounded-lg border border-white/10 outline-none focus:border-blue-500"
            min={0}
          />
        </div>
        <div>
          <label className="text-white/50 text-xs mb-1 block">Fee (%)</label>
          <div className="flex gap-1">
            <input
              type="number"
              value={localConfig.feePercent}
              onChange={(e) => setLocalConfig(prev => ({ ...prev, feePercent: e.target.value }))}
              className="flex-1 px-3 py-2 bg-slate-700/50 text-white rounded-lg border border-white/10 outline-none focus:border-blue-500"
              min={0}
              max={5}
              step={0.01}
            />
            <button
              onClick={() => setLocalConfig(prev => ({ ...prev, feePercent: '0.1' }))}
              className={cn(
                'px-2 py-1 text-xs rounded transition-colors',
                localConfig.feePercent === '0.1' ? 'bg-blue-500 text-white' : 'bg-slate-700 text-white/60'
              )}
            >
              0.1%
            </button>
          </div>
        </div>
      </div>
      
      {/* Stop Loss Configuration */}
      <div className="p-3 bg-slate-700/30 rounded-lg space-y-3">
        <div className="flex items-center justify-between">
          <label className="text-white/70 text-sm font-medium">Stop Loss</label>
          <button
            onClick={() => setLocalConfig(prev => ({ ...prev, stopLossEnabled: !prev.stopLossEnabled }))}
            className={cn(
              'px-3 py-1 text-xs rounded-lg transition-colors',
              localConfig.stopLossEnabled 
                ? 'bg-red-500 text-white' 
                : 'bg-slate-600 text-white/60'
            )}
          >
            {localConfig.stopLossEnabled ? 'Activé' : 'Désactivé'}
          </button>
        </div>
        
        {localConfig.stopLossEnabled && (
          <>
            <div>
              <label className="text-white/50 text-xs mb-1 block">Stop Loss (%)</label>
              <input
                type="number"
                value={localConfig.stopLossPercent}
                onChange={(e) => setLocalConfig(prev => ({ ...prev, stopLossPercent: e.target.value }))}
                className="w-full px-3 py-2 bg-slate-700/50 text-white rounded-lg border border-white/10 outline-none focus:border-red-500"
                min={1}
                max={50}
                step={1}
              />
              <div className="text-white/30 text-xs mt-1">Vend si le prix baisse de X% après achat</div>
            </div>
            
            <div className="flex gap-2 flex-wrap">
              {[5, 10, 15, 20, 30].map(val => (
                <button
                  key={val}
                  onClick={() => setLocalConfig(prev => ({ ...prev, stopLossPercent: val.toString() }))}
                  className={cn(
                    'px-3 py-1.5 text-xs rounded-lg transition-colors',
                    parseFloat(localConfig.stopLossPercent) === val
                      ? 'bg-red-500 text-white'
                      : 'bg-slate-700/50 text-white/60 hover:text-white'
                  )}
                >
                  -{val}%
                </button>
              ))}
            </div>
            
            <div className="p-2 bg-red-500/10 border border-red-500/20 rounded text-xs text-red-400">
              ⚠️ Stop loss vend automatiquement si une position perd plus de {localConfig.stopLossPercent}%
            </div>
          </>
        )}
      </div>
      
      {/* Quick Presets for Stop At */}
      <div>
        <label className="text-white/50 text-xs mb-2 block">Presets Stop At</label>
        <div className="flex gap-2 flex-wrap">
          {[1, 5, 10, 20, 50].map(val => (
            <button
              key={val}
              onClick={() => setLocalConfig(prev => ({ ...prev, stopAtPercent: val.toString() }))}
              className={cn(
                'px-3 py-1.5 text-xs rounded-lg transition-colors',
                parseFloat(localConfig.stopAtPercent) === val
                  ? 'bg-blue-500 text-white'
                  : 'bg-slate-700/50 text-white/60 hover:text-white'
              )}
            >
              {val}%
            </button>
          ))}
        </div>
      </div>
      
      {/* Grid Info Preview */}
      <div className="grid grid-cols-4 gap-2 p-3 bg-slate-700/30 rounded-lg">
        <div className="text-center">
          <div className="text-white/40 text-xs">Grid Count</div>
          <div className="text-white font-medium">{gridInfo.gridCount}</div>
        </div>
        <div className="text-center">
          <div className="text-white/40 text-xs">
            Prix Max {usingAth && <span className="text-yellow-400">(ATH)</span>}
          </div>
          <div className="text-white font-medium">{formatPrice(maxPrice)}</div>
        </div>
        <div className="text-center">
          <div className="text-white/40 text-xs">Prix Min</div>
          <div className="text-white font-medium">{formatPrice(gridInfo.minPrice)}</div>
        </div>
        <div className="text-center">
          <div className="text-white/40 text-xs">$/Niveau</div>
          <div className="text-white font-medium">${gridInfo.investmentPerLevel.toFixed(2)}</div>
        </div>
      </div>
      
      {/* ATH Info */}
      {usingAth && (
        <div className="p-2 bg-yellow-500/10 border border-yellow-500/20 rounded-lg">
          <div className="text-yellow-400 text-xs flex items-center gap-1">
            <BiInfoCircle size={14} />
            <span>Prix max basé sur l'ATH historique (All-Time High) de la crypto</span>
          </div>
        </div>
      )}
      
      {/* Warning if too many grids */}
      {gridInfo.gridCount > 500 && (
        <div className="p-3 bg-orange-500/10 border border-orange-500/20 rounded-lg">
          <div className="text-orange-400 text-xs">
            ⚠️ {gridInfo.gridCount} niveaux = ${gridInfo.investmentPerLevel.toFixed(2)} par niveau. 
            Augmente le spacing % ou le Stop At % pour réduire.
          </div>
        </div>
      )}
      
      {/* Action Buttons */}
      <div className="flex gap-2">
        <button
          onClick={handleApply}
          className="flex-1 px-4 py-2 bg-slate-600 hover:bg-slate-500 text-white rounded-lg transition-colors"
        >
          Apply Changes
        </button>
        <button
          onClick={onRunBacktest}
          className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors flex items-center justify-center gap-2"
        >
          <BiRefresh size={18} />
          Run Backtest
        </button>
      </div>
    </div>
  );
};

// ============= Custom Grid Backtest Results =============

interface CustomGridBacktestResultsProps {
  result: CustomGridBacktestResult;
  config: CustomGridConfig;
}

const CustomGridBacktestResults: React.FC<CustomGridBacktestResultsProps> = ({ result, config }) => {
  const { stats } = result;
  const hasFees = (config.feePercent ?? 0) > 0;
  const feesEatProfit = hasFees && stats.grossProfitAbsolute > 0 && stats.totalProfitAbsolute <= 0;
  
  return (
    <div className="space-y-4">
      {/* Computed Range Info */}
      <div className="p-3 bg-slate-700/30 rounded-lg">
        <div className="text-white/40 text-xs mb-2">Range Calculé</div>
        <div className="grid grid-cols-3 gap-2 text-sm">
          <div>
            <div className="text-white/50 text-xs">Prix Max</div>
            <div className="text-white font-medium">{formatPrice(result.computedUpperPrice)}</div>
          </div>
          <div>
            <div className="text-white/50 text-xs">Prix Min</div>
            <div className="text-white font-medium">{formatPrice(result.computedLowerPrice)}</div>
          </div>
          <div>
            <div className="text-white/50 text-xs">Niveaux</div>
            <div className="text-white font-medium">{result.computedGridCount}</div>
          </div>
        </div>
      </div>
      
      {/* Main Stats */}
      <div className="grid grid-cols-2 gap-3">
        <div className="p-4 bg-slate-700/30 rounded-lg">
          <div className="text-white/40 text-xs mb-1">
            {hasFees ? 'Net Profit (après frais)' : 'Total Profit'}
          </div>
          <div className={cn(
            'text-2xl font-bold',
            stats.totalProfitAbsolute >= 0 ? 'text-green-400' : 'text-red-400'
          )}>
            {formatMoney(stats.totalProfitAbsolute)}
          </div>
          <div className={cn(
            'text-sm',
            stats.totalProfitPercent >= 0 ? 'text-green-400/70' : 'text-red-400/70'
          )}>
            {formatPercent(stats.totalProfitPercent)}
          </div>
        </div>
        
        <div className="p-4 bg-slate-700/30 rounded-lg">
          <div className="text-white/40 text-xs mb-1">ROI</div>
          <div className={cn(
            'text-2xl font-bold',
            stats.roi >= 0 ? 'text-green-400' : 'text-red-400'
          )}>
            {formatPercent(stats.roi)}
          </div>
          <div className="text-white/50 text-sm">
            Final: ${stats.finalValue.toFixed(2)}
          </div>
        </div>
      </div>
      
      {/* Fee Impact */}
      {hasFees && stats.totalRoundTrips > 0 && (
        <div className={cn(
          'p-4 rounded-lg border',
          feesEatProfit 
            ? 'bg-red-500/10 border-red-500/20' 
            : 'bg-slate-700/30 border-white/10'
        )}>
          <div className="text-white/40 text-xs mb-2 flex items-center gap-1">
            <BiDollar size={14} />
            Impact des Frais
          </div>
          <div className="grid grid-cols-3 gap-3 text-sm">
            <div>
              <div className="text-white/50 text-xs">Profit Brut</div>
              <div className="text-green-400 font-medium">
                {formatMoney(stats.grossProfitAbsolute)}
              </div>
            </div>
            <div>
              <div className="text-white/50 text-xs">Total Frais</div>
              <div className="text-red-400 font-medium">
                -${stats.totalFeesAbsolute.toFixed(2)}
              </div>
            </div>
            <div>
              <div className="text-white/50 text-xs">Fee Max</div>
              <div className="text-white font-medium">
                {stats.breakEvenFeePercent.toFixed(3)}%
              </div>
            </div>
          </div>
          
          {feesEatProfit && (
            <div className="mt-3 p-2 bg-red-500/20 rounded text-red-400 text-xs">
              ⚠️ Les frais dépassent les profits! Augmente le spacing % pour plus de profit par trade.
            </div>
          )}
        </div>
      )}
      
      {/* Stop Loss Stats */}
      {config.stopLossEnabled && result.stopLossTriggered > 0 && (
        <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-lg">
          <div className="text-red-400 text-xs mb-2 flex items-center gap-1">
            ⚠️ Stop Loss Déclenché
          </div>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <div className="text-white/50 text-xs">Nombre de SL</div>
              <div className="text-red-400 font-medium">
                {result.stopLossTriggered} trades
              </div>
            </div>
            <div>
              <div className="text-white/50 text-xs">Perte SL Totale</div>
              <div className="text-red-400 font-medium">
                -${result.stopLossTotal.toFixed(2)}
              </div>
            </div>
          </div>
          <div className="mt-2 text-white/50 text-xs">
            {((result.stopLossTriggered / stats.totalRoundTrips) * 100).toFixed(1)}% des trades ont touché le stop loss de -{config.stopLossPercent}%
          </div>
        </div>
      )}
      
      {/* Grid vs Hold */}
      <div className="p-4 bg-slate-700/30 rounded-lg">
        <div className="text-white/40 text-xs mb-2">Grid vs Buy & Hold</div>
        <div className="flex items-center justify-between">
          <div>
            <span className="text-white/60 text-sm">Grid: </span>
            <span className={cn(
              'font-medium',
              stats.totalProfitPercent >= 0 ? 'text-green-400' : 'text-red-400'
            )}>
              {formatPercent(stats.totalProfitPercent)}
            </span>
          </div>
          <div>
            <span className="text-white/60 text-sm">Hold: </span>
            <span className={cn(
              'font-medium',
              stats.holdReturn >= 0 ? 'text-green-400' : 'text-red-400'
            )}>
              {formatPercent(stats.holdReturn)}
            </span>
          </div>
          <div className={cn(
            'px-2 py-1 rounded text-sm font-medium',
            stats.gridVsHoldDiff >= 0 ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
          )}>
            {stats.gridVsHoldDiff >= 0 ? 'Grid gagne' : 'Hold gagne'}
          </div>
        </div>
      </div>
      
      {/* Trade Stats */}
      <div className="grid grid-cols-4 gap-2">
        <div className="p-3 bg-slate-700/30 rounded-lg text-center">
          <div className="text-white/40 text-xs">Round Trips</div>
          <div className="text-white font-medium text-lg">{stats.totalRoundTrips}</div>
        </div>
        <div className="p-3 bg-slate-700/30 rounded-lg text-center">
          <div className="text-white/40 text-xs">Avg/Trade</div>
          <div className="text-green-400 font-medium text-lg">
            ${stats.averageProfitPerTrade.toFixed(2)}
          </div>
        </div>
        <div className="p-3 bg-slate-700/30 rounded-lg text-center">
          <div className="text-white/40 text-xs">Max DD</div>
          <div className="text-red-400 font-medium text-lg">
            {stats.maxDrawdownPercent.toFixed(1)}%
          </div>
        </div>
        <div className="p-3 bg-slate-700/30 rounded-lg text-center">
          <div className="text-white/40 text-xs">Range Used</div>
          <div className="text-white font-medium text-lg">
            {stats.priceRangeCoverage.toFixed(0)}%
          </div>
        </div>
      </div>
    </div>
  );
};

// ============= Main Custom Grid Panel =============

interface CustomGridPanelProps {
  ohlcData: OHLCPoint[];
  athPrice?: number | null;
  className?: string;
}

export const CustomGridPanel: React.FC<CustomGridPanelProps> = ({
  ohlcData,
  athPrice,
  className,
}) => {
  const store = useCustomGridStrategyStore();
  const { 
    createCustomGrid, 
    setActiveCustomGrid,
    setCustomBacktestResult,
    setIsBacktesting,
  } = useCustomGridStrategyStoreFn();
  
  // Use ATH if provided, otherwise fall back to OHLC max
  const maxPrice = useMemo(() => {
    if (athPrice && athPrice > 0) return athPrice;
    if (ohlcData.length === 0) return 0;
    return Math.max(...ohlcData.map(c => c.high));
  }, [ohlcData, athPrice]);
  
  // Info about which price source is used
  const usingAth = Boolean(athPrice && athPrice > 0);
  
  const activeGrid = useMemo(() => 
    store.customGridConfigs.find(g => g.id === store.activeCustomGridId) ?? null,
    [store.customGridConfigs, store.activeCustomGridId]
  );
  
  const backtestResult = useMemo(() => 
    store.activeCustomGridId ? store.customBacktestResults.get(store.activeCustomGridId) : undefined,
    [store.activeCustomGridId, store.customBacktestResults]
  );
  
  // Create new custom grid
  const handleCreateGrid = useCallback(() => {
    createCustomGrid(
      `Custom Grid ${store.customGridConfigs.length + 1}`,
      1,    // 1% spacing default
      10,   // 10% stop at default
      1000, // $1000 default investment
      0.1,  // 0.1% fee default
    );
  }, [createCustomGrid, store.customGridConfigs.length]);
  
  // Run backtest
  const handleRunBacktest = useCallback(() => {
    if (!activeGrid || ohlcData.length === 0) return;
    
    setIsBacktesting(true);
    
    // Run in next tick to allow UI update
    setTimeout(() => {
      const result = simulateCustomGridTrades(ohlcData, activeGrid);
      setCustomBacktestResult(activeGrid.id, result);
      setIsBacktesting(false);
    }, 10);
  }, [activeGrid, ohlcData, setCustomBacktestResult, setIsBacktesting]);
  
  // Auto-run backtest when config changes
  useEffect(() => {
    if (activeGrid && ohlcData.length > 0 && !backtestResult) {
      const timer = setTimeout(() => {
        handleRunBacktest();
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [activeGrid, ohlcData.length, backtestResult, handleRunBacktest]);
  
  return (
    <div className={cn('space-y-4', className)}>
      {/* Grid Selector / Creator */}
      <div className="flex items-center gap-2">
        <select
          value={store.activeCustomGridId ?? ''}
          onChange={(e) => setActiveCustomGrid(e.target.value || null)}
          className="flex-1 px-3 py-2 bg-slate-700/50 text-white rounded-lg border border-white/10 outline-none"
        >
          <option value="">Sélectionner un Custom Grid...</option>
          {store.customGridConfigs.map(g => (
            <option key={g.id} value={g.id}>{g.name}</option>
          ))}
        </select>
        <button
          onClick={handleCreateGrid}
          className="p-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors"
        >
          <BiPlus size={20} />
        </button>
      </div>
      
      {/* No Grid Selected */}
      {!activeGrid && (
        <div className="text-center py-8 text-white/50">
          <p>Aucun custom grid sélectionné</p>
          <button
            onClick={handleCreateGrid}
            className="mt-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors"
          >
            Créer un Custom Grid
          </button>
        </div>
      )}
      
      {/* Active Grid Editor */}
      {activeGrid && (
        <CustomGridConfigEditor
          config={activeGrid}
          maxPrice={maxPrice}
          usingAth={usingAth}
          onRunBacktest={handleRunBacktest}
        />
      )}
      
      {/* Loading */}
      {store.isBacktesting && (
        <div className="text-center py-4 text-white/50">
          Running backtest...
        </div>
      )}
      
      {/* Backtest Results */}
      {activeGrid && backtestResult && !store.isBacktesting && (
        <CustomGridBacktestResults
          result={backtestResult}
          config={activeGrid}
        />
      )}
    </div>
  );
};
