// ============ INDICATOR TYPES ============

export type IndicatorType = 'RSI' | 'MACD' | 'SMA' | 'EMA' | 'BollingerBands' | 'Stochastic' | 'ATR';

export interface RSIParams {
  period: number; // 7-21, default 14
}

export interface MACDParams {
  fastPeriod: number; // default 12
  slowPeriod: number; // default 26
  signalPeriod: number; // default 9
}

export interface SMAParams {
  period: number; // 10-200
}

export interface EMAParams {
  period: number; // 10-200
}

export interface BollingerParams {
  period: number; // default 20
  stdDev: number; // default 2.0
}

export interface StochasticParams {
  kPeriod: number; // default 14
  dPeriod: number; // default 3
}

export interface ATRParams {
  period: number; // default 14
}

export type IndicatorParams = 
  | { type: 'RSI'; params: RSIParams }
  | { type: 'MACD'; params: MACDParams }
  | { type: 'SMA'; params: SMAParams }
  | { type: 'EMA'; params: EMAParams }
  | { type: 'BollingerBands'; params: BollingerParams }
  | { type: 'Stochastic'; params: StochasticParams }
  | { type: 'ATR'; params: ATRParams };

export interface IndicatorConfig {
  type: IndicatorType;
  enabled: boolean;
  params: RSIParams | MACDParams | SMAParams | EMAParams | BollingerParams | StochasticParams | ATRParams;
}

// ============ CONDITION TYPES ============

export type ComparisonOperator = 'crossesAbove' | 'crossesBelow' | 'greaterThan' | 'lessThan';

export type ConditionSource = 
  | 'price'
  | 'RSI'
  | 'MACD_line'
  | 'MACD_signal'
  | 'MACD_histogram'
  | 'SMA'
  | 'EMA'
  | 'BB_upper'
  | 'BB_middle'
  | 'BB_lower'
  | 'Stochastic_K'
  | 'Stochastic_D';

export type ConditionTarget = ConditionSource | 'value';

export interface Condition {
  id: string;
  source: ConditionSource;
  operator: ComparisonOperator;
  target: ConditionTarget;
  targetValue?: number; // Used when target is 'value'
  enabled: boolean;
}

export type ConditionLogic = 'AND' | 'OR';

export interface ConditionGroup {
  conditions: Condition[];
  logic: ConditionLogic;
}

// ============ STRATEGY TYPES ============

export interface RiskManagement {
  stopLossPercent: number | null; // e.g., 5 for -5%
  takeProfitPercent: number | null; // e.g., 10 for +10%
  trailingStopPercent: number | null;
  positionSizePercent: number; // % of capital per trade, default 100
}

export interface Strategy {
  id: string;
  name: string;
  indicators: IndicatorConfig[];
  buyConditions: ConditionGroup;
  sellConditions: ConditionGroup;
  riskManagement: RiskManagement;
}

// ============ BACKTEST TYPES ============

export type TradeType = 'buy' | 'sell';
export type TradeResult = 'win' | 'loss';

export interface Trade {
  id: string;
  entryDate: number; // timestamp
  exitDate: number; // timestamp
  entryPrice: number;
  exitPrice: number;
  type: TradeType;
  result: TradeResult;
  profitLossPercent: number;
  profitLossAmount: number;
  exitReason: 'signal' | 'stopLoss' | 'takeProfit' | 'trailingStop';
}

export interface BacktestResults {
  totalReturnPercent: number;
  totalReturnAmount: number;
  winRate: number; // 0-100
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  averageWinPercent: number;
  averageLossPercent: number;
  maxDrawdownPercent: number;
  profitFactor: number; // gross profit / gross loss
  sharpeRatio: number;
  trades: Trade[];
  equityCurve: { timestamp: number; equity: number }[];
}

export interface BacktestConfig {
  initialCapital: number;
  tradingFeePercent: number; // e.g., 0.1 for 0.1%
}

// ============ PRESET STRATEGIES ============

export type PresetStrategyId = 
  | 'rsi_oversold'
  | 'golden_cross'
  | 'macd_crossover'
  | 'bollinger_bounce'
  | 'custom';

export interface PresetStrategy {
  id: PresetStrategyId;
  name: string;
  description: string;
  strategy: Omit<Strategy, 'id' | 'name'>;
}

// ============ DEFAULT VALUES ============

export const DEFAULT_INDICATOR_PARAMS: Record<IndicatorType, IndicatorConfig['params']> = {
  RSI: { period: 14 },
  MACD: { fastPeriod: 12, slowPeriod: 26, signalPeriod: 9 },
  SMA: { period: 20 },
  EMA: { period: 50 },
  BollingerBands: { period: 20, stdDev: 2 },
  Stochastic: { kPeriod: 14, dPeriod: 3 },
  ATR: { period: 14 },
};

export const DEFAULT_RISK_MANAGEMENT: RiskManagement = {
  stopLossPercent: 5,
  takeProfitPercent: 10,
  trailingStopPercent: null,
  positionSizePercent: 100,
};

export const DEFAULT_BACKTEST_CONFIG: BacktestConfig = {
  initialCapital: 10000,
  tradingFeePercent: 0.1,
};
