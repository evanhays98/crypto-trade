import {
  RSI,
  MACD,
  SMA,
  EMA,
  BollingerBands,
  Stochastic,
  ATR,
} from 'technicalindicators';
import { PricePoint, OHLCPoint } from '@/features/crypto/types/crypto';
import {
  Strategy,
  IndicatorConfig,
  BacktestConfig,
  BacktestResults,
  Trade,
  Condition,
  ConditionGroup,
  RSIParams,
  MACDParams,
  SMAParams,
  EMAParams,
  BollingerParams,
  StochasticParams,
  ATRParams,
} from '@/features/strategy/types/strategy';
import { v4 as uuid } from 'uuid';

// ============ INDICATOR CALCULATION ============

interface IndicatorValues {
  RSI: number[];
  MACD_line: number[];
  MACD_signal: number[];
  MACD_histogram: number[];
  SMA: number[];
  EMA: number[];
  BB_upper: number[];
  BB_middle: number[];
  BB_lower: number[];
  Stochastic_K: number[];
  Stochastic_D: number[];
  ATR: number[];
}

const calculateIndicators = (
  prices: number[],
  ohlc: { high: number[]; low: number[]; close: number[] } | null,
  indicators: IndicatorConfig[]
): IndicatorValues => {
  const result: IndicatorValues = {
    RSI: [],
    MACD_line: [],
    MACD_signal: [],
    MACD_histogram: [],
    SMA: [],
    EMA: [],
    BB_upper: [],
    BB_middle: [],
    BB_lower: [],
    Stochastic_K: [],
    Stochastic_D: [],
    ATR: [],
  };

  indicators.forEach((indicator) => {
    if (!indicator.enabled) return;

    switch (indicator.type) {
      case 'RSI': {
        const params = indicator.params as RSIParams;
        const rsiValues = RSI.calculate({ values: prices, period: params.period });
        // Pad beginning with NaN to align with price array
        result.RSI = [...Array(prices.length - rsiValues.length).fill(NaN), ...rsiValues];
        break;
      }
      case 'MACD': {
        const params = indicator.params as MACDParams;
        const macdValues = MACD.calculate({
          values: prices,
          fastPeriod: params.fastPeriod,
          slowPeriod: params.slowPeriod,
          signalPeriod: params.signalPeriod,
          SimpleMAOscillator: false,
          SimpleMASignal: false,
        });
        const padLength = prices.length - macdValues.length;
        result.MACD_line = [...Array(padLength).fill(NaN), ...macdValues.map((v) => v.MACD ?? NaN)];
        result.MACD_signal = [...Array(padLength).fill(NaN), ...macdValues.map((v) => v.signal ?? NaN)];
        result.MACD_histogram = [...Array(padLength).fill(NaN), ...macdValues.map((v) => v.histogram ?? NaN)];
        break;
      }
      case 'SMA': {
        const params = indicator.params as SMAParams;
        const smaValues = SMA.calculate({ values: prices, period: params.period });
        result.SMA = [...Array(prices.length - smaValues.length).fill(NaN), ...smaValues];
        break;
      }
      case 'EMA': {
        const params = indicator.params as EMAParams;
        const emaValues = EMA.calculate({ values: prices, period: params.period });
        result.EMA = [...Array(prices.length - emaValues.length).fill(NaN), ...emaValues];
        break;
      }
      case 'BollingerBands': {
        const params = indicator.params as BollingerParams;
        const bbValues = BollingerBands.calculate({
          values: prices,
          period: params.period,
          stdDev: params.stdDev,
        });
        const padLength = prices.length - bbValues.length;
        result.BB_upper = [...Array(padLength).fill(NaN), ...bbValues.map((v) => v.upper)];
        result.BB_middle = [...Array(padLength).fill(NaN), ...bbValues.map((v) => v.middle)];
        result.BB_lower = [...Array(padLength).fill(NaN), ...bbValues.map((v) => v.lower)];
        break;
      }
      case 'Stochastic': {
        if (!ohlc) break;
        const params = indicator.params as StochasticParams;
        const stochValues = Stochastic.calculate({
          high: ohlc.high,
          low: ohlc.low,
          close: ohlc.close,
          period: params.kPeriod,
          signalPeriod: params.dPeriod,
        });
        const padLength = prices.length - stochValues.length;
        result.Stochastic_K = [...Array(padLength).fill(NaN), ...stochValues.map((v) => v.k)];
        result.Stochastic_D = [...Array(padLength).fill(NaN), ...stochValues.map((v) => v.d)];
        break;
      }
      case 'ATR': {
        if (!ohlc) break;
        const params = indicator.params as ATRParams;
        const atrValues = ATR.calculate({
          high: ohlc.high,
          low: ohlc.low,
          close: ohlc.close,
          period: params.period,
        });
        result.ATR = [...Array(prices.length - atrValues.length).fill(NaN), ...atrValues];
        break;
      }
    }
  });

  return result;
};

// ============ CONDITION EVALUATION ============

const getValue = (
  source: string,
  index: number,
  prices: number[],
  indicators: IndicatorValues
): number => {
  if (source === 'price') return prices[index];
  return (indicators as any)[source]?.[index] ?? NaN;
};

const evaluateCondition = (
  condition: Condition,
  index: number,
  prices: number[],
  indicators: IndicatorValues
): boolean => {
  if (!condition.enabled) return true; // Disabled conditions are ignored

  const currentValue = getValue(condition.source, index, prices, indicators);
  const prevValue = index > 0 ? getValue(condition.source, index - 1, prices, indicators) : NaN;

  let targetValue: number;
  let prevTargetValue: number;

  if (condition.target === 'value') {
    targetValue = condition.targetValue ?? 0;
    prevTargetValue = targetValue;
  } else {
    targetValue = getValue(condition.target, index, prices, indicators);
    prevTargetValue = index > 0 ? getValue(condition.target, index - 1, prices, indicators) : NaN;
  }

  if (isNaN(currentValue) || isNaN(targetValue)) return false;

  switch (condition.operator) {
    case 'greaterThan':
      return currentValue > targetValue;
    case 'lessThan':
      return currentValue < targetValue;
    case 'crossesAbove':
      return prevValue <= prevTargetValue && currentValue > targetValue;
    case 'crossesBelow':
      return prevValue >= prevTargetValue && currentValue < targetValue;
    default:
      return false;
  }
};

const evaluateConditionGroup = (
  group: ConditionGroup,
  index: number,
  prices: number[],
  indicators: IndicatorValues
): boolean => {
  const enabledConditions = group.conditions.filter((c) => c.enabled);
  if (enabledConditions.length === 0) return false;

  if (group.logic === 'AND') {
    return enabledConditions.every((c) => evaluateCondition(c, index, prices, indicators));
  } else {
    return enabledConditions.some((c) => evaluateCondition(c, index, prices, indicators));
  }
};

// ============ BACKTEST ENGINE ============

export interface BacktestInput {
  priceData: PricePoint[];
  ohlcData?: OHLCPoint[];
  strategy: Strategy;
  config: BacktestConfig;
}

export const runBacktest = (input: BacktestInput): BacktestResults => {
  const { priceData, ohlcData, strategy, config } = input;

  if (priceData.length < 50) {
    return createEmptyResults();
  }

  const prices = priceData.map((p) => p.price);
  const timestamps = priceData.map((p) => p.timestamp);

  // Prepare OHLC data if available
  const ohlc = ohlcData
    ? {
        high: ohlcData.map((o) => o.high),
        low: ohlcData.map((o) => o.low),
        close: ohlcData.map((o) => o.close),
      }
    : null;

  // Calculate all enabled indicators
  const indicators = calculateIndicators(prices, ohlc, strategy.indicators);

  // Run simulation
  const trades: Trade[] = [];
  let capital = config.initialCapital;
  let position: { entryPrice: number; entryIndex: number; entryTimestamp: number } | null = null;
  const equityCurve: { timestamp: number; equity: number }[] = [];
  let maxEquity = capital;
  let maxDrawdown = 0;

  // Start from index where all indicators have valid values (skip warmup period)
  const startIndex = Math.max(50, Math.floor(prices.length * 0.1));

  for (let i = startIndex; i < prices.length; i++) {
    const currentPrice = prices[i];
    const currentTimestamp = timestamps[i];

    if (!position) {
      // Check buy conditions
      const shouldBuy = evaluateConditionGroup(strategy.buyConditions, i, prices, indicators);

      if (shouldBuy) {
        position = {
          entryPrice: currentPrice,
          entryIndex: i,
          entryTimestamp: currentTimestamp,
        };
      }
    } else {
      // Check exit conditions
      const shouldSell = evaluateConditionGroup(strategy.sellConditions, i, prices, indicators);
      const pnlPercent = ((currentPrice - position.entryPrice) / position.entryPrice) * 100;

      let exitReason: Trade['exitReason'] = 'signal';
      let shouldExit = shouldSell;

      // Check stop loss
      if (strategy.riskManagement.stopLossPercent !== null) {
        if (pnlPercent <= -strategy.riskManagement.stopLossPercent) {
          shouldExit = true;
          exitReason = 'stopLoss';
        }
      }

      // Check take profit
      if (strategy.riskManagement.takeProfitPercent !== null) {
        if (pnlPercent >= strategy.riskManagement.takeProfitPercent) {
          shouldExit = true;
          exitReason = 'takeProfit';
        }
      }

      if (shouldExit) {
        // Calculate trade result
        const feePercent = config.tradingFeePercent / 100;
        const grossPnlPercent = pnlPercent;
        const netPnlPercent = grossPnlPercent - feePercent * 2; // Entry + exit fee
        const tradeAmount = capital * (strategy.riskManagement.positionSizePercent / 100);
        const profitLossAmount = tradeAmount * (netPnlPercent / 100);

        trades.push({
          id: uuid(),
          entryDate: position.entryTimestamp,
          exitDate: currentTimestamp,
          entryPrice: position.entryPrice,
          exitPrice: currentPrice,
          type: 'buy',
          result: netPnlPercent >= 0 ? 'win' : 'loss',
          profitLossPercent: netPnlPercent,
          profitLossAmount,
          exitReason,
        });

        capital += profitLossAmount;
        position = null;
      }
    }

    // Track equity curve
    const currentEquity = position
      ? capital + capital * (strategy.riskManagement.positionSizePercent / 100) * 
        ((currentPrice - position.entryPrice) / position.entryPrice)
      : capital;

    equityCurve.push({ timestamp: currentTimestamp, equity: currentEquity });

    // Track max drawdown
    maxEquity = Math.max(maxEquity, currentEquity);
    const drawdown = ((maxEquity - currentEquity) / maxEquity) * 100;
    maxDrawdown = Math.max(maxDrawdown, drawdown);
  }

  // Calculate statistics
  const winningTrades = trades.filter((t) => t.result === 'win');
  const losingTrades = trades.filter((t) => t.result === 'loss');

  const totalReturnAmount = capital - config.initialCapital;
  const totalReturnPercent = (totalReturnAmount / config.initialCapital) * 100;
  const winRate = trades.length > 0 ? (winningTrades.length / trades.length) * 100 : 0;

  const avgWin = winningTrades.length > 0
    ? winningTrades.reduce((sum, t) => sum + t.profitLossPercent, 0) / winningTrades.length
    : 0;
  const avgLoss = losingTrades.length > 0
    ? Math.abs(losingTrades.reduce((sum, t) => sum + t.profitLossPercent, 0) / losingTrades.length)
    : 0;

  const grossProfit = winningTrades.reduce((sum, t) => sum + t.profitLossAmount, 0);
  const grossLoss = Math.abs(losingTrades.reduce((sum, t) => sum + t.profitLossAmount, 0));
  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? Infinity : 0;

  // Simplified Sharpe ratio calculation
  const returns = trades.map((t) => t.profitLossPercent);
  const avgReturn = returns.length > 0 ? returns.reduce((a, b) => a + b, 0) / returns.length : 0;
  const stdDev = returns.length > 1
    ? Math.sqrt(returns.reduce((sum, r) => sum + Math.pow(r - avgReturn, 2), 0) / (returns.length - 1))
    : 0;
  const sharpeRatio = stdDev > 0 ? avgReturn / stdDev : 0;

  return {
    totalReturnPercent,
    totalReturnAmount,
    winRate,
    totalTrades: trades.length,
    winningTrades: winningTrades.length,
    losingTrades: losingTrades.length,
    averageWinPercent: avgWin,
    averageLossPercent: avgLoss,
    maxDrawdownPercent: maxDrawdown,
    profitFactor,
    sharpeRatio,
    trades,
    equityCurve,
  };
};

const createEmptyResults = (): BacktestResults => ({
  totalReturnPercent: 0,
  totalReturnAmount: 0,
  winRate: 0,
  totalTrades: 0,
  winningTrades: 0,
  losingTrades: 0,
  averageWinPercent: 0,
  averageLossPercent: 0,
  maxDrawdownPercent: 0,
  profitFactor: 0,
  sharpeRatio: 0,
  trades: [],
  equityCurve: [],
});

// ============ EXPORT INDICATORS FOR CHART OVERLAY ============

export interface ChartIndicators {
  timestamps: number[];
  prices: number[];
  indicators: IndicatorValues;
  buySignals: number[]; // indices where buy signal occurred
  sellSignals: number[]; // indices where sell signal occurred
}

export const calculateChartIndicators = (
  priceData: PricePoint[],
  ohlcData: OHLCPoint[] | undefined,
  strategy: Strategy
): ChartIndicators => {
  const prices = priceData.map((p) => p.price);
  const timestamps = priceData.map((p) => p.timestamp);

  const ohlc = ohlcData
    ? {
        high: ohlcData.map((o) => o.high),
        low: ohlcData.map((o) => o.low),
        close: ohlcData.map((o) => o.close),
      }
    : null;

  const indicators = calculateIndicators(prices, ohlc, strategy.indicators);

  // Find buy/sell signals
  const buySignals: number[] = [];
  const sellSignals: number[] = [];
  let inPosition = false;

  for (let i = 50; i < prices.length; i++) {
    if (!inPosition) {
      if (evaluateConditionGroup(strategy.buyConditions, i, prices, indicators)) {
        buySignals.push(i);
        inPosition = true;
      }
    } else {
      if (evaluateConditionGroup(strategy.sellConditions, i, prices, indicators)) {
        sellSignals.push(i);
        inPosition = false;
      }
    }
  }

  return {
    timestamps,
    prices,
    indicators,
    buySignals,
    sellSignals,
  };
};
