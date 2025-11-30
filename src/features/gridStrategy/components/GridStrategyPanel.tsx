import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { cn } from '@/shared/utils/cn';
import { 
  BiPlus, BiTrash, BiCog, BiRefresh, BiTrendingUp, BiTrendingDown,
  BiDollar, BiGrid, BiChart, BiInfoCircle, BiHelpCircle
} from 'react-icons/bi';
import { 
  useGridStrategyStore, 
  useGridStrategyStoreFn 
} from '@/features/gridStrategy/store/gridStrategyStoreHooks';
import { 
  GridConfig, 
  GridBacktestResult, 
  GRID_PRESETS,
  GridMode,
} from '@/features/gridStrategy/types/gridTypes';
import { 
  simulateGridTrades, 
  calculateGridProfit,
  validateGridConfig,
} from '@/features/gridStrategy/services/gridBacktest';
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

// ============= How It Works Explanation =============

const HowItWorksExplanation: React.FC = () => {
  return (
    <div className="space-y-4 text-sm">
      {/* Visual Diagram */}
      <div className="bg-slate-700/30 rounded-lg p-4">
        <div className="text-white/60 text-xs mb-3 text-center">Grid Trading Visualization</div>
        <div className="relative h-40 border border-white/10 rounded bg-slate-800/50">
          {/* Price lines */}
          <div className="absolute top-2 left-0 right-0 border-t border-red-500/50 border-dashed">
            <span className="absolute -top-2.5 right-2 text-[10px] text-red-400">Upper: $105</span>
          </div>
          <div className="absolute top-[25%] left-0 right-0 border-t border-blue-500/30 border-dashed" />
          <div className="absolute top-[50%] left-0 right-0 border-t border-blue-500/30 border-dashed">
            <span className="absolute -top-2.5 right-2 text-[10px] text-white/40">$100 (current)</span>
          </div>
          <div className="absolute top-[75%] left-0 right-0 border-t border-blue-500/30 border-dashed" />
          <div className="absolute bottom-2 left-0 right-0 border-t border-green-500/50 border-dashed">
            <span className="absolute -top-2.5 right-2 text-[10px] text-green-400">Lower: $95</span>
          </div>
          
          {/* Price movement zigzag */}
          <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
            <path 
              d="M 5,50 L 15,35 L 25,55 L 35,30 L 45,60 L 55,40 L 65,70 L 75,45 L 85,55 L 95,40" 
              fill="none" 
              stroke="rgba(255,255,255,0.5)" 
              strokeWidth="1.5"
            />
          </svg>
          
          {/* Buy/Sell markers */}
          <div className="absolute top-[60%] left-[25%] w-0 h-0 border-l-4 border-r-4 border-b-6 border-l-transparent border-r-transparent border-b-green-500" title="Buy" />
          <div className="absolute top-[35%] left-[35%] w-0 h-0 border-l-4 border-r-4 border-t-6 border-l-transparent border-r-transparent border-t-red-500" title="Sell" />
          <div className="absolute top-[65%] left-[45%] w-0 h-0 border-l-4 border-r-4 border-b-6 border-l-transparent border-r-transparent border-b-green-500" />
          <div className="absolute top-[40%] left-[55%] w-0 h-0 border-l-4 border-r-4 border-t-6 border-l-transparent border-r-transparent border-t-red-500" />
          <div className="absolute top-[75%] left-[65%] w-0 h-0 border-l-4 border-r-4 border-b-6 border-l-transparent border-r-transparent border-b-green-500" />
          <div className="absolute top-[50%] left-[85%] w-0 h-0 border-l-4 border-r-4 border-t-6 border-l-transparent border-r-transparent border-t-red-500" />
        </div>
        <div className="flex justify-center gap-4 mt-2 text-[10px]">
          <span className="flex items-center gap-1">
            <span className="w-0 h-0 border-l-3 border-r-3 border-b-4 border-l-transparent border-r-transparent border-b-green-500" />
            Buy Low
          </span>
          <span className="flex items-center gap-1">
            <span className="w-0 h-0 border-l-3 border-r-3 border-t-4 border-l-transparent border-r-transparent border-t-red-500" />
            Sell High
          </span>
        </div>
      </div>
      
      {/* Step by step */}
      <div className="space-y-3">
        <div className="flex gap-3">
          <div className="w-6 h-6 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center text-xs font-bold shrink-0">1</div>
          <div>
            <div className="text-white font-medium">Set a Price Range</div>
            <div className="text-white/50 text-xs">Define upper and lower price boundaries where you expect the price to oscillate.</div>
          </div>
        </div>
        
        <div className="flex gap-3">
          <div className="w-6 h-6 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center text-xs font-bold shrink-0">2</div>
          <div>
            <div className="text-white font-medium">Grid Places Orders</div>
            <div className="text-white/50 text-xs">The bot divides your range into levels. It buys when price drops to a level, sells when it rises to the next.</div>
          </div>
        </div>
        
        <div className="flex gap-3">
          <div className="w-6 h-6 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center text-xs font-bold shrink-0">3</div>
          <div>
            <div className="text-white font-medium">Profit from Volatility</div>
            <div className="text-white/50 text-xs">Each time price bounces between levels, you capture small profits. More volatility = more trades = more profit.</div>
          </div>
        </div>
      </div>
      
      {/* Key points */}
      <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-3">
        <div className="text-green-400 font-medium text-xs mb-1">✓ Best For</div>
        <div className="text-white/60 text-xs">Sideways/ranging markets, choppy conditions, stable coins</div>
      </div>
      
      <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3">
        <div className="text-red-400 font-medium text-xs mb-1">✗ Avoid When</div>
        <div className="text-white/60 text-xs">Strong trending markets (price breaks out of range and doesn't return)</div>
      </div>
    </div>
  );
};

// ============= Preset Selector =============

interface PresetSelectorProps {
  currentPrice: number;
  onSelect: (presetId: string) => void;
  onClose: () => void;
}

const PresetSelector: React.FC<PresetSelectorProps> = ({ currentPrice, onSelect, onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div 
        className="bg-slate-800 rounded-xl border border-white/10 w-[500px] max-h-[80vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-white/10">
          <h3 className="text-white font-medium">Choose Grid Preset</h3>
          <p className="text-white/50 text-sm">Current price: {formatPrice(currentPrice)}</p>
        </div>
        
        <div className="p-4 space-y-3">
          {GRID_PRESETS.map((preset) => {
            const halfRange = (preset.rangePercent / 100) * currentPrice / 2;
            const upper = currentPrice + halfRange;
            const lower = currentPrice - halfRange;
            
            return (
              <button
                key={preset.id}
                onClick={() => onSelect(preset.id)}
                className="w-full text-left p-4 bg-slate-700/50 hover:bg-slate-700 rounded-lg transition-colors"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-white font-medium">{preset.name}</span>
                  <span className="text-xs px-2 py-0.5 bg-blue-500/20 text-blue-400 rounded">
                    {preset.gridCount} grids
                  </span>
                </div>
                <p className="text-white/50 text-sm mb-2">{preset.description}</p>
                <div className="flex gap-4 text-xs text-white/40">
                  <span>Range: {formatPrice(lower)} - {formatPrice(upper)}</span>
                  <span>±{preset.rangePercent / 2}%</span>
                  <span className="capitalize">{preset.mode}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ============= Grid Config Editor =============

interface GridConfigEditorProps {
  config: GridConfig;
  currentPrice: number;
  onRunBacktest: () => void;
}

const GridConfigEditor: React.FC<GridConfigEditorProps> = ({ 
  config, 
  currentPrice,
  onRunBacktest,
}) => {
  const { 
    updateGridName, 
    updateGridRange, 
    updateGridCount, 
    updateGridMode,
    updateGridInvestment,
    updateGridFees,
    deleteGrid,
  } = useGridStrategyStoreFn();
  
  const [localConfig, setLocalConfig] = useState({
    name: config.name,
    upperPrice: config.upperPrice.toString(),
    lowerPrice: config.lowerPrice.toString(),
    gridCount: config.gridCount.toString(),
    totalInvestment: config.totalInvestment.toString(),
    feePercent: (config.feePercent ?? 0.1).toString(),
  });
  
  useEffect(() => {
    setLocalConfig({
      name: config.name,
      upperPrice: config.upperPrice.toString(),
      lowerPrice: config.lowerPrice.toString(),
      gridCount: config.gridCount.toString(),
      totalInvestment: config.totalInvestment.toString(),
      feePercent: (config.feePercent ?? 0.1).toString(),
    });
  }, [config]);
  
  const { profitPercentPerGrid } = useMemo(() => 
    calculateGridProfit(config), [config]
  );
  
  const handleApply = () => {
    const upper = parseFloat(localConfig.upperPrice);
    const lower = parseFloat(localConfig.lowerPrice);
    const count = parseInt(localConfig.gridCount);
    const investment = parseFloat(localConfig.totalInvestment);
    const fee = parseFloat(localConfig.feePercent);
    
    if (!isNaN(upper) && !isNaN(lower) && upper > lower) {
      updateGridRange(config.id, upper, lower);
    }
    if (!isNaN(count) && count >= 2) {
      updateGridCount(config.id, count);
    }
    if (!isNaN(investment) && investment > 0) {
      updateGridInvestment(config.id, investment);
    }
    if (!isNaN(fee) && fee >= 0) {
      updateGridFees(config.id, fee);
    }
    if (localConfig.name.trim()) {
      updateGridName(config.id, localConfig.name.trim());
    }
  };
  
  const priceInRange = currentPrice >= config.lowerPrice && currentPrice <= config.upperPrice;
  const rangePercent = ((config.upperPrice - config.lowerPrice) / currentPrice) * 100;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BiGrid className="text-blue-400" size={20} />
          <input
            type="text"
            value={localConfig.name}
            onChange={(e) => setLocalConfig(prev => ({ ...prev, name: e.target.value }))}
            className="bg-transparent text-white font-medium text-lg outline-none border-b border-transparent hover:border-white/20 focus:border-blue-500"
          />
        </div>
        <button
          onClick={() => deleteGrid(config.id)}
          className="p-2 text-white/40 hover:text-red-400 transition-colors"
        >
          <BiTrash size={18} />
        </button>
      </div>
      
      {/* Price Range Status */}
      <div className={cn(
        'p-3 rounded-lg flex items-center gap-3',
        priceInRange ? 'bg-green-500/10 border border-green-500/20' : 'bg-orange-500/10 border border-orange-500/20'
      )}>
        <BiInfoCircle className={priceInRange ? 'text-green-400' : 'text-orange-400'} size={18} />
        <div>
          <div className={cn('text-sm font-medium', priceInRange ? 'text-green-400' : 'text-orange-400')}>
            {priceInRange ? 'Price in range' : 'Price outside range'}
          </div>
          <div className="text-white/50 text-xs">
            Current: {formatPrice(currentPrice)} | Range: {formatPrice(config.lowerPrice)} - {formatPrice(config.upperPrice)}
          </div>
        </div>
      </div>
      
      {/* Grid Configuration */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-white/50 text-xs mb-1 block">Upper Price</label>
          <input
            type="number"
            value={localConfig.upperPrice}
            onChange={(e) => setLocalConfig(prev => ({ ...prev, upperPrice: e.target.value }))}
            className="w-full px-3 py-2 bg-slate-700/50 text-white rounded-lg border border-white/10 outline-none focus:border-blue-500"
          />
        </div>
        <div>
          <label className="text-white/50 text-xs mb-1 block">Lower Price</label>
          <input
            type="number"
            value={localConfig.lowerPrice}
            onChange={(e) => setLocalConfig(prev => ({ ...prev, lowerPrice: e.target.value }))}
            className="w-full px-3 py-2 bg-slate-700/50 text-white rounded-lg border border-white/10 outline-none focus:border-blue-500"
          />
        </div>
        <div>
          <label className="text-white/50 text-xs mb-1 block">Grid Count</label>
          <input
            type="number"
            value={localConfig.gridCount}
            onChange={(e) => setLocalConfig(prev => ({ ...prev, gridCount: e.target.value }))}
            className="w-full px-3 py-2 bg-slate-700/50 text-white rounded-lg border border-white/10 outline-none focus:border-blue-500"
            min={2}
            max={200}
          />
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
      </div>
      
      {/* Trading Fee */}
      <div>
        <label className="text-white/50 text-xs mb-1 block flex items-center gap-1">
          Trading Fee (%)
          <span className="text-white/30" title="Fee charged per trade (buy + sell)">ⓘ</span>
        </label>
        <div className="flex gap-2">
          <input
            type="number"
            value={localConfig.feePercent}
            onChange={(e) => setLocalConfig(prev => ({ ...prev, feePercent: e.target.value }))}
            className="flex-1 px-3 py-2 bg-slate-700/50 text-white rounded-lg border border-white/10 outline-none focus:border-blue-500"
            min={0}
            max={5}
            step={0.01}
          />
          <div className="flex gap-1">
            <button
              onClick={() => setLocalConfig(prev => ({ ...prev, feePercent: '0.1' }))}
              className={cn(
                'px-2 py-1 text-xs rounded transition-colors',
                localConfig.feePercent === '0.1' ? 'bg-blue-500 text-white' : 'bg-slate-700 text-white/60 hover:text-white'
              )}
              title="Binance (maker)"
            >
              0.1%
            </button>
            <button
              onClick={() => setLocalConfig(prev => ({ ...prev, feePercent: '0.2' }))}
              className={cn(
                'px-2 py-1 text-xs rounded transition-colors',
                localConfig.feePercent === '0.2' ? 'bg-blue-500 text-white' : 'bg-slate-700 text-white/60 hover:text-white'
              )}
              title="Binance (taker)"
            >
              0.2%
            </button>
            <button
              onClick={() => setLocalConfig(prev => ({ ...prev, feePercent: '0.4' }))}
              className={cn(
                'px-2 py-1 text-xs rounded transition-colors',
                localConfig.feePercent === '0.4' ? 'bg-blue-500 text-white' : 'bg-slate-700 text-white/60 hover:text-white'
              )}
              title="Coinbase"
            >
              0.4%
            </button>
          </div>
        </div>
      </div>
      
      {/* Grid Mode */}
      <div>
        <label className="text-white/50 text-xs mb-2 block">Grid Mode</label>
        <div className="flex gap-2">
          <button
            onClick={() => updateGridMode(config.id, 'arithmetic')}
            className={cn(
              'flex-1 px-3 py-2 rounded-lg text-sm transition-colors',
              config.mode === 'arithmetic' 
                ? 'bg-blue-500 text-white' 
                : 'bg-slate-700/50 text-white/60 hover:text-white'
            )}
          >
            Arithmetic (Equal $)
          </button>
          <button
            onClick={() => updateGridMode(config.id, 'geometric')}
            className={cn(
              'flex-1 px-3 py-2 rounded-lg text-sm transition-colors',
              config.mode === 'geometric' 
                ? 'bg-blue-500 text-white' 
                : 'bg-slate-700/50 text-white/60 hover:text-white'
            )}
          >
            Geometric (Equal %)
          </button>
        </div>
      </div>
      
      {/* Info Display */}
      <div className="grid grid-cols-3 gap-3 p-3 bg-slate-700/30 rounded-lg">
        <div className="text-center">
          <div className="text-white/40 text-xs">Profit/Grid</div>
          <div className="text-green-400 font-medium">{profitPercentPerGrid.toFixed(2)}%</div>
        </div>
        <div className="text-center">
          <div className="text-white/40 text-xs">Range</div>
          <div className="text-white font-medium">{rangePercent.toFixed(1)}%</div>
        </div>
        <div className="text-center">
          <div className="text-white/40 text-xs">Per Grid</div>
          <div className="text-white font-medium">${(config.totalInvestment / config.gridCount).toFixed(2)}</div>
        </div>
      </div>
      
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

// ============= Backtest Results Display =============

interface BacktestResultsProps {
  result: GridBacktestResult;
  config: GridConfig;
}

const BacktestResults: React.FC<BacktestResultsProps> = ({ result, config }) => {
  const { stats } = result;
  const hasFees = (config.feePercent ?? 0) > 0;
  const feesEatProfit = hasFees && stats.grossProfitAbsolute > 0 && stats.totalProfitAbsolute <= 0;
  
  return (
    <div className="space-y-4">
      {/* Main Stats */}
      <div className="grid grid-cols-2 gap-3">
        <div className="p-4 bg-slate-700/30 rounded-lg">
          <div className="text-white/40 text-xs mb-1">
            {hasFees ? 'Net Profit (after fees)' : 'Total Profit'}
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
          <div className="text-white/40 text-xs mb-1">ROI (inc. holdings)</div>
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
      
      {/* Fee Impact - Only show if fees are enabled */}
      {hasFees && stats.totalRoundTrips > 0 && (
        <div className={cn(
          'p-4 rounded-lg border',
          feesEatProfit 
            ? 'bg-red-500/10 border-red-500/20' 
            : stats.totalFeesAbsolute > stats.grossProfitAbsolute * 0.3
              ? 'bg-orange-500/10 border-orange-500/20'
              : 'bg-slate-700/30 border-white/10'
        )}>
          <div className="text-white/40 text-xs mb-2 flex items-center gap-1">
            <BiDollar size={14} />
            Fee Impact Analysis
          </div>
          <div className="grid grid-cols-3 gap-3 text-sm">
            <div>
              <div className="text-white/50 text-xs">Gross Profit</div>
              <div className="text-green-400 font-medium">
                {formatMoney(stats.grossProfitAbsolute)}
              </div>
            </div>
            <div>
              <div className="text-white/50 text-xs">Total Fees</div>
              <div className="text-red-400 font-medium">
                -${stats.totalFeesAbsolute.toFixed(2)}
              </div>
              <div className="text-white/30 text-xs">
                ({stats.totalFeesPercent.toFixed(2)}% of investment)
              </div>
            </div>
            <div>
              <div className="text-white/50 text-xs">Break-even Fee</div>
              <div className="text-white font-medium">
                {stats.breakEvenFeePercent.toFixed(3)}%
              </div>
              <div className="text-white/30 text-xs">max fee to profit</div>
            </div>
          </div>
          
          {feesEatProfit && (
            <div className="mt-3 p-2 bg-red-500/20 rounded text-red-400 text-xs flex items-center gap-2">
              <BiTrendingDown size={14} />
              <span>
                <strong>Warning:</strong> Fees exceed profits! Consider lowering grid count or increasing price range.
                {stats.breakEvenFeePercent > 0 && ` Max fee for profit: ${stats.breakEvenFeePercent.toFixed(3)}%`}
              </span>
            </div>
          )}
          
          {!feesEatProfit && stats.profitableWithoutFees && stats.totalFeesAbsolute > stats.grossProfitAbsolute * 0.3 && (
            <div className="mt-3 p-2 bg-orange-500/20 rounded text-orange-400 text-xs flex items-center gap-2">
              <BiInfoCircle size={14} />
              <span>
                Fees consume {((stats.totalFeesAbsolute / stats.grossProfitAbsolute) * 100).toFixed(0)}% of gross profit. 
                Consider fewer grids for better fee efficiency.
              </span>
            </div>
          )}
        </div>
      )}
      
      {/* Comparison with Hold */}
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
            {stats.gridVsHoldDiff >= 0 ? 'Grid wins' : 'Hold wins'} by {Math.abs(stats.gridVsHoldDiff).toFixed(2)}%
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
          <div className="text-white/40 text-xs">Max Drawdown</div>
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
      
      {/* How Grid Trading Works */}
      <div className="p-4 bg-blue-500/10 border border-blue-500/20 rounded-lg">
        <div className="flex items-start gap-3">
          <BiInfoCircle className="text-blue-400 mt-0.5 shrink-0" size={18} />
          <div className="text-sm text-white/70">
            <p className="font-medium text-blue-400 mb-1">How Grid Trading Works</p>
            <p>
              Grid trading profits from price <strong>oscillation</strong>, not direction. 
              Each time price crosses a grid level, you buy low and sell high. 
              {stats.gridVsHoldDiff >= 0 
                ? ' In sideways/choppy markets, grid trading outperforms holding.'
                : ' In strong trending markets, simple holding often outperforms.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============= Main Grid Strategy Panel =============

interface GridStrategyPanelProps {
  ohlcData: OHLCPoint[];
  currentPrice: number;
  className?: string;
}

export const GridStrategyPanel: React.FC<GridStrategyPanelProps> = ({
  ohlcData,
  currentPrice,
  className,
}) => {
  const store = useGridStrategyStore();
  const { 
    createGridFromPreset, 
    setActiveGrid,
    setBacktestResult,
    setIsBacktesting,
  } = useGridStrategyStoreFn();
  
  const [showPresetSelector, setShowPresetSelector] = useState(false);
  
  const activeGrid = useMemo(() => 
    store.gridConfigs.find(g => g.id === store.activeGridId) ?? null,
    [store.gridConfigs, store.activeGridId]
  );
  
  const backtestResult = useMemo(() => 
    store.activeGridId ? store.backtestResults.get(store.activeGridId) : undefined,
    [store.activeGridId, store.backtestResults]
  );
  
  const handleSelectPreset = useCallback((presetId: string) => {
    createGridFromPreset(presetId, currentPrice, 1000);
    setShowPresetSelector(false);
  }, [createGridFromPreset, currentPrice]);
  
  const runBacktest = useCallback((grid: GridConfig, data: OHLCPoint[]) => {
    if (!grid || data.length === 0) return;
    
    setIsBacktesting(true);
    
    // Run backtest (in real app, this would be in a worker)
    setTimeout(() => {
      const result = simulateGridTrades(grid, data);
      setBacktestResult(grid.id, result);
      setIsBacktesting(false);
    }, 50);
  }, [setBacktestResult, setIsBacktesting]);
  
  const handleRunBacktest = useCallback(() => {
    if (activeGrid && ohlcData.length > 0) {
      runBacktest(activeGrid, ohlcData);
    }
  }, [activeGrid, ohlcData, runBacktest]);
  
  // Auto-run backtest when grid or data changes
  useEffect(() => {
    if (activeGrid && ohlcData.length > 0) {
      // Small delay to ensure state is settled
      const timer = setTimeout(() => {
        runBacktest(activeGrid, ohlcData);
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [activeGrid?.id, activeGrid?.upperPrice, activeGrid?.lowerPrice, activeGrid?.gridCount, activeGrid?.mode, activeGrid?.totalInvestment, ohlcData.length]);

  return (
    <div className={cn('flex flex-col h-full', className)}>
      {/* Grid List Header */}
      <div className="flex items-center justify-between p-3 border-b border-white/10">
        <h3 className="text-white font-medium flex items-center gap-2">
          <BiGrid className="text-blue-400" />
          Grid Strategies
        </h3>
        <button
          onClick={() => setShowPresetSelector(true)}
          className="p-1.5 bg-blue-500/20 hover:bg-blue-500/30 text-blue-400 rounded-lg transition-colors"
        >
          <BiPlus size={18} />
        </button>
      </div>
      
      {/* Grid List */}
      {store.gridConfigs.length > 0 && (
        <div className="flex gap-2 p-3 overflow-x-auto border-b border-white/10">
          {store.gridConfigs.map((grid) => (
            <button
              key={grid.id}
              onClick={() => setActiveGrid(grid.id)}
              className={cn(
                'px-3 py-1.5 rounded-lg text-sm whitespace-nowrap transition-colors',
                grid.id === store.activeGridId
                  ? 'bg-blue-500 text-white'
                  : 'bg-slate-700/50 text-white/60 hover:text-white'
              )}
            >
              {grid.name}
            </button>
          ))}
        </div>
      )}
      
      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4">
        {!activeGrid ? (
          // Empty state with explanation
          <div className="space-y-6">
            <div className="text-center">
              <BiGrid className="text-blue-400 mx-auto mb-3" size={40} />
              <h4 className="text-white font-medium mb-1">Grid Trading</h4>
              <p className="text-white/50 text-sm">
                Profit from price volatility, not direction
              </p>
            </div>
            
            <HowItWorksExplanation />
            
            <button
              onClick={() => setShowPresetSelector(true)}
              className="w-full px-4 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors flex items-center justify-center gap-2 font-medium"
            >
              <BiPlus size={18} />
              Create Grid Strategy
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Config Editor */}
            <GridConfigEditor 
              config={activeGrid} 
              currentPrice={currentPrice}
              onRunBacktest={handleRunBacktest}
            />
            
            {/* Backtest Results */}
            {ohlcData.length === 0 ? (
              <div className="flex items-center justify-center py-8">
                <div className="text-white/50">Loading price data...</div>
              </div>
            ) : store.isBacktesting ? (
              <div className="flex items-center justify-center py-8">
                <div className="text-white/50">Running backtest...</div>
              </div>
            ) : backtestResult ? (
              <BacktestResults result={backtestResult} config={activeGrid} />
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <BiRefresh className="text-white/20 mb-2" size={32} />
                <p className="text-white/50 text-sm mb-3">
                  Configure and run a grid backtest to see results
                </p>
                <button
                  onClick={handleRunBacktest}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors flex items-center gap-2"
                >
                  <BiRefresh size={18} />
                  Run Backtest
                </button>
              </div>
            )}
          </div>
        )}
      </div>
      
      {/* Preset Selector Modal */}
      {showPresetSelector && (
        <PresetSelector
          currentPrice={currentPrice}
          onSelect={handleSelectPreset}
          onClose={() => setShowPresetSelector(false)}
        />
      )}
    </div>
  );
};

export default GridStrategyPanel;
