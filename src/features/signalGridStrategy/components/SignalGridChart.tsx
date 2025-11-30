import React, { useRef, useEffect, useMemo, useState, useCallback } from 'react';
import { cn } from '@/shared/utils/cn';
import { OHLCPoint } from '@/features/crypto/types/crypto';
import { SignalGridBacktestResult, SignalGridTrade } from '@/features/signalGridStrategy/types/signalGridTypes';
import { BiZoomIn, BiZoomOut, BiReset } from 'react-icons/bi';

interface SignalGridChartProps {
  ohlcData: OHLCPoint[];
  backtestResult: SignalGridBacktestResult;
  className?: string;
}

const MIN_CANDLE_WIDTH = 2;
const MAX_CANDLE_WIDTH = 20;
const DEFAULT_CANDLE_WIDTH = 6;

export const SignalGridChart: React.FC<SignalGridChartProps> = ({
  ohlcData,
  backtestResult,
  className,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 400 });
  const [candleWidth, setCandleWidth] = useState(DEFAULT_CANDLE_WIDTH);
  const [viewOffset, setViewOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, offset: 0 });

  // Calculate visible range
  const visibleCandles = useMemo(() => {
    const count = Math.floor(dimensions.width / (candleWidth + 1));
    return Math.min(count, ohlcData.length);
  }, [dimensions.width, candleWidth, ohlcData.length]);

  const visibleStartIndex = useMemo(() => {
    const maxOffset = Math.max(0, ohlcData.length - visibleCandles);
    const clampedOffset = Math.max(0, Math.min(viewOffset, maxOffset));
    return ohlcData.length - visibleCandles - clampedOffset;
  }, [ohlcData.length, visibleCandles, viewOffset]);

  const visibleData = useMemo(() => {
    return ohlcData.slice(visibleStartIndex, visibleStartIndex + visibleCandles);
  }, [ohlcData, visibleStartIndex, visibleCandles]);

  const visibleSupertrendData = useMemo(() => {
    return backtestResult.supertrendData.slice(visibleStartIndex, visibleStartIndex + visibleCandles);
  }, [backtestResult.supertrendData, visibleStartIndex, visibleCandles]);

  // Resize observer
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        setDimensions({
          width: entry.contentRect.width,
          height: entry.contentRect.height,
        });
      }
    });

    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  // Draw chart
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || visibleData.length === 0) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = dimensions.width * dpr;
    canvas.height = dimensions.height * dpr;
    ctx.scale(dpr, dpr);

    const { width, height } = dimensions;
    const padding = { top: 20, right: 80, bottom: 30, left: 10 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;

    // Clear
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, width, height);

    // Calculate price range
    const prices = visibleData.flatMap((d) => [d.high, d.low]);
    const supertrendPrices = visibleSupertrendData
      .filter((st) => st.value !== null)
      .map((st) => st.value!);
    const allPrices = [...prices, ...supertrendPrices];

    const minPrice = Math.min(...allPrices) * 0.998;
    const maxPrice = Math.max(...allPrices) * 1.002;
    const priceRange = maxPrice - minPrice;

    const getX = (index: number) => padding.left + (index / visibleData.length) * chartWidth + candleWidth / 2;
    const getY = (price: number) => padding.top + ((maxPrice - price) / priceRange) * chartHeight;

    // Draw 1% horizontal grid lines
    ctx.setLineDash([2, 4]);
    ctx.lineWidth = 1;
    
    // Calculate 1% step based on price range
    const basePrice = Math.floor(minPrice);
    const onePercent = basePrice * 0.01;
    
    // Find the first grid line price (rounded to nearest 1% of base)
    const firstGridPrice = Math.ceil(minPrice / onePercent) * onePercent;
    
    // Draw grid lines at 1% intervals
    let gridPrice = firstGridPrice;
    let gridIndex = 0;
    while (gridPrice <= maxPrice) {
      const y = getY(gridPrice);
      if (y >= padding.top && y <= height - padding.bottom) {
        // Alternate colors for visual distinction
        ctx.strokeStyle = gridIndex % 2 === 0 ? 'rgba(59, 130, 246, 0.2)' : 'rgba(59, 130, 246, 0.1)';
        ctx.beginPath();
        ctx.moveTo(padding.left, y);
        ctx.lineTo(width - padding.right, y);
        ctx.stroke();
      }
      gridPrice += onePercent;
      gridIndex++;
    }
    ctx.setLineDash([]);

    // Draw SuperTrend line
    ctx.lineWidth = 2;
    let lastPoint: { x: number; y: number; direction: 'up' | 'down' } | null = null;

    visibleSupertrendData.forEach((st, i) => {
      if (st.value === null) {
        lastPoint = null;
        return;
      }

      const x = getX(i);
      const y = getY(st.value);
      const color = st.direction === 'up' ? '#22c55e' : '#ef4444';

      if (lastPoint) {
        ctx.strokeStyle = color;
        ctx.beginPath();
        ctx.moveTo(lastPoint.x, lastPoint.y);
        ctx.lineTo(x, y);
        ctx.stroke();
      }

      lastPoint = { x, y, direction: st.direction };
    });

    // Draw candlesticks
    const candleGap = 1;
    const actualCandleWidth = Math.max(1, candleWidth - candleGap);

    visibleData.forEach((candle, i) => {
      const x = getX(i);
      const isGreen = candle.close >= candle.open;

      const openY = getY(candle.open);
      const closeY = getY(candle.close);
      const highY = getY(candle.high);
      const lowY = getY(candle.low);

      // Wick
      ctx.strokeStyle = isGreen ? '#22c55e' : '#ef4444';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, highY);
      ctx.lineTo(x, lowY);
      ctx.stroke();

      // Body
      ctx.fillStyle = isGreen ? '#22c55e' : '#ef4444';
      const bodyTop = Math.min(openY, closeY);
      const bodyHeight = Math.max(1, Math.abs(closeY - openY));
      ctx.fillRect(x - actualCandleWidth / 2, bodyTop, actualCandleWidth, bodyHeight);
    });

    // Draw trade markers
    backtestResult.trades.forEach((trade) => {
      // Entry marker - cyan triangle
      if (trade.entryIndex >= visibleStartIndex && trade.entryIndex < visibleStartIndex + visibleCandles) {
        const localIndex = trade.entryIndex - visibleStartIndex;
        const x = getX(localIndex);
        const y = getY(trade.entryPrice);

        const entryColor = '#00d4ff';

        // White outline
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(x, y + 6);
        ctx.lineTo(x - 8, y + 18);
        ctx.lineTo(x + 8, y + 18);
        ctx.closePath();
        ctx.fill();

        // Colored triangle
        ctx.fillStyle = entryColor;
        ctx.beginPath();
        ctx.moveTo(x, y + 8);
        ctx.lineTo(x - 6, y + 16);
        ctx.lineTo(x + 6, y + 16);
        ctx.closePath();
        ctx.fill();

        // BUY label
        const labelY = y + 28;
        const labelText = 'BUY';
        ctx.font = 'bold 9px system-ui';
        const textWidth = ctx.measureText(labelText).width;

        ctx.fillStyle = entryColor;
        ctx.beginPath();
        ctx.roundRect(x - textWidth / 2 - 4, labelY - 8, textWidth + 8, 12, 3);
        ctx.fill();

        ctx.fillStyle = '#000000';
        ctx.textAlign = 'center';
        ctx.fillText(labelText, x, labelY);

        // Draw TP/SL lines for open trades
        if (trade.status === 'open') {
          // Take profit line (dashed green)
          ctx.strokeStyle = 'rgba(34, 197, 94, 0.5)';
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1;
          const tpY = getY(trade.takeProfitPrice);
          ctx.beginPath();
          ctx.moveTo(x, tpY);
          ctx.lineTo(width - padding.right, tpY);
          ctx.stroke();

          // Stop loss line (dashed red)
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.5)';
          const slY = getY(trade.stopLossPrice);
          ctx.beginPath();
          ctx.moveTo(x, slY);
          ctx.lineTo(width - padding.right, slY);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      // Exit marker
      if (trade.exitIndex !== undefined && trade.exitIndex >= visibleStartIndex && trade.exitIndex < visibleStartIndex + visibleCandles) {
        const localIndex = trade.exitIndex - visibleStartIndex;
        const x = getX(localIndex);
        const y = getY(trade.exitPrice!);
        const isProfitable = (trade.pnlAbsolute ?? 0) >= 0;

        const exitColor = isProfitable ? '#00d4ff' : '#ff6b9d';

        // White outline circle
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(x, y, 7, 0, Math.PI * 2);
        ctx.fill();

        // Exit circle
        ctx.fillStyle = exitColor;
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();

        // Exit cross
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x - 3, y - 3);
        ctx.lineTo(x + 3, y + 3);
        ctx.moveTo(x + 3, y - 3);
        ctx.lineTo(x - 3, y + 3);
        ctx.stroke();

        // Connecting line from entry to exit
        if (trade.entryIndex >= visibleStartIndex && trade.entryIndex < visibleStartIndex + visibleCandles) {
          const entryLocalIndex = trade.entryIndex - visibleStartIndex;
          const entryX = getX(entryLocalIndex);
          const entryY = getY(trade.entryPrice);

          ctx.strokeStyle = isProfitable ? 'rgba(0, 212, 255, 0.6)' : 'rgba(255, 107, 157, 0.6)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 2]);
          ctx.beginPath();
          ctx.moveTo(entryX, entryY);
          ctx.lineTo(x, y);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // PnL label
        if (trade.pnlPercent !== undefined) {
          const pnlText = `${isProfitable ? '+' : ''}${trade.pnlPercent.toFixed(1)}%`;
          ctx.font = 'bold 9px system-ui';
          const pnlWidth = ctx.measureText(pnlText).width;

          ctx.fillStyle = exitColor;
          ctx.beginPath();
          ctx.roundRect(x - pnlWidth / 2 - 4, y - 22, pnlWidth + 8, 12, 3);
          ctx.fill();

          ctx.fillStyle = '#000000';
          ctx.textAlign = 'center';
          ctx.fillText(pnlText, x, y - 14);
        }

        // Exit reason badge
        if (trade.exitReason) {
          const reasonText = trade.exitReason === 'take_profit' ? 'TP' : trade.exitReason === 'stop_loss' ? 'SL' : 'END';
          ctx.font = 'bold 8px system-ui';
          const reasonWidth = ctx.measureText(reasonText).width;

          ctx.fillStyle = trade.exitReason === 'take_profit' ? '#22c55e' : trade.exitReason === 'stop_loss' ? '#ef4444' : '#6b7280';
          ctx.beginPath();
          ctx.roundRect(x - reasonWidth / 2 - 3, y + 8, reasonWidth + 6, 10, 2);
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          ctx.textAlign = 'center';
          ctx.fillText(reasonText, x, y + 15);
        }
      }
    });

    // Draw price axis labels (at 1% intervals that are visible)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.font = '10px system-ui';
    ctx.textAlign = 'left';

    // Draw labels at some 1% grid lines (not all to avoid clutter)
    const labelInterval = Math.max(1, Math.floor((maxPrice - minPrice) / onePercent / 6)); // Show ~6 labels
    gridPrice = firstGridPrice;
    gridIndex = 0;
    while (gridPrice <= maxPrice) {
      if (gridIndex % labelInterval === 0) {
        const y = getY(gridPrice);
        if (y >= padding.top && y <= height - padding.bottom) {
          ctx.fillText(formatPrice(gridPrice), width - padding.right + 5, y + 3);
        }
      }
      gridPrice += onePercent;
      gridIndex++;
    }

    // Draw time axis - use visible data timestamps
    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.font = '10px system-ui';
    ctx.textAlign = 'center';

    const timeSteps = Math.min(8, visibleData.length);
    for (let i = 0; i < timeSteps; i++) {
      const dataIndex = Math.floor((i / Math.max(1, timeSteps - 1)) * (visibleData.length - 1));
      const candle = visibleData[dataIndex];
      if (!candle) continue;

      const x = getX(dataIndex);
      const date = new Date(candle.timestamp);
      // Show time for intraday intervals, date for longer
      const timeDiff = visibleData.length > 1 
        ? visibleData[1].timestamp - visibleData[0].timestamp 
        : 0;
      const isIntraday = timeDiff < 24 * 60 * 60 * 1000; // Less than 1 day between candles
      
      let label: string;
      if (isIntraday) {
        label = date.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
      } else {
        label = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      }
      ctx.fillText(label, x, height - 10);
    }
  }, [dimensions, visibleData, visibleSupertrendData, backtestResult, candleWidth, visibleStartIndex]);

  // Mouse handlers for panning
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX, offset: viewOffset });
  }, [viewOffset]);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - dragStart.x;
      const candlesMoved = Math.round(dx / candleWidth);
      setViewOffset(Math.max(0, dragStart.offset + candlesMoved));
    },
    [isDragging, dragStart, candleWidth]
  );

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      const delta = e.deltaY > 0 ? -1 : 1;
      setCandleWidth((w) => Math.max(MIN_CANDLE_WIDTH, Math.min(MAX_CANDLE_WIDTH, w + delta)));
    } else {
      const delta = e.deltaY > 0 ? -3 : 3;
      setViewOffset((o) => Math.max(0, o + delta));
    }
  }, []);

  const handleZoomIn = () => setCandleWidth((w) => Math.min(MAX_CANDLE_WIDTH, w + 2));
  const handleZoomOut = () => setCandleWidth((w) => Math.max(MIN_CANDLE_WIDTH, w - 2));
  const handleReset = () => {
    setCandleWidth(DEFAULT_CANDLE_WIDTH);
    setViewOffset(0);
  };

  return (
    <div className={cn('relative flex flex-col', className)}>
      {/* Toolbar */}
      <div className="absolute top-2 right-2 z-10 flex gap-1">
        <button
          onClick={handleZoomIn}
          className="p-1.5 bg-slate-700/80 hover:bg-slate-600 text-white rounded transition-colors"
          title="Zoom In"
        >
          <BiZoomIn size={16} />
        </button>
        <button
          onClick={handleZoomOut}
          className="p-1.5 bg-slate-700/80 hover:bg-slate-600 text-white rounded transition-colors"
          title="Zoom Out"
        >
          <BiZoomOut size={16} />
        </button>
        <button
          onClick={handleReset}
          className="p-1.5 bg-slate-700/80 hover:bg-slate-600 text-white rounded transition-colors"
          title="Reset View"
        >
          <BiReset size={16} />
        </button>
      </div>

      {/* Chart */}
      <div
        ref={containerRef}
        className="flex-1 cursor-grab active:cursor-grabbing"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
      >
        <canvas ref={canvasRef} style={{ width: dimensions.width, height: dimensions.height }} />
      </div>

      {/* Legend */}
      <div className="absolute bottom-8 left-4 flex gap-4 text-xs">
        <div className="flex items-center gap-1">
          <div className="w-4 h-0.5 bg-blue-500/30" />
          <span className="text-white/60">1% Grid</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-0.5 bg-green-500" />
          <span className="text-white/60">SuperTrend ↑</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-0.5 bg-red-500" />
          <span className="text-white/60">SuperTrend ↓</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-0 h-0 border-l-4 border-r-4 border-b-8 border-l-transparent border-r-transparent border-b-cyan-400" />
          <span className="text-white/60">Entry</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded-full bg-cyan-400" />
          <span className="text-white/60">TP</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded-full bg-pink-400" />
          <span className="text-white/60">SL</span>
        </div>
      </div>
    </div>
  );
};

const formatPrice = (price: number): string => {
  if (price >= 1000) return `$${price.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
  if (price >= 1) return `$${price.toFixed(2)}`;
  return `$${price.toFixed(6)}`;
};

export default SignalGridChart;
