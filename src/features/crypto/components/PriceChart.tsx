import React, { useMemo, useRef, useEffect } from 'react';
import { cn } from '@/shared/utils/cn';
import { useCryptoStore, useCryptoStoreFn } from '@/features/crypto/store/cryptoStoreHooks';
import { usePriceHistoryQuery, useOHLCQuery } from '@/features/crypto/hooks/useCryptoQueries';
import { ChartType, OHLCPoint, PricePoint, ChartInterval, OHLCInterval, TimeRange } from '@/features/crypto/types/crypto';
import { CHART_INTERVAL_CONFIG, OHLC_INTERVAL_CONFIG } from '@/features/crypto/config/coingeckoConfig';
import { useStrategyStore } from '@/features/strategy/store/strategyStoreHooks';
import { calculateChartIndicators } from '@/features/strategy/services/backtestService';
import { Loader } from '@/shared/components/Loader';
import { BiLineChart, BiCandles } from 'react-icons/bi';

interface Props {
  className?: string;
}

// Build interval arrays from config
const TIME_RANGES: { label: string; value: ChartInterval }[] = 
  (Object.entries(CHART_INTERVAL_CONFIG) as [ChartInterval, { days: string; label: string }][])
    .map(([value, config]) => ({ label: config.label, value }));

const CANDLE_INTERVALS: { label: string; value: OHLCInterval }[] = 
  (Object.entries(OHLC_INTERVAL_CONFIG) as [OHLCInterval, { days: number; label: string }][])
    .map(([value, config]) => ({ label: config.label, value }));

const CHART_TYPES: { label: string; value: ChartType; icon: React.ReactNode }[] = [
  { label: 'Line', value: 'line', icon: <BiLineChart size={18} /> },
  { label: 'Candle', value: 'candlestick', icon: <BiCandles size={18} /> },
];

const formatPrice = (price: number): string => {
  if (price >= 1000) return `$${price.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
  if (price >= 1) return `$${price.toFixed(2)}`;
  return `$${price.toFixed(6)}`;
};

const formatDate = (timestamp: number, range: TimeRange): string => {
  const date = new Date(timestamp);
  if (range === '1h' || range === '24h') {
    return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

const drawLineChart = (
  ctx: CanvasRenderingContext2D,
  priceHistory: PricePoint[],
  width: number,
  height: number,
  minPrice: number,
  maxPrice: number,
  isPositive: boolean,
  timeRange: TimeRange,
  buySignals: number[] = [],
  sellSignals: number[] = [],
) => {
  const padding = { top: 30, right: 30, bottom: 40, left: 80 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;
  const priceRange = maxPrice - minPrice || 1;
  const xStep = chartWidth / (priceHistory.length - 1);

  const getX = (index: number) => padding.left + index * xStep;
  const getY = (price: number) =>
    padding.top + chartHeight - ((price - minPrice) / priceRange) * chartHeight;

  // Draw grid lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1;
  const gridLines = 6;
  Array.from({ length: gridLines }).forEach((_, i) => {
    const y = padding.top + (chartHeight / (gridLines - 1)) * i;
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(width - padding.right, y);
    ctx.stroke();

    const price = maxPrice - (priceRange / (gridLines - 1)) * i;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.font = '11px system-ui';
    ctx.textAlign = 'right';
    ctx.fillText(formatPrice(price), padding.left - 12, y + 4);
  });

  // Draw gradient fill
  const gradient = ctx.createLinearGradient(0, padding.top, 0, height - padding.bottom);
  gradient.addColorStop(0, isPositive ? 'rgba(34, 197, 94, 0.3)' : 'rgba(239, 68, 68, 0.3)');
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.beginPath();
  ctx.moveTo(getX(0), getY(priceHistory[0].price));
  priceHistory.forEach((point, i) => {
    ctx.lineTo(getX(i), getY(point.price));
  });
  ctx.lineTo(getX(priceHistory.length - 1), height - padding.bottom);
  ctx.lineTo(getX(0), height - padding.bottom);
  ctx.closePath();
  ctx.fillStyle = gradient;
  ctx.fill();

  // Draw line
  ctx.beginPath();
  ctx.moveTo(getX(0), getY(priceHistory[0].price));
  priceHistory.forEach((point, i) => {
    ctx.lineTo(getX(i), getY(point.price));
  });
  ctx.strokeStyle = isPositive ? '#22c55e' : '#ef4444';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Draw time labels
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.font = '11px system-ui';
  ctx.textAlign = 'center';
  const labelCount = 8;
  const labelStep = Math.floor(priceHistory.length / (labelCount - 1));
  Array.from({ length: labelCount }).forEach((_, i) => {
    const index = Math.min(i * labelStep, priceHistory.length - 1);
    const x = getX(index);
    ctx.fillText(formatDate(priceHistory[index].timestamp, timeRange), x, height - 12);
  });

  // Draw buy signals (green triangles pointing up)
  buySignals.forEach((index) => {
    if (index >= 0 && index < priceHistory.length) {
      const x = getX(index);
      const y = getY(priceHistory[index].price) + 15;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 6, y + 10);
      ctx.lineTo(x + 6, y + 10);
      ctx.closePath();
      ctx.fillStyle = '#22c55e';
      ctx.fill();
    }
  });

  // Draw sell signals (red triangles pointing down)
  sellSignals.forEach((index) => {
    if (index >= 0 && index < priceHistory.length) {
      const x = getX(index);
      const y = getY(priceHistory[index].price) - 15;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 6, y - 10);
      ctx.lineTo(x + 6, y - 10);
      ctx.closePath();
      ctx.fillStyle = '#ef4444';
      ctx.fill();
    }
  });
};

const drawCandlestickChart = (
  ctx: CanvasRenderingContext2D,
  ohlcData: OHLCPoint[],
  width: number,
  height: number,
  minPrice: number,
  maxPrice: number,
  timeRange: TimeRange,
) => {
  const padding = { top: 30, right: 30, bottom: 40, left: 80 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;
  const priceRange = maxPrice - minPrice || 1;

  const candleWidth = Math.max(3, Math.min(16, (chartWidth / ohlcData.length) * 0.7));
  const gap = (chartWidth - candleWidth * ohlcData.length) / (ohlcData.length - 1 || 1);

  const getX = (index: number) => padding.left + index * (candleWidth + gap) + candleWidth / 2;
  const getY = (price: number) =>
    padding.top + chartHeight - ((price - minPrice) / priceRange) * chartHeight;

  // Draw grid lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1;
  const gridLines = 6;
  Array.from({ length: gridLines }).forEach((_, i) => {
    const y = padding.top + (chartHeight / (gridLines - 1)) * i;
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(width - padding.right, y);
    ctx.stroke();

    const price = maxPrice - (priceRange / (gridLines - 1)) * i;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.font = '11px system-ui';
    ctx.textAlign = 'right';
    ctx.fillText(formatPrice(price), padding.left - 12, y + 4);
  });

  // Draw candlesticks
  ohlcData.forEach((candle, i) => {
    const x = getX(i);
    const isGreen = candle.close >= candle.open;
    const color = isGreen ? '#22c55e' : '#ef4444';

    // Draw wick
    ctx.beginPath();
    ctx.moveTo(x, getY(candle.high));
    ctx.lineTo(x, getY(candle.low));
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Draw body
    const bodyTop = getY(Math.max(candle.open, candle.close));
    const bodyBottom = getY(Math.min(candle.open, candle.close));
    const bodyHeight = Math.max(1, bodyBottom - bodyTop);

    ctx.fillStyle = color;
    ctx.fillRect(x - candleWidth / 2, bodyTop, candleWidth, bodyHeight);
  });

  // Draw time labels
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.font = '11px system-ui';
  ctx.textAlign = 'center';
  const labelCount = 8;
  const labelStep = Math.floor(ohlcData.length / (labelCount - 1));
  Array.from({ length: labelCount }).forEach((_, i) => {
    const index = Math.min(i * labelStep, ohlcData.length - 1);
    const x = getX(index);
    ctx.fillText(formatDate(ohlcData[index].timestamp, timeRange), x, height - 12);
  });
};

export const PriceChart: React.FC<Props> = ({ className }) => {
  const { selectedCoin, timeRange, chartType, candleInterval } = useCryptoStore();
  const { setTimeRange, setChartType, setCandleInterval } = useCryptoStoreFn();
  
  const coinId = selectedCoin?.id ?? null;
  
  // Only fetch price history when in line mode
  const { data: priceHistory = [], isLoading: isLoadingPrices } = usePriceHistoryQuery(
    chartType === 'line' ? coinId : null,
    timeRange
  );
  
  // Only fetch OHLC when in candlestick mode
  const { data: ohlcData = [], isLoading: isLoadingOHLC } = useOHLCQuery(
    chartType === 'candlestick' ? coinId : null,
    candleInterval
  );
  
  const isLoading = chartType === 'candlestick' ? isLoadingOHLC : isLoadingPrices;
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Get strategy for chart signals
  const { strategy, isPanelOpen } = useStrategyStore();

  // Calculate chart signals
  const chartSignals = useMemo(() => {
    if (!isPanelOpen || chartType !== 'line' || priceHistory.length < 50) {
      return { buySignals: [], sellSignals: [] };
    }
    const result = calculateChartIndicators(priceHistory, undefined, strategy);
    return { buySignals: result.buySignals, sellSignals: result.sellSignals };
  }, [priceHistory, strategy, isPanelOpen, chartType]);

  const { minPrice, maxPrice, priceChange, priceChangePercent, currentPrice } = useMemo(() => {
    if (chartType === 'candlestick' && ohlcData.length > 0) {
      const allPrices = ohlcData.flatMap((c) => [c.high, c.low]);
      const min = Math.min(...allPrices);
      const max = Math.max(...allPrices);
      const firstClose = ohlcData[0].close;
      const lastClose = ohlcData[ohlcData.length - 1].close;
      const change = lastClose - firstClose;
      const changePercent = (change / firstClose) * 100;
      return { minPrice: min, maxPrice: max, priceChange: change, priceChangePercent: changePercent, currentPrice: lastClose };
    }

    if (priceHistory.length === 0) {
      return { minPrice: 0, maxPrice: 0, priceChange: 0, priceChangePercent: 0, currentPrice: 0 };
    }

    const prices = priceHistory.map((p) => p.price);
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    const firstPrice = priceHistory[0].price;
    const lastPrice = priceHistory[priceHistory.length - 1].price;
    const change = lastPrice - firstPrice;
    const changePercent = (change / firstPrice) * 100;

    return { minPrice: min, maxPrice: max, priceChange: change, priceChangePercent: changePercent, currentPrice: lastPrice };
  }, [priceHistory, ohlcData, chartType]);

  const isPositive = priceChange >= 0;
  const hasData = chartType === 'candlestick' ? ohlcData.length > 0 : priceHistory.length > 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !hasData) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const width = rect.width;
    const height = rect.height;

    ctx.clearRect(0, 0, width, height);

    if (chartType === 'candlestick') {
      drawCandlestickChart(ctx, ohlcData, width, height, minPrice, maxPrice, timeRange);
    } else {
      drawLineChart(
        ctx,
        priceHistory,
        width,
        height,
        minPrice,
        maxPrice,
        isPositive,
        timeRange,
        chartSignals.buySignals,
        chartSignals.sellSignals
      );
    }
  }, [priceHistory, ohlcData, minPrice, maxPrice, isPositive, timeRange, chartType, hasData, chartSignals]);

  if (!selectedCoin) {
    return (
      <div className={cn('flex items-center justify-center bg-slate-800/50 rounded-xl border border-white/10', className)}>
        <p className="text-white/40 text-sm">Select a cryptocurrency to view its price chart</p>
      </div>
    );
  }

  return (
    <div className={cn('bg-slate-800/50 rounded-xl border border-white/10 p-5 flex flex-col overflow-hidden', className)}>
      <div className="flex-shrink-0 flex items-start justify-between mb-4">
        <div>
          <div className="flex items-center gap-3 mb-2">
            {selectedCoin.image && (
              <img src={selectedCoin.image} alt={selectedCoin.name} className="w-8 h-8 rounded-full" />
            )}
            <h2 className="text-lg font-semibold text-white">{selectedCoin.name}</h2>
            <span className="text-white/40 uppercase text-sm">{selectedCoin.symbol}</span>
          </div>
          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-bold text-white">{formatPrice(currentPrice)}</span>
            <span className={cn('text-sm font-medium', isPositive ? 'text-green-400' : 'text-red-400')}>
              {isPositive ? '+' : ''}{priceChangePercent.toFixed(2)}%
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex gap-1 bg-slate-700/50 rounded-lg p-1">
            {CHART_TYPES.map((type) => (
              <button
                key={type.value}
                type="button"
                onClick={() => setChartType(type.value)}
                className={cn(
                  'px-3 py-1.5 text-sm font-medium rounded-md transition-colors',
                  chartType === type.value
                    ? 'bg-slate-600 text-white'
                    : 'text-white/50 hover:text-white/80',
                )}
                title={type.label}
              >
                {type.icon}
              </button>
            ))}
          </div>
          {chartType === 'candlestick' ? (
            <div className="flex gap-1 bg-slate-700/50 rounded-lg p-1">
              {CANDLE_INTERVALS.map((interval) => (
                <button
                  key={interval.value}
                  type="button"
                  onClick={() => setCandleInterval(interval.value)}
                  className={cn(
                    'px-3 py-1.5 text-sm font-medium rounded-md transition-colors',
                    candleInterval === interval.value
                      ? 'bg-blue-500 text-white'
                      : 'text-white/50 hover:text-white/80',
                  )}
                >
                  {interval.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex gap-1 bg-slate-700/50 rounded-lg p-1">
              {TIME_RANGES.map((range) => (
                <button
                  key={range.value}
                  type="button"
                  onClick={() => setTimeRange(range.value)}
                  className={cn(
                    'px-3 py-1.5 text-sm font-medium rounded-md transition-colors',
                    timeRange === range.value
                      ? 'bg-blue-500 text-white'
                      : 'text-white/50 hover:text-white/80',
                  )}
                >
                  {range.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="relative flex-1 min-h-0">
        {isLoading ? (
          <div className="absolute inset-0 flex items-center justify-center">
            <Loader />
          </div>
        ) : (
          <canvas
            ref={canvasRef}
            className="w-full h-full"
            style={{ width: '100%', height: '100%' }}
          />
        )}
      </div>
    </div>
  );
};
