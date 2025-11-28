import React, { useMemo, useRef, useEffect, useState } from 'react';
import { cn } from '@/shared/utils/cn';
import { useCryptoStore, useCryptoStoreFn } from '@/features/crypto/store/cryptoStoreHooks';
import { useOHLCQuery } from '@/features/crypto/hooks/useCryptoQueries';
import { OHLCPoint, BinanceInterval } from '@/features/crypto/types/crypto';
import { BINANCE_INTERVAL_CONFIG } from '@/features/crypto/config/coingeckoConfig';
import { Loader } from '@/shared/components/Loader';
import { BiHistory } from 'react-icons/bi';

interface Props {
  className?: string;
}

// Build interval arrays from config
const CANDLE_INTERVALS: { label: string; value: BinanceInterval }[] = 
  (Object.entries(BINANCE_INTERVAL_CONFIG) as [BinanceInterval, { label: string; limit: number }][])
    .map(([value, config]) => ({ label: config.label, value }));

const formatPrice = (price: number): string => {
  if (price >= 1000) return `$${price.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
  if (price >= 1) return `$${price.toFixed(2)}`;
  return `$${price.toFixed(6)}`;
};

const formatDate = (timestamp: number, interval: BinanceInterval): string => {
  const date = new Date(timestamp);
  // Show time for intraday intervals
  if (['1m', '5m', '15m', '30m', '1h', '4h'].includes(interval)) {
    return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

const drawCandlestickChart = (
  ctx: CanvasRenderingContext2D,
  ohlcData: OHLCPoint[],
  width: number,
  height: number,
  minPrice: number,
  maxPrice: number,
  interval: BinanceInterval,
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
    ctx.fillText(formatDate(ohlcData[index].timestamp, interval), x, height - 12);
  });
};

export const PriceChart: React.FC<Props> = ({ className }) => {
  const { selectedCoin, candleInterval } = useCryptoStore();
  const { setCandleInterval } = useCryptoStoreFn();
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  
  // Use coin symbol for Binance API
  const coinSymbol = selectedCoin?.symbol ?? null;
  
  const { data: ohlcData = [], isLoading, loadMoreHistory } = useOHLCQuery(coinSymbol, candleInterval);
  
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Handle loading more historical data
  const handleLoadMore = async () => {
    setIsLoadingMore(true);
    try {
      await loadMoreHistory(500);
    } finally {
      setIsLoadingMore(false);
    }
  };

  const { minPrice, maxPrice, priceChange, priceChangePercent, currentPrice } = useMemo(() => {
    if (ohlcData.length === 0) {
      return { minPrice: 0, maxPrice: 0, priceChange: 0, priceChangePercent: 0, currentPrice: 0 };
    }

    const allPrices = ohlcData.flatMap((c) => [c.high, c.low]);
    const min = Math.min(...allPrices);
    const max = Math.max(...allPrices);
    const firstClose = ohlcData[0].close;
    const lastClose = ohlcData[ohlcData.length - 1].close;
    const change = lastClose - firstClose;
    const changePercent = (change / firstClose) * 100;
    return { minPrice: min, maxPrice: max, priceChange: change, priceChangePercent: changePercent, currentPrice: lastClose };
  }, [ohlcData]);

  const isPositive = priceChange >= 0;
  const hasData = ohlcData.length > 0;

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

    drawCandlestickChart(ctx, ohlcData, width, height, minPrice, maxPrice, candleInterval);
  }, [ohlcData, minPrice, maxPrice, candleInterval, hasData]);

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
      </div>

      {/* Candle count and Load More button */}
      <div className="flex-shrink-0 flex items-center justify-between mb-2">
        <span className="text-xs text-white/40">
          {ohlcData.length} candles
        </span>
        <button
          type="button"
          onClick={handleLoadMore}
          disabled={isLoadingMore || isLoading}
          className={cn(
            'flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-colors',
            'bg-slate-700/50 text-white/60 hover:text-white hover:bg-slate-600/50',
            'disabled:opacity-50 disabled:cursor-not-allowed',
          )}
        >
          <BiHistory size={14} className={isLoadingMore ? 'animate-spin' : ''} />
          {isLoadingMore ? 'Loading...' : 'Load More History'}
        </button>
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
