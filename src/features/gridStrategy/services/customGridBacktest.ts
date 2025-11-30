/**
 * Custom Grid Backtest Service
 * 
 * Unlike standard grid which uses fixed price range and grid count,
 * custom grid uses percentage-based spacing from max price to a minimum threshold.
 */

import { v4 as uuidv4 } from 'uuid';
import { OHLCPoint } from '@/features/crypto/types/crypto';
import {
  CustomGridConfig,
  CustomGridBacktestResult,
  GridLevel,
  GridTrade,
  GridBacktestStats,
  GridTimelinePoint,
} from '@/features/gridStrategy/types/gridTypes';

// ============= Grid Level Calculation =============

/**
 * Calculate grid levels using percentage spacing
 * Starts from maxPrice and goes down by gridSpacingPercent until stopAtPercent of max
 */
export const calculateCustomGridLevels = (
  maxPrice: number,
  gridSpacingPercent: number,
  stopAtPercent: number,
  totalInvestment: number,
): GridLevel[] => {
  const levels: GridLevel[] = [];
  const minPrice = maxPrice * (stopAtPercent / 100);
  const spacingMultiplier = 1 - (gridSpacingPercent / 100);
  
  let currentPrice = maxPrice;
  let index = 0;
  
  while (currentPrice >= minPrice) {
    levels.push({
      index,
      price: currentPrice,
      buyPrice: currentPrice,
      sellPrice: currentPrice / spacingMultiplier, // Next level up
      quantityPerGrid: 0, // Will be calculated after we know total levels
      isFilled: false,
    });
    
    currentPrice = currentPrice * spacingMultiplier;
    index++;
    
    // Safety limit to prevent infinite loops
    if (index > 1000) break;
  }
  
  // Calculate quantity per grid based on total levels
  const quantityPerGrid = totalInvestment / levels.length;
  return levels.map(level => ({
    ...level,
    quantityPerGrid: quantityPerGrid / level.price, // Convert $ to quantity at this price
  }));
};

/**
 * Get info about the custom grid configuration
 */
export const getCustomGridInfo = (
  maxPrice: number,
  gridSpacingPercent: number,
  stopAtPercent: number,
  totalInvestment: number,
): {
  gridCount: number;
  minPrice: number;
  investmentPerLevel: number;
  profitPerGrid: number;
} => {
  const levels = calculateCustomGridLevels(maxPrice, gridSpacingPercent, stopAtPercent, totalInvestment);
  return {
    gridCount: levels.length,
    minPrice: maxPrice * (stopAtPercent / 100),
    investmentPerLevel: totalInvestment / levels.length,
    profitPerGrid: gridSpacingPercent, // Each round trip profits the grid spacing %
  };
};

// ============= Backtest Simulation =============

/**
 * Run backtest simulation for custom grid
 */
export const simulateCustomGridTrades = (
  ohlcData: OHLCPoint[],
  config: CustomGridConfig,
): CustomGridBacktestResult => {
  if (ohlcData.length === 0) {
    return createEmptyCustomResult(config);
  }
  
  // Find max price in the data
  const maxPrice = Math.max(...ohlcData.map(c => c.high));
  const minPrice = maxPrice * (config.stopAtPercent / 100);
  
  // Calculate grid levels
  const gridLevels = calculateCustomGridLevels(
    maxPrice,
    config.gridSpacingPercent,
    config.stopAtPercent,
    config.totalInvestment,
  );
  
  if (gridLevels.length < 2) {
    return createEmptyCustomResult(config);
  }
  
  // Initialize simulation state
  const investmentPerLevel = config.totalInvestment / gridLevels.length;
  let cashBalance = config.totalInvestment;
  const levelStates = gridLevels.map(() => ({ filled: false, buyPrice: 0, quantity: 0 }));
  const trades: GridTrade[] = [];
  const timeline: GridTimelinePoint[] = [];
  
  // Track statistics
  let totalBuys = 0;
  let totalSells = 0;
  let grossProfit = 0;
  let totalFees = 0;
  let maxPortfolioValue = config.totalInvestment;
  let minPortfolioValue = config.totalInvestment;
  
  // Stop loss tracking
  let stopLossTriggered = 0;
  let stopLossTotal = 0;
  const stopLossPrice = config.stopLossEnabled ? (1 - config.stopLossPercent / 100) : 0;
  
  // Process each candle
  ohlcData.forEach((candle, candleIndex) => {
    const { low, high, close, timestamp } = candle;
    
    // Track which levels were just bought this candle (to avoid immediate stop loss)
    const boughtThisCandle = new Set<number>();
    
    // Check each grid level
    gridLevels.forEach((level, levelIndex) => {
      // Skip if price is out of range
      if (level.price < minPrice || level.price > maxPrice) return;
      
      // BUY: Price dropped to this level and we don't have a position
      if (low <= level.price && !levelStates[levelIndex].filled && cashBalance >= investmentPerLevel) {
        const fee = investmentPerLevel * (config.feePercent / 100);
        const netInvestment = investmentPerLevel - fee;
        const quantity = netInvestment / level.price;
        
        levelStates[levelIndex] = {
          filled: true,
          buyPrice: level.price,
          quantity,
        };
        
        cashBalance -= investmentPerLevel;
        totalBuys++;
        totalFees += fee;
        
        // Mark as bought this candle (to prevent immediate stop loss)
        boughtThisCandle.add(levelIndex);
        
        // Create open trade
        trades.push({
          id: uuidv4(),
          gridConfigId: config.id,
          buyLevelIndex: levelIndex,
          buyPrice: level.price,
          buyTimestamp: timestamp,
          buyIndex: candleIndex,
          quantity,
          status: 'open',
        });
      }
      
      // SELL: Price rose to next level and we have a position
      if (levelIndex > 0 && levelStates[levelIndex].filled) {
        const prevLevel = gridLevels[levelIndex - 1];
        if (high >= prevLevel.price) {
          const state = levelStates[levelIndex];
          const sellValue = state.quantity * prevLevel.price;
          const fee = sellValue * (config.feePercent / 100);
          const netSellValue = sellValue - fee;
          
          // Calculate profit
          const buyValue = state.quantity * state.buyPrice;
          const profit = netSellValue - buyValue;
          grossProfit += (sellValue - buyValue); // Gross before fees
          totalFees += fee;
          
          cashBalance += netSellValue;
          totalSells++;
          
          // Close the trade
          const openTrade = trades.find(
            t => t.buyLevelIndex === levelIndex && t.status === 'open'
          );
          if (openTrade) {
            openTrade.sellLevelIndex = levelIndex - 1;
            openTrade.sellPrice = prevLevel.price;
            openTrade.sellTimestamp = timestamp;
            openTrade.sellIndex = candleIndex;
            openTrade.pnlAbsolute = profit;
            openTrade.pnlPercent = (profit / buyValue) * 100;
            openTrade.status = 'closed';
          }
          
          levelStates[levelIndex] = { filled: false, buyPrice: 0, quantity: 0 };
        }
      }
    });
    
    // STOP LOSS: Process after all buys/sells, find the FIRST position that hits stop loss
    // In reality, price moves through levels one by one, so only the highest position
    // (first to reach -X%) should trigger stop loss per candle
    if (config.stopLossEnabled) {
      // Find all positions that would hit stop loss this candle
      const stopLossCandidates: { levelIndex: number; stopLossPrice: number; state: typeof levelStates[0] }[] = [];
      
      gridLevels.forEach((level, levelIndex) => {
        if (levelStates[levelIndex].filled && !boughtThisCandle.has(levelIndex)) {
          const state = levelStates[levelIndex];
          const stopLossTriggerPrice = state.buyPrice * stopLossPrice;
          
          if (low <= stopLossTriggerPrice) {
            stopLossCandidates.push({ levelIndex, stopLossPrice: stopLossTriggerPrice, state: { ...state } });
          }
        }
      });
      
      // Sort by stop loss price descending (highest price = first to be hit when price drops)
      stopLossCandidates.sort((a, b) => b.stopLossPrice - a.stopLossPrice);
      
      // Only trigger the FIRST stop loss (the one with highest trigger price)
      // This is most realistic - when price drops, it hits the highest stop loss first
      if (stopLossCandidates.length > 0) {
        const { levelIndex, stopLossPrice: triggerPrice, state } = stopLossCandidates[0];
        
        const sellPrice = triggerPrice;
        const sellValue = state.quantity * sellPrice;
        const fee = sellValue * (config.feePercent / 100);
        const netSellValue = sellValue - fee;
        
        // Calculate loss
        const buyValue = state.quantity * state.buyPrice;
        const loss = netSellValue - buyValue;
        stopLossTotal += Math.abs(loss);
        stopLossTriggered++;
        totalFees += fee;
        
        cashBalance += netSellValue;
        totalSells++;
        
        // Close the trade as stop loss
        const openTrade = trades.find(
          t => t.buyLevelIndex === levelIndex && t.status === 'open'
        );
        if (openTrade) {
          openTrade.sellLevelIndex = levelIndex;
          openTrade.sellPrice = sellPrice;
          openTrade.sellTimestamp = timestamp;
          openTrade.sellIndex = candleIndex;
          openTrade.pnlAbsolute = loss;
          openTrade.pnlPercent = (loss / buyValue) * 100;
          openTrade.status = 'closed';
          openTrade.isStopLoss = true;
        }
        
        levelStates[levelIndex] = { filled: false, buyPrice: 0, quantity: 0 };
      }
    }
    
    // Calculate portfolio value for timeline
    const holdingsValue = levelStates.reduce((sum, state, idx) => {
      if (state.filled) {
        return sum + state.quantity * close;
      }
      return sum;
    }, 0);
    const portfolioValue = cashBalance + holdingsValue;
    
    maxPortfolioValue = Math.max(maxPortfolioValue, portfolioValue);
    minPortfolioValue = Math.min(minPortfolioValue, portfolioValue);
    
    // Record timeline point
    if (candleIndex % Math.max(1, Math.floor(ohlcData.length / 100)) === 0 || candleIndex === ohlcData.length - 1) {
      timeline.push({
        timestamp,
        candleIndex,
        price: close,
        portfolioValue,
        cashBalance,
        holdingsValue,
        openPositions: levelStates.filter(s => s.filled).length,
      });
    }
  });
  
  // Calculate final values
  const lastCandle = ohlcData[ohlcData.length - 1];
  const finalHoldingsValue = levelStates.reduce((sum, state) => {
    if (state.filled) {
      return sum + state.quantity * lastCandle.close;
    }
    return sum;
  }, 0);
  const finalValue = cashBalance + finalHoldingsValue;
  
  // Calculate hold return (buy and hold comparison)
  const firstPrice = ohlcData[0].close;
  const lastPrice = lastCandle.close;
  const holdReturn = ((lastPrice - firstPrice) / firstPrice) * 100;
  
  // Calculate stats
  const netProfit = grossProfit - totalFees;
  const totalRoundTrips = trades.filter(t => t.status === 'closed').length;
  
  const stats: GridBacktestStats = {
    totalRoundTrips,
    totalBuys,
    totalSells,
    grossProfitAbsolute: grossProfit,
    totalFeesAbsolute: totalFees,
    totalFeesPercent: (totalFees / config.totalInvestment) * 100,
    totalProfitAbsolute: netProfit,
    totalProfitPercent: (netProfit / config.totalInvestment) * 100,
    averageProfitPerTrade: totalRoundTrips > 0 ? netProfit / totalRoundTrips : 0,
    gridProfitPerLevel: config.gridSpacingPercent,
    priceRangeCoverage: calculatePriceRangeCoverage(ohlcData, maxPrice, minPrice),
    initialInvestment: config.totalInvestment,
    finalValue,
    roi: ((finalValue - config.totalInvestment) / config.totalInvestment) * 100,
    maxDrawdownPercent: ((maxPortfolioValue - minPortfolioValue) / maxPortfolioValue) * 100,
    timeInMarket: calculateTimeInMarket(timeline),
    holdReturn,
    gridVsHoldDiff: ((finalValue - config.totalInvestment) / config.totalInvestment) * 100 - holdReturn,
    profitableWithoutFees: grossProfit > 0,
    breakEvenFeePercent: totalRoundTrips > 0 ? (grossProfit / (totalBuys + totalSells)) / (config.totalInvestment / gridLevels.length) * 100 : 0,
  };
  
  return {
    configId: config.id,
    computedUpperPrice: maxPrice,
    computedLowerPrice: minPrice,
    computedGridCount: gridLevels.length,
    trades,
    stats,
    stopLossTriggered,
    stopLossTotal,
    timeline,
    gridLevels,
  };
};

// ============= Helper Functions =============

const calculatePriceRangeCoverage = (
  ohlcData: OHLCPoint[],
  upperPrice: number,
  lowerPrice: number,
): number => {
  const inRangeCandles = ohlcData.filter(
    c => c.low >= lowerPrice && c.high <= upperPrice
  ).length;
  return (inRangeCandles / ohlcData.length) * 100;
};

const calculateTimeInMarket = (timeline: GridTimelinePoint[]): number => {
  if (timeline.length === 0) return 0;
  const pointsWithPositions = timeline.filter(t => t.openPositions > 0).length;
  return (pointsWithPositions / timeline.length) * 100;
};

const createEmptyCustomResult = (config: CustomGridConfig): CustomGridBacktestResult => ({
  configId: config.id,
  computedUpperPrice: 0,
  computedLowerPrice: 0,
  computedGridCount: 0,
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
    gridProfitPerLevel: config.gridSpacingPercent,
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
  stopLossTriggered: 0,
  stopLossTotal: 0,
  timeline: [],
  gridLevels: [],
});

/**
 * Validate custom grid configuration
 */
export const validateCustomGridConfig = (config: Partial<CustomGridConfig>): string[] => {
  const errors: string[] = [];
  
  if (!config.gridSpacingPercent || config.gridSpacingPercent <= 0) {
    errors.push('Grid spacing must be greater than 0%');
  }
  if (config.gridSpacingPercent && config.gridSpacingPercent > 50) {
    errors.push('Grid spacing cannot exceed 50%');
  }
  if (!config.stopAtPercent || config.stopAtPercent <= 0) {
    errors.push('Stop at % must be greater than 0%');
  }
  if (config.stopAtPercent && config.stopAtPercent >= 100) {
    errors.push('Stop at % must be less than 100%');
  }
  if (!config.totalInvestment || config.totalInvestment <= 0) {
    errors.push('Investment must be greater than 0');
  }
  if (config.feePercent !== undefined && config.feePercent < 0) {
    errors.push('Fee cannot be negative');
  }
  
  return errors;
};
