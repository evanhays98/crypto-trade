export type SignalGridMode = 'supertrend';

export interface SignalGridConfig {
  id: string;
  name: string;
  coinId: string;
  // Trade settings
  amountPerTrade: number; // e.g., 10 euros per trade
  takeProfitPercent: number; // e.g., 1%
  stopLossPercent: number; // e.g., 10%
  minSpacingPercent: number; // e.g., 0.5% - minimum distance between open trades
  // Indicator settings
  signalMode: SignalGridMode;
  supertrendPeriod: number; // e.g., 10
  supertrendMultiplier: number; // e.g., 3
  // Fee settings
  feePercent: number; // e.g., 0.1%
  // Meta
  enabled: boolean;
  createdAt: number;
}

export interface SignalGridTrade {
  id: string;
  configId: string;
  // Entry
  entryPrice: number;
  entryTimestamp: number;
  entryIndex: number;
  quantity: number; // amount of coin purchased
  // Exit (optional for open/holding trades)
  exitPrice?: number;
  exitTimestamp?: number;
  exitIndex?: number;
  exitReason?: 'take_profit' | 'stop_loss';
  // P&L (only set for closed trades)
  pnlAbsolute?: number;
  pnlPercent?: number;
  // Status: 'open' means holding/unresolved
  status: 'open' | 'closed_profit' | 'closed_loss' | 'closed_neutral';
  // Levels for reference
  takeProfitPrice: number;
  stopLossPrice: number;
}

export interface SignalGridTimelinePoint {
  timestamp: number;
  index: number;
  portfolioValue: number;
  cashBalance: number;
  holdingValue: number;
  openTradesCount: number;
  totalClosedTrades: number;
  supertrendValue: number | null;
  supertrendDirection: 'up' | 'down' | null;
}

export interface SignalGridBacktestStats {
  // Capital
  initialCapital: number;
  finalCapital: number;
  totalReturn: number;
  totalReturnPercent: number;
  // Trades
  totalTrades: number;
  openTrades: number;
  closedTrades: number;
  winningTrades: number;
  losingTrades: number;
  winRate: number;
  // P&L
  totalProfit: number;
  totalLoss: number;
  netPnl: number;
  averageWin: number;
  averageLoss: number;
  profitFactor: number;
  // Fees
  totalFeesPaid: number;
  // Drawdown
  maxDrawdown: number;
  maxDrawdownPercent: number;
  // Trades blocked by spacing rule
  tradesBlockedBySpacing: number;
  // Best/Worst
  bestTrade: number;
  worstTrade: number;
}

export interface SignalGridBacktestResult {
  configId: string;
  trades: SignalGridTrade[];
  stats: SignalGridBacktestStats;
  timeline: SignalGridTimelinePoint[];
  supertrendData: Array<{
    timestamp: number;
    value: number | null;
    direction: 'up' | 'down';
  }>;
}

export interface SignalGridState {
  configs: SignalGridConfig[];
  activeConfigId: string | null;
  backtestResults: Map<string, SignalGridBacktestResult>;
}

export const defaultSignalGridConfig: Omit<SignalGridConfig, 'id' | 'createdAt'> = {
  name: 'New Signal Grid',
  coinId: 'bitcoin',
  amountPerTrade: 10,
  takeProfitPercent: 1,
  stopLossPercent: 10,
  minSpacingPercent: 0.5,
  signalMode: 'supertrend',
  supertrendPeriod: 10,
  supertrendMultiplier: 3,
  feePercent: 0.1,
  enabled: true,
};
