import { OHLCPoint } from '@/features/crypto/types/crypto';
import { calculateIndicator, IndicatorConfig, IndicatorValue } from '@/features/crypto/services/indicators';
import {
  SignalGridConfig,
  SignalGridTrade,
  SignalGridBacktestResult,
  SignalGridBacktestStats,
  SignalGridTimelinePoint,
} from '../types/signalGridTypes';
import { v4 as uuidv4 } from 'uuid';

// Calculate SuperTrend values for the given candles
const calculateSupertrend = (
  candles: OHLCPoint[],
  period: number,
  multiplier: number
): IndicatorValue[] => {
  const config: IndicatorConfig = {
    id: 'supertrend-backtest',
    type: 'supertrend',
    params: { period, multiplier },
    color: '#22c55e',
    visible: true,
  };

  const result = calculateIndicator(candles, config);
  return result.values;
};

// Check if the SuperTrend just turned bullish (previous was down, current is up)
const isBullishReversal = (
  supertrendValues: IndicatorValue[],
  index: number
): boolean => {
  if (index < 1) return false;
  const current = supertrendValues[index];
  const previous = supertrendValues[index - 1];

  return (
    previous.direction === 'down' &&
    current.direction === 'up'
  );
};

// Check if price can open a new trade based on spacing rule
const canOpenTradeWithSpacing = (
  openTrades: SignalGridTrade[],
  currentPrice: number,
  minSpacingPercent: number
): boolean => {
  if (openTrades.length === 0) return true;

  // Find the last opened trade (most recent entry)
  const lastOpenTrade = openTrades.reduce((latest, trade) =>
    trade.entryIndex > latest.entryIndex ? trade : latest
  );

  // Check if the last trade's entry price is at least minSpacingPercent higher
  const minRequiredPrice = currentPrice * (1 + minSpacingPercent / 100);
  return lastOpenTrade.entryPrice >= minRequiredPrice;
};

// Check if a trade should close (TP or SL only - open trades remain open at end of data)
const checkTradeExit = (
  trade: SignalGridTrade,
  candle: OHLCPoint
): { shouldClose: boolean; exitPrice: number; exitReason: 'take_profit' | 'stop_loss' } | null => {
  // Check stop loss first (worst case scenario - use low of candle)
  if (candle.low <= trade.stopLossPrice) {
    return {
      shouldClose: true,
      exitPrice: trade.stopLossPrice, // Assume filled at SL level
      exitReason: 'stop_loss',
    };
  }

  // Check take profit (use high of candle)
  if (candle.high >= trade.takeProfitPrice) {
    return {
      shouldClose: true,
      exitPrice: trade.takeProfitPrice, // Assume filled at TP level
      exitReason: 'take_profit',
    };
  }

  // Trade remains open - don't close at end of data
  return null;
};

// Calculate trade P&L
const calculateTradePnl = (
  entryPrice: number,
  exitPrice: number,
  quantity: number,
  feePercent: number
): { pnlAbsolute: number; pnlPercent: number } => {
  const entryValue = entryPrice * quantity;
  const exitValue = exitPrice * quantity;
  const entryFee = entryValue * (feePercent / 100);
  const exitFee = exitValue * (feePercent / 100);

  const pnlAbsolute = exitValue - entryValue - entryFee - exitFee;
  const pnlPercent = ((exitPrice - entryPrice) / entryPrice) * 100 - (2 * feePercent);

  return { pnlAbsolute, pnlPercent };
};

// Determine trade status based on P&L
const getTradeStatus = (pnlAbsolute: number): 'closed_profit' | 'closed_loss' | 'closed_neutral' => {
  if (pnlAbsolute > 0) return 'closed_profit';
  if (pnlAbsolute < 0) return 'closed_loss';
  return 'closed_neutral';
};

// Main backtest function
export const runSignalGridBacktest = (
  candles: OHLCPoint[],
  config: SignalGridConfig,
  initialCapital: number = 10000
): SignalGridBacktestResult => {
  // Calculate SuperTrend
  const supertrendValues = calculateSupertrend(
    candles,
    config.supertrendPeriod,
    config.supertrendMultiplier
  );

  // State
  let cashBalance = initialCapital;
  const trades: SignalGridTrade[] = [];
  const timeline: SignalGridTimelinePoint[] = [];
  let tradesBlockedBySpacing = 0;

  // Process each candle
  candles.forEach((candle, index) => {
    const isLastCandle = index === candles.length - 1;
    const supertrendValue = supertrendValues[index];

    // Get currently open trades
    const openTrades = trades.filter((t) => t.status === 'open');

    // 1. Check exit conditions for all open trades (TP/SL only)
    openTrades.forEach((trade) => {
      const exitInfo = checkTradeExit(trade, candle);
      if (exitInfo) {
        // Close the trade
        const { pnlAbsolute, pnlPercent } = calculateTradePnl(
          trade.entryPrice,
          exitInfo.exitPrice,
          trade.quantity,
          config.feePercent
        );

        // Update trade
        trade.exitPrice = exitInfo.exitPrice;
        trade.exitTimestamp = candle.timestamp;
        trade.exitIndex = index;
        trade.exitReason = exitInfo.exitReason;
        trade.pnlAbsolute = pnlAbsolute;
        trade.pnlPercent = pnlPercent;
        trade.status = getTradeStatus(pnlAbsolute);

        // Add value back to cash (entry value + P&L)
        const exitValue = exitInfo.exitPrice * trade.quantity;
        const exitFee = exitValue * (config.feePercent / 100);
        cashBalance += exitValue - exitFee;
      }
    });

    // 2. Check entry conditions (only if not last candle to allow TP/SL to work)
    if (!isLastCandle && isBullishReversal(supertrendValues, index)) {
      const stillOpenTrades = trades.filter((t) => t.status === 'open');
      const entryPrice = candle.close;

      // Check spacing rule
      if (canOpenTradeWithSpacing(stillOpenTrades, entryPrice, config.minSpacingPercent)) {
        // Check if we have enough cash
        const entryFee = config.amountPerTrade * (config.feePercent / 100);
        const totalEntryCost = config.amountPerTrade + entryFee;

        if (cashBalance >= totalEntryCost) {
          // Calculate TP and SL prices
          const takeProfitPrice = entryPrice * (1 + config.takeProfitPercent / 100);
          const stopLossPrice = entryPrice * (1 - config.stopLossPercent / 100);
          const quantity = config.amountPerTrade / entryPrice;

          // Create new trade
          const newTrade: SignalGridTrade = {
            id: uuidv4(),
            configId: config.id,
            entryPrice,
            entryTimestamp: candle.timestamp,
            entryIndex: index,
            quantity,
            takeProfitPrice,
            stopLossPrice,
            status: 'open',
          };

          trades.push(newTrade);
          cashBalance -= totalEntryCost;
        }
      } else {
        tradesBlockedBySpacing++;
      }
    }

    // 3. Record timeline point
    const currentOpenTrades = trades.filter((t) => t.status === 'open');
    const holdingValue = currentOpenTrades.reduce(
      (sum, t) => sum + t.quantity * candle.close,
      0
    );
    const portfolioValue = cashBalance + holdingValue;

    timeline.push({
      timestamp: candle.timestamp,
      index,
      portfolioValue,
      cashBalance,
      holdingValue,
      openTradesCount: currentOpenTrades.length,
      totalClosedTrades: trades.filter((t) => t.status !== 'open').length,
      supertrendValue: supertrendValue.value,
      supertrendDirection: supertrendValue.direction || null,
    });
  });

  // Calculate stats
  const stats = calculateStats(trades, timeline, initialCapital, tradesBlockedBySpacing);

  return {
    configId: config.id,
    trades,
    stats,
    timeline,
    supertrendData: supertrendValues.map((v) => ({
      timestamp: v.timestamp,
      value: v.value,
      direction: v.direction || 'up',
    })),
  };
};

// Calculate comprehensive backtest statistics
const calculateStats = (
  trades: SignalGridTrade[],
  timeline: SignalGridTimelinePoint[],
  initialCapital: number,
  tradesBlockedBySpacing: number
): SignalGridBacktestStats => {
  // Only count resolved trades (TP or SL hit) - not open/holding trades
  const closedTrades = trades.filter((t) => t.status === 'closed_profit' || t.status === 'closed_loss' || t.status === 'closed_neutral');
  const openTrades = trades.filter((t) => t.status === 'open');
  // Win/loss only from resolved trades - open trades are not counted
  const winningTrades = closedTrades.filter((t) => (t.pnlAbsolute || 0) > 0);
  const losingTrades = closedTrades.filter((t) => (t.pnlAbsolute || 0) < 0);

  const totalProfit = winningTrades.reduce((sum, t) => sum + (t.pnlAbsolute || 0), 0);
  const totalLoss = Math.abs(losingTrades.reduce((sum, t) => sum + (t.pnlAbsolute || 0), 0));
  const netPnl = totalProfit - totalLoss;

  const finalCapital = timeline.length > 0 ? timeline[timeline.length - 1].portfolioValue : initialCapital;
  const totalReturn = finalCapital - initialCapital;
  const totalReturnPercent = (totalReturn / initialCapital) * 100;

  // Calculate max drawdown
  let maxDrawdown = 0;
  let maxDrawdownPercent = 0;
  let peak = initialCapital;

  timeline.forEach((point) => {
    if (point.portfolioValue > peak) {
      peak = point.portfolioValue;
    }
    const drawdown = peak - point.portfolioValue;
    const drawdownPercent = (drawdown / peak) * 100;
    if (drawdown > maxDrawdown) {
      maxDrawdown = drawdown;
      maxDrawdownPercent = drawdownPercent;
    }
  });

  // Calculate fees (estimate based on trades)
  const totalFeesPaid = trades.reduce((sum, t) => {
    const entryFee = t.entryPrice * t.quantity * 0.001; // Assuming 0.1% fee
    const exitFee = t.exitPrice ? t.exitPrice * t.quantity * 0.001 : 0;
    return sum + entryFee + exitFee;
  }, 0);

  // Best/worst trades
  const tradesPnl = closedTrades.map((t) => t.pnlAbsolute || 0);
  const bestTrade = tradesPnl.length > 0 ? Math.max(...tradesPnl) : 0;
  const worstTrade = tradesPnl.length > 0 ? Math.min(...tradesPnl) : 0;

  return {
    initialCapital,
    finalCapital,
    totalReturn,
    totalReturnPercent,
    totalTrades: trades.length,
    openTrades: openTrades.length,
    closedTrades: closedTrades.length,
    winningTrades: winningTrades.length,
    losingTrades: losingTrades.length,
    winRate: closedTrades.length > 0 ? (winningTrades.length / closedTrades.length) * 100 : 0,
    totalProfit,
    totalLoss,
    netPnl,
    averageWin: winningTrades.length > 0 ? totalProfit / winningTrades.length : 0,
    averageLoss: losingTrades.length > 0 ? totalLoss / losingTrades.length : 0,
    profitFactor: totalLoss > 0 ? totalProfit / totalLoss : totalProfit > 0 ? Infinity : 0,
    totalFeesPaid,
    maxDrawdown,
    maxDrawdownPercent,
    tradesBlockedBySpacing,
    bestTrade,
    worstTrade,
  };
};

export type { SignalGridBacktestResult };
