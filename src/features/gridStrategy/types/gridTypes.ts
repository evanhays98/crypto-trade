// ============= Grid Trading Strategy Types =============

export type GridMode = 'arithmetic' | 'geometric';
export type GridStrategyType = 'standard' | 'custom';

/**
 * Grid Trading Configuration
 * 
 * Grid trading places buy and sell orders at set intervals within a price range.
 * It profits from price oscillation within the range, not from predicting direction.
 */
export interface GridConfig {
  id: string;
  name: string;
  
  // Price range
  upperPrice: number;          // Upper bound of grid
  lowerPrice: number;          // Lower bound of grid
  
  // Grid structure
  gridCount: number;           // Number of grid levels (2-200)
  mode: GridMode;              // arithmetic = equal $ gaps, geometric = equal % gaps
  
  // Investment
  totalInvestment: number;     // Total amount in quote currency (USDT)
  
  // Fees (per trade, one-way)
  feePercent: number;          // Trading fee % (e.g., 0.1 for Binance, 0.4 for Coinbase)
  
  // State
  enabled: boolean;
  createdAt: number;
}

/**
 * Custom Grid Configuration
 * 
 * Instead of fixed price range, uses percentage-based grid spacing
 * from max price down to a minimum threshold.
 */
export interface CustomGridConfig {
  id: string;
  name: string;
  
  // Grid structure (percentage-based)
  gridSpacingPercent: number;  // Spacing between grid lines (e.g., 1 = 1%)
  stopAtPercent: number;       // Stop creating grids at X% of max price (e.g., 10 = 10%)
  
  // Investment
  totalInvestment: number;     // Total amount in quote currency (USDT)
  
  // Fees (per trade, one-way)
  feePercent: number;          // Trading fee % (e.g., 0.1 for Binance, 0.4 for Coinbase)
  
  // Stop Loss
  stopLossEnabled: boolean;    // Whether stop loss is active
  stopLossPercent: number;     // Stop loss % below buy price (e.g., 5 = sell if -5%)
  
  // State
  enabled: boolean;
  createdAt: number;
}

/**
 * Custom Grid backtest result (extends standard result)
 */
export interface CustomGridBacktestResult {
  configId: string;
  
  // Computed price range (from OHLC data)
  computedUpperPrice: number;  // Max price from data
  computedLowerPrice: number;  // stopAtPercent of max
  computedGridCount: number;   // Number of grid levels generated
  
  // All trades (completed round trips)
  trades: GridTrade[];
  
  // Statistics
  stats: GridBacktestStats;
  
  // Stop loss stats
  stopLossTriggered: number;   // Number of stop losses triggered
  stopLossTotal: number;       // Total loss from stop losses
  
  // Timeline data for visualization
  timeline: GridTimelinePoint[];
  
  // Grid levels for visualization
  gridLevels: GridLevel[];
}

/**
 * A single grid level with buy/sell prices
 */
export interface GridLevel {
  index: number;
  price: number;               // Grid line price
  buyPrice: number;            // Price at which to buy (this level)
  sellPrice: number;           // Price at which to sell (level above)
  quantityPerGrid: number;     // Amount to trade at this level
  isFilled: boolean;           // Whether there's a position at this level
}

/**
 * A completed grid trade (buy at one level, sell at next)
 */
export interface GridTrade {
  id: string;
  gridConfigId: string;
  
  // Buy side
  buyLevelIndex: number;
  buyPrice: number;
  buyTimestamp: number;
  buyIndex: number;            // Candle index
  
  // Sell side (when closed)
  sellLevelIndex?: number;
  sellPrice?: number;
  sellTimestamp?: number;
  sellIndex?: number;
  
  // P&L
  quantity: number;
  pnlAbsolute?: number;
  pnlPercent?: number;
  
  // Stop loss
  isStopLoss?: boolean;        // Whether this trade was closed by stop loss
  
  status: 'open' | 'closed';
}

/**
 * Grid backtest result
 */
export interface GridBacktestResult {
  configId: string;
  
  // All trades (completed round trips)
  trades: GridTrade[];
  
  // Statistics
  stats: GridBacktestStats;
  
  // Timeline data for visualization
  timeline: GridTimelinePoint[];
  
  // Grid levels for visualization
  gridLevels: GridLevel[];
}

export interface GridBacktestStats {
  // Trade counts
  totalRoundTrips: number;        // Completed buy-sell cycles
  totalBuys: number;
  totalSells: number;
  
  // Profitability (before fees)
  grossProfitAbsolute: number;    // Gross profit before fees
  
  // Fees
  totalFeesAbsolute: number;      // Total fees paid
  totalFeesPercent: number;       // Fees as % of investment
  
  // Profitability (after fees)
  totalProfitAbsolute: number;    // Net profit after fees
  totalProfitPercent: number;     // Net profit as % of investment
  averageProfitPerTrade: number;  // Average net profit per round trip
  
  // Grid efficiency
  gridProfitPerLevel: number;     // Expected profit per level cross
  priceRangeCoverage: number;     // % of price range actually used
  
  // Investment metrics
  initialInvestment: number;
  finalValue: number;
  roi: number;                    // Return on investment %
  
  // Risk metrics
  maxDrawdownPercent: number;
  timeInMarket: number;           // % of time with open positions
  
  // Comparison
  holdReturn: number;             // What buy-and-hold would have returned
  gridVsHoldDiff: number;         // Grid profit - Hold profit
  
  // Fee impact
  profitableWithoutFees: boolean; // Would be profitable without fees?
  breakEvenFeePercent: number;    // Max fee % to remain profitable
}

export interface GridTimelinePoint {
  timestamp: number;
  candleIndex: number;
  price: number;
  portfolioValue: number;         // Total value (cash + holdings)
  cashBalance: number;
  holdingsValue: number;
  openPositions: number;          // Number of filled grid levels
  eventType?: 'buy' | 'sell';
  eventLevel?: number;
}

// ============= Presets =============

export interface GridPreset {
  id: string;
  name: string;
  description: string;
  gridCount: number;
  mode: GridMode;
  rangePercent: number;          // How wide the range should be (% from current price)
}

export const GRID_PRESETS: GridPreset[] = [
  {
    id: 'conservative',
    name: 'Conservative',
    description: 'Narrow range, few grids. Lower profit but safer.',
    gridCount: 10,
    mode: 'arithmetic',
    rangePercent: 10,
  },
  {
    id: 'balanced',
    name: 'Balanced',
    description: 'Medium range and grid density. Good for most markets.',
    gridCount: 25,
    mode: 'arithmetic',
    rangePercent: 20,
  },
  {
    id: 'aggressive',
    name: 'Aggressive',
    description: 'Wide range, many grids. Higher potential but needs volatility.',
    gridCount: 50,
    mode: 'geometric',
    rangePercent: 40,
  },
  {
    id: 'scalping',
    name: 'Scalping',
    description: 'Very tight range, many grids. For stable coins or tight ranges.',
    gridCount: 100,
    mode: 'arithmetic',
    rangePercent: 5,
  },
];
