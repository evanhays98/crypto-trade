import { v4 as uuidv4 } from 'uuid';
import { 
  GridConfig, 
  GridLevel, 
  GridTrade, 
  GridBacktestResult, 
  GridBacktestStats,
  GridTimelinePoint,
  GridMode,
} from '@/features/gridStrategy/types/gridTypes';
import { OHLCPoint } from '@/features/crypto/types/crypto';

// ============= Grid Calculation =============

/**
 * Calculate grid levels based on configuration
 * 
 * Arithmetic: Equal price gaps between levels
 * Geometric: Equal percentage gaps between levels (better for volatile assets)
 */
export const calculateGridLevels = (config: GridConfig): GridLevel[] => {
  const { upperPrice, lowerPrice, gridCount, mode, totalInvestment } = config;
  
  const levels: GridLevel[] = [];
  
  // Calculate quantity per grid (simplified: equal distribution)
  // In reality, you'd want to allocate more to lower levels
  const investmentPerLevel = totalInvestment / gridCount;
  
  for (let i = 0; i < gridCount; i++) {
    let price: number;
    
    if (mode === 'arithmetic') {
      // Equal $ gaps
      const gap = (upperPrice - lowerPrice) / (gridCount - 1);
      price = lowerPrice + gap * i;
    } else {
      // Geometric: Equal % gaps
      const ratio = Math.pow(upperPrice / lowerPrice, 1 / (gridCount - 1));
      price = lowerPrice * Math.pow(ratio, i);
    }
    
    // Buy at this level, sell at next level
    const nextPrice = i < gridCount - 1 
      ? (mode === 'arithmetic' 
          ? price + (upperPrice - lowerPrice) / (gridCount - 1)
          : price * Math.pow(upperPrice / lowerPrice, 1 / (gridCount - 1)))
      : upperPrice;
    
    const quantityPerGrid = investmentPerLevel / price;
    
    levels.push({
      index: i,
      price,
      buyPrice: price,
      sellPrice: nextPrice,
      quantityPerGrid,
      isFilled: false,
    });
  }
  
  return levels;
};

/**
 * Calculate profit per grid level
 */
export const calculateGridProfit = (config: GridConfig): { profitPerGrid: number; profitPercentPerGrid: number } => {
  const { upperPrice, lowerPrice, gridCount, mode } = config;
  
  if (mode === 'arithmetic') {
    const gap = (upperPrice - lowerPrice) / (gridCount - 1);
    const avgPrice = (upperPrice + lowerPrice) / 2;
    const profitPercentPerGrid = (gap / avgPrice) * 100;
    const profitPerGrid = gap;
    return { profitPerGrid, profitPercentPerGrid };
  } else {
    // Geometric - constant % profit per grid
    const ratio = Math.pow(upperPrice / lowerPrice, 1 / (gridCount - 1));
    const profitPercentPerGrid = (ratio - 1) * 100;
    const avgPrice = (upperPrice + lowerPrice) / 2;
    const profitPerGrid = avgPrice * (ratio - 1);
    return { profitPerGrid, profitPercentPerGrid };
  }
};

// ============= Grid Backtest Simulation =============

interface GridState {
  cashBalance: number;
  levels: GridLevel[];
  trades: GridTrade[];
  timeline: GridTimelinePoint[];
}

/**
 * Simulate grid trading on historical OHLC data
 */
export const simulateGridTrades = (
  config: GridConfig,
  ohlcData: OHLCPoint[],
): GridBacktestResult => {
  if (ohlcData.length === 0) {
    return createEmptyResult(config);
  }
  
  const gridLevels = calculateGridLevels(config);
  const startPrice = ohlcData[0].close;
  
  // Initialize state
  const state: GridState = {
    cashBalance: config.totalInvestment,
    levels: gridLevels.map(l => ({ ...l, isFilled: false })),
    trades: [],
    timeline: [],
  };
  
  // Initial position setup: buy at all levels below current price
  initializePositions(state, startPrice, ohlcData[0].timestamp, 0, config.id);
  
  // Add initial timeline point
  addTimelinePoint(state, ohlcData[0], 0);
  
  // Simulate each candle
  ohlcData.forEach((candle, index) => {
    if (index === 0) return; // Skip first candle (used for initialization)
    
    // Check for grid triggers using high/low of candle
    processCandle(state, candle, index, config.id);
    
    // Record timeline
    addTimelinePoint(state, candle, index);
  });
  
  // Calculate final stats
  const stats = calculateStats(state, config, ohlcData);
  
  return {
    configId: config.id,
    trades: state.trades,
    stats,
    timeline: state.timeline,
    gridLevels: state.levels,
  };
};

/**
 * Initialize positions by buying at all grid levels below current price
 */
const initializePositions = (
  state: GridState,
  currentPrice: number,
  timestamp: number,
  candleIndex: number,
  configId: string,
): void => {
  state.levels.forEach((level) => {
    // Buy at levels below or at current price
    if (level.buyPrice <= currentPrice && state.cashBalance >= level.buyPrice * level.quantityPerGrid) {
      const cost = level.buyPrice * level.quantityPerGrid;
      state.cashBalance -= cost;
      level.isFilled = true;
      
      // Record as open trade
      state.trades.push({
        id: uuidv4(),
        gridConfigId: configId,
        buyLevelIndex: level.index,
        buyPrice: level.buyPrice,
        buyTimestamp: timestamp,
        buyIndex: candleIndex,
        quantity: level.quantityPerGrid,
        status: 'open',
      });
    }
  });
};

/**
 * Process a single candle and check for grid triggers
 */
const processCandle = (
  state: GridState,
  candle: OHLCPoint,
  candleIndex: number,
  configId: string,
): void => {
  const { low, high, timestamp } = candle;
  
  // Check each level
  state.levels.forEach((level) => {
    // Sell trigger: price went up to sell level and we have a position
    if (level.isFilled && high >= level.sellPrice) {
      executeSell(state, level, candle, candleIndex);
    }
    
    // Buy trigger: price went down to buy level and we don't have a position
    if (!level.isFilled && low <= level.buyPrice) {
      executeBuy(state, level, candle, candleIndex, configId);
    }
  });
};

/**
 * Execute a buy at a grid level
 */
const executeBuy = (
  state: GridState,
  level: GridLevel,
  candle: OHLCPoint,
  candleIndex: number,
  configId: string,
): void => {
  const cost = level.buyPrice * level.quantityPerGrid;
  
  if (state.cashBalance >= cost) {
    state.cashBalance -= cost;
    level.isFilled = true;
    
    state.trades.push({
      id: uuidv4(),
      gridConfigId: configId,
      buyLevelIndex: level.index,
      buyPrice: level.buyPrice,
      buyTimestamp: candle.timestamp,
      buyIndex: candleIndex,
      quantity: level.quantityPerGrid,
      status: 'open',
    });
  }
};

/**
 * Execute a sell at a grid level
 */
const executeSell = (
  state: GridState,
  level: GridLevel,
  candle: OHLCPoint,
  candleIndex: number,
): void => {
  // Find the open trade for this level
  const openTrade = state.trades.find(
    t => t.status === 'open' && t.buyLevelIndex === level.index
  );
  
  if (openTrade) {
    const sellValue = level.sellPrice * level.quantityPerGrid;
    state.cashBalance += sellValue;
    level.isFilled = false;
    
    // Close the trade
    openTrade.sellLevelIndex = level.index + 1;
    openTrade.sellPrice = level.sellPrice;
    openTrade.sellTimestamp = candle.timestamp;
    openTrade.sellIndex = candleIndex;
    openTrade.pnlAbsolute = sellValue - (openTrade.buyPrice * openTrade.quantity);
    openTrade.pnlPercent = ((level.sellPrice - openTrade.buyPrice) / openTrade.buyPrice) * 100;
    openTrade.status = 'closed';
  }
};

/**
 * Add a timeline point for visualization
 */
const addTimelinePoint = (
  state: GridState,
  candle: OHLCPoint,
  candleIndex: number,
): void => {
  const openPositions = state.levels.filter(l => l.isFilled).length;
  const holdingsValue = state.levels
    .filter(l => l.isFilled)
    .reduce((sum, l) => sum + l.quantityPerGrid * candle.close, 0);
  
  state.timeline.push({
    timestamp: candle.timestamp,
    candleIndex,
    price: candle.close,
    portfolioValue: state.cashBalance + holdingsValue,
    cashBalance: state.cashBalance,
    holdingsValue,
    openPositions,
  });
};

/**
 * Calculate backtest statistics
 */
const calculateStats = (
  state: GridState,
  config: GridConfig,
  ohlcData: OHLCPoint[],
): GridBacktestStats => {
  const closedTrades = state.trades.filter(t => t.status === 'closed');
  const openTrades = state.trades.filter(t => t.status === 'open');
  
  // Calculate final portfolio value
  const finalCandle = ohlcData[ohlcData.length - 1];
  const holdingsValue = state.levels
    .filter(l => l.isFilled)
    .reduce((sum, l) => sum + l.quantityPerGrid * finalCandle.close, 0);
  const finalValue = state.cashBalance + holdingsValue;
  
  // Buy and hold comparison
  const startPrice = ohlcData[0].close;
  const endPrice = finalCandle.close;
  const holdReturn = ((endPrice - startPrice) / startPrice) * 100;
  
  // Calculate drawdown
  let maxValue = config.totalInvestment;
  let maxDrawdown = 0;
  state.timeline.forEach(point => {
    if (point.portfolioValue > maxValue) {
      maxValue = point.portfolioValue;
    }
    const drawdown = ((maxValue - point.portfolioValue) / maxValue) * 100;
    if (drawdown > maxDrawdown) {
      maxDrawdown = drawdown;
    }
  });
  
  // Grid metrics
  const { profitPerGrid, profitPercentPerGrid } = calculateGridProfit(config);
  
  // Price range coverage
  const prices = ohlcData.map(c => c.close);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const rangeUsed = Math.min(maxPrice, config.upperPrice) - Math.max(minPrice, config.lowerPrice);
  const totalRange = config.upperPrice - config.lowerPrice;
  const priceRangeCoverage = Math.max(0, (rangeUsed / totalRange) * 100);
  
  // Time in market
  const pointsWithPositions = state.timeline.filter(p => p.openPositions > 0).length;
  const timeInMarket = (pointsWithPositions / state.timeline.length) * 100;
  
  // ============= FEE CALCULATIONS =============
  const feePercent = config.feePercent ?? 0.1; // Default 0.1% (Binance spot)
  
  // Gross profit (before fees)
  const grossProfitAbsolute = closedTrades.reduce((sum, t) => sum + (t.pnlAbsolute ?? 0), 0);
  
  // Calculate total fees
  // Each round trip = 1 buy + 1 sell = 2 trades
  // Fee is charged on the trade value
  let totalFeesAbsolute = 0;
  
  // Fees for closed trades (buy + sell)
  closedTrades.forEach(trade => {
    const buyValue = trade.buyPrice * trade.quantity;
    const sellValue = (trade.sellPrice ?? 0) * trade.quantity;
    totalFeesAbsolute += buyValue * (feePercent / 100); // Buy fee
    totalFeesAbsolute += sellValue * (feePercent / 100); // Sell fee
  });
  
  // Fees for open trades (buy only, sell not yet executed)
  openTrades.forEach(trade => {
    const buyValue = trade.buyPrice * trade.quantity;
    totalFeesAbsolute += buyValue * (feePercent / 100);
  });
  
  // Net profit after fees
  const totalProfitAbsolute = grossProfitAbsolute - totalFeesAbsolute;
  const totalProfitPercent = (totalProfitAbsolute / config.totalInvestment) * 100;
  const totalFeesPercent = (totalFeesAbsolute / config.totalInvestment) * 100;
  
  // Fee impact analysis
  const profitableWithoutFees = grossProfitAbsolute > 0;
  
  // Calculate break-even fee: what fee % would make profit = 0
  // grossProfit - (totalTradeVolume * feePercent) = 0
  // feePercent = grossProfit / totalTradeVolume
  const totalTradeVolume = closedTrades.reduce((sum, t) => {
    const buyValue = t.buyPrice * t.quantity;
    const sellValue = (t.sellPrice ?? 0) * t.quantity;
    return sum + buyValue + sellValue;
  }, 0) + openTrades.reduce((sum, t) => sum + t.buyPrice * t.quantity, 0);
  
  const breakEvenFeePercent = totalTradeVolume > 0 
    ? (grossProfitAbsolute / totalTradeVolume) * 100 
    : 0;
  
  return {
    totalRoundTrips: closedTrades.length,
    totalBuys: state.trades.length,
    totalSells: closedTrades.length,
    grossProfitAbsolute,
    totalFeesAbsolute,
    totalFeesPercent,
    totalProfitAbsolute,
    totalProfitPercent,
    averageProfitPerTrade: closedTrades.length > 0 ? totalProfitAbsolute / closedTrades.length : 0,
    gridProfitPerLevel: profitPerGrid,
    priceRangeCoverage,
    initialInvestment: config.totalInvestment,
    finalValue: finalValue - totalFeesAbsolute, // Adjust final value for fees
    roi: ((finalValue - totalFeesAbsolute - config.totalInvestment) / config.totalInvestment) * 100,
    maxDrawdownPercent: maxDrawdown,
    timeInMarket,
    holdReturn,
    gridVsHoldDiff: totalProfitPercent - holdReturn,
    profitableWithoutFees,
    breakEvenFeePercent,
  };
};

/**
 * Create empty result for invalid configurations
 */
const createEmptyResult = (config: GridConfig): GridBacktestResult => ({
  configId: config.id,
  trades: [],
  stats: {
    totalRoundTrips: 0,
    totalBuys: 0,
    totalSells: 0,
    grossProfitAbsolute: 0,
    totalFeesAbsolute: 0,
    totalFeesPercent: 0,
    totalProfitAbsolute: 0,
    totalProfitPercent: 0,
    averageProfitPerTrade: 0,
    gridProfitPerLevel: 0,
    priceRangeCoverage: 0,
    initialInvestment: config.totalInvestment,
    finalValue: config.totalInvestment,
    roi: 0,
    maxDrawdownPercent: 0,
    timeInMarket: 0,
    holdReturn: 0,
    gridVsHoldDiff: 0,
    profitableWithoutFees: false,
    breakEvenFeePercent: 0,
  },
  timeline: [],
  gridLevels: calculateGridLevels(config),
});

// ============= Helpers =============

/**
 * Create a grid config from preset and current price
 */
export const createGridFromPreset = (
  presetId: string,
  currentPrice: number,
  investment: number,
  name: string,
  feePercent: number = 0.1,
): GridConfig | null => {
  const { GRID_PRESETS } = require('@/features/gridStrategy/types/gridTypes');
  const preset = GRID_PRESETS.find((p: { id: string }) => p.id === presetId);
  
  if (!preset) return null;
  
  const halfRange = (preset.rangePercent / 100) * currentPrice / 2;
  
  return {
    id: uuidv4(),
    name,
    upperPrice: currentPrice + halfRange,
    lowerPrice: currentPrice - halfRange,
    gridCount: preset.gridCount,
    mode: preset.mode,
    totalInvestment: investment,
    feePercent,
    enabled: true,
    createdAt: Date.now(),
  };
};

/**
 * Validate grid configuration
 */
export const validateGridConfig = (config: Partial<GridConfig>): string[] => {
  const errors: string[] = [];
  
  if (!config.upperPrice || !config.lowerPrice) {
    errors.push('Price range is required');
  } else if (config.upperPrice <= config.lowerPrice) {
    errors.push('Upper price must be greater than lower price');
  }
  
  if (!config.gridCount || config.gridCount < 2) {
    errors.push('At least 2 grid levels are required');
  } else if (config.gridCount > 200) {
    errors.push('Maximum 200 grid levels allowed');
  }
  
  if (!config.totalInvestment || config.totalInvestment <= 0) {
    errors.push('Investment amount must be positive');
  }
  
  return errors;
};

/**
 * Estimate potential profit for grid config
 */
export const estimateGridPotential = (
  config: GridConfig,
  volatilityPercent: number,
): { dailyProfit: number; monthlyProfit: number; annualProfit: number } => {
  const { profitPercentPerGrid } = calculateGridProfit(config);
  
  // Estimate crossings based on volatility
  // Higher volatility = more grid crossings = more profit
  // This is a simplified model
  const estimatedDailyCrossings = volatilityPercent * config.gridCount / 10;
  const profitPerCrossing = (profitPercentPerGrid / 100) * (config.totalInvestment / config.gridCount);
  
  const dailyProfit = estimatedDailyCrossings * profitPerCrossing;
  
  return {
    dailyProfit,
    monthlyProfit: dailyProfit * 30,
    annualProfit: dailyProfit * 365,
  };
};
