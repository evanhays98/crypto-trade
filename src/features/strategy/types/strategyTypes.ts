import { IndicatorType } from '@/features/crypto/services/indicators';

// ============= Condition Types =============

export type ConditionOperator = 
  | 'crosses_above'    // Indicator crosses above value/indicator
  | 'crosses_below'    // Indicator crosses below value/indicator
  | 'greater_than'     // Indicator > value/indicator
  | 'less_than'        // Indicator < value/indicator
  | 'equals'           // Indicator equals value (with tolerance)
  // New: State-based operators
  | 'is_bullish'       // Supertrend/trend indicator is bullish (direction = 1)
  | 'is_bearish'       // Supertrend/trend indicator is bearish (direction = -1)
  | 'turns_bullish'    // Just turned bullish (was bearish, now bullish)
  | 'turns_bearish'    // Just turned bearish (was bullish, now bearish)
  // New: Slope-based operators
  | 'is_rising'        // Value increasing over lookback period
  | 'is_falling';      // Value decreasing over lookback period

export type ConditionSource = 
  | 'price_close'
  | 'price_open'
  | 'price_high'
  | 'price_low'
  | 'indicator';

// Inline indicator config for strategy conditions (doesn't need to be on chart)
export interface StrategyIndicatorConfig {
  type: IndicatorType;
  params: Record<string, number>;
  field?: 'value' | 'upper' | 'lower' | 'signal' | 'histogram' | 'direction' | 'plusDI' | 'minusDI' | 'volumeRatio';
}

export interface ConditionTarget {
  type: 'value' | 'indicator' | 'price' | 'none';  // 'none' for state-based operators
  value?: number;           // For fixed value comparison
  indicator?: StrategyIndicatorConfig;  // For indicator comparison
  priceField?: 'close' | 'open' | 'high' | 'low';
}

// Reset condition for cooldown system
export interface ResetCondition {
  enabled: boolean;
  condition: Omit<StrategyCondition, 'id' | 'enabled' | 'resetCondition'>;  // The condition that must be true to allow re-entry
}

export interface StrategyCondition {
  id: string;
  source: {
    type: ConditionSource;
    indicator?: StrategyIndicatorConfig;  // Inline indicator config
    indicatorField?: 'value' | 'upper' | 'lower' | 'signal' | 'histogram' | 'direction' | 'plusDI' | 'minusDI' | 'volumeRatio';
  };
  operator: ConditionOperator;
  target: ConditionTarget;
  enabled: boolean;
  // New: Additional parameters for advanced operators
  lookbackPeriod?: number;      // For is_rising/is_falling - how many candles to check
  resetCondition?: ResetCondition;  // For cooldown - must see this condition before re-entry
}

// ============= Strategy Types =============

export type StrategyDirection = 'long' | 'short';

// Simple percentage-based exit (TP/SL)
export interface PercentageExitCondition {
  type: 'take_profit' | 'stop_loss' | 'trailing_stop';
  value: number;           // Percentage for TP/SL/trailing
  enabled: boolean;
}

export interface Strategy {
  id: string;
  name: string;
  direction: StrategyDirection;
  entryConditions: StrategyCondition[];      // All conditions must be true (AND)
  exitConditions: StrategyCondition[];       // Signal-based exit conditions (OR - any triggers exit)
  takeProfitPercent: number | null;          // Optional TP percentage
  stopLossPercent: number | null;            // Optional SL percentage
  trailingStopPercent: number | null;        // Optional trailing stop percentage
  allowMultipleOpenTrades?: boolean;         // Allow opening new trades even if there are already open trades (default: false)
  enabled: boolean;
}

// ============= Trade Types =============

export type TradeStatus = 'open' | 'closed_profit' | 'closed_loss' | 'indeterminate';

export interface Trade {
  id: string;
  strategyId: string;
  direction: StrategyDirection;
  entryIndex: number;
  entryTimestamp: number;
  entryPrice: number;
  exitIndex?: number;
  exitTimestamp?: number;
  exitPrice?: number;
  exitReason?: 'take_profit' | 'stop_loss' | 'trailing_stop' | 'signal' | 'end_of_data' | 'indeterminate';
  exitConditionId?: string;  // ID of the signal condition that triggered exit
  pnlPercent?: number;
  pnlAbsolute?: number;
  status: TradeStatus;
}

// ============= Signal Types (for chart display) =============

export interface TradeSignal {
  index: number;
  timestamp: number;
  price: number;
  type: 'entry_long' | 'entry_short' | 'exit_long' | 'exit_short';
  strategyName: string;
}

// ============= Backtest Results =============

export interface BacktestStats {
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  indeterminateTrades: number;
  winRate: number;           // Based only on determinate trades
  totalPnlPercent: number;   // Based only on determinate trades
  averagePnlPercent: number; // Based only on determinate trades
  maxDrawdownPercent: number;
  profitFactor: number;  // Gross profit / Gross loss
  sharpeRatio?: number;
}

export interface BacktestResult {
  strategyId: string;
  trades: Trade[];
  signals: TradeSignal[];
  stats: BacktestStats;
  equityCurve: { timestamp: number; equity: number }[];
}
