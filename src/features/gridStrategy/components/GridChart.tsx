import React, { useRef, useEffect, useMemo, useState, useCallback } from 'react';
import { cn } from '@/shared/utils/cn';
import { OHLCPoint } from '@/features/crypto/types/crypto';
import { GridBacktestResult, GridConfig, GridLevel, CustomGridBacktestResult, CustomGridConfig } from '@/features/gridStrategy/types/gridTypes';
import { BiZoomIn, BiZoomOut, BiReset } from 'react-icons/bi';

interface GridChartProps {
  ohlcData: OHLCPoint[];
  gridConfig?: GridConfig;
  customGridConfig?: CustomGridConfig;
  backtestResult: GridBacktestResult | CustomGridBacktestResult;
  className?: string;
}

const MIN_CANDLE_WIDTH = 2;
const MAX_CANDLE_WIDTH = 20;
const DEFAULT_CANDLE_WIDTH = 6;

// Type guard to check if result is CustomGridBacktestResult
const isCustomGridResult = (result: GridBacktestResult | CustomGridBacktestResult): result is CustomGridBacktestResult => {
  return 'computedUpperPrice' in result;
};

export const GridChart: React.FC<GridChartProps> = ({
  ohlcData,
  gridConfig,
  customGridConfig,
  backtestResult,
  className,
}) => {
  // Get upper/lower prices from either grid type
  const { upperPrice, lowerPrice } = useMemo(() => {
    if (isCustomGridResult(backtestResult)) {
      return {
        upperPrice: backtestResult.computedUpperPrice,
        lowerPrice: backtestResult.computedLowerPrice,
      };
    }
    return {
      upperPrice: gridConfig?.upperPrice ?? 0,
      lowerPrice: gridConfig?.lowerPrice ?? 0,
    };
  }, [backtestResult, gridConfig]);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 400 });
  const [candleWidth, setCandleWidth] = useState(DEFAULT_CANDLE_WIDTH);
  const [viewOffset, setViewOffset] = useState(0); // How many candles from the end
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

    // Calculate price range - focus on visible candles, only include grid bounds if they're close
    const prices = visibleData.flatMap(d => [d.high, d.low]);
    const candleMin = Math.min(...prices);
    const candleMax = Math.max(...prices);
    const candleRange = candleMax - candleMin;
    
    // Only include grid bounds if they're within 50% of the candle range from the candles
    const includeUpper = upperPrice <= candleMax + candleRange * 0.5;
    const includeLower = lowerPrice >= candleMin - candleRange * 0.5;
    
    const relevantPrices = [
      ...prices,
      ...(includeUpper ? [upperPrice] : []),
      ...(includeLower ? [lowerPrice] : []),
    ];
    
    const minPrice = Math.min(...relevantPrices) * 0.998;
    const maxPrice = Math.max(...relevantPrices) * 1.002;
    const priceRange = maxPrice - minPrice;

    const getX = (index: number) => padding.left + (index / (visibleData.length - 1)) * chartWidth;
    const getY = (price: number) => padding.top + ((maxPrice - price) / priceRange) * chartHeight;

    // Draw grid lines (horizontal grid levels)
    ctx.setLineDash([2, 4]);
    ctx.lineWidth = 1;
    
    backtestResult.gridLevels.forEach((level, i) => {
      const y = getY(level.price);
      if (y < padding.top || y > height - padding.bottom) return;
      
      // Alternate colors for visual distinction
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(59, 130, 246, 0.3)' : 'rgba(59, 130, 246, 0.15)';
      ctx.beginPath();
      ctx.moveTo(padding.left, y);
      ctx.lineTo(width - padding.right, y);
      ctx.stroke();
    });

    // Draw upper/lower bounds more prominently
    ctx.setLineDash([]);
    ctx.lineWidth = 2;
    
    // Upper bound
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.6)';
    const upperY = getY(upperPrice);
    ctx.beginPath();
    ctx.moveTo(padding.left, upperY);
    ctx.lineTo(width - padding.right, upperY);
    ctx.stroke();
    
    // Lower bound
    ctx.strokeStyle = 'rgba(34, 197, 94, 0.6)';
    const lowerY = getY(lowerPrice);
    ctx.beginPath();
    ctx.moveTo(padding.left, lowerY);
    ctx.lineTo(width - padding.right, lowerY);
    ctx.stroke();

    ctx.setLineDash([]);

    // Draw candlesticks
    const candleGap = 1;
    const actualCandleWidth = Math.max(1, candleWidth - candleGap);

    visibleData.forEach((candle, i) => {
      const x = padding.left + (i / visibleData.length) * chartWidth + candleWidth / 2;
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

    // Draw buy/sell markers from trades (same style as PriceChart)
    backtestResult.trades.forEach((trade) => {
      // Buy marker - cyan triangle with white outline
      if (trade.buyIndex >= visibleStartIndex && trade.buyIndex < visibleStartIndex + visibleCandles) {
        const localIndex = trade.buyIndex - visibleStartIndex;
        const x = padding.left + (localIndex / visibleData.length) * chartWidth + candleWidth / 2;
        const y = getY(trade.buyPrice);
        
        const entryColor = '#00d4ff'; // Cyan for buy
        
        // White outline (larger triangle)
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(x, y + 6);
        ctx.lineTo(x - 8, y + 18);
        ctx.lineTo(x + 8, y + 18);
        ctx.closePath();
        ctx.fill();
        
        // Colored triangle on top
        ctx.fillStyle = entryColor;
        ctx.beginPath();
        ctx.moveTo(x, y + 8);
        ctx.lineTo(x - 6, y + 16);
        ctx.lineTo(x + 6, y + 16);
        ctx.closePath();
        ctx.fill();
        
        // BUY label with background
        const labelY = y + 28;
        const labelText = 'BUY';
        ctx.font = 'bold 9px system-ui';
        const textWidth = ctx.measureText(labelText).width;
        
        // Background pill
        ctx.fillStyle = entryColor;
        ctx.beginPath();
        ctx.roundRect(x - textWidth / 2 - 4, labelY - 8, textWidth + 8, 12, 3);
        ctx.fill();
        
        // Text
        ctx.fillStyle = '#000000';
        ctx.textAlign = 'center';
        ctx.fillText(labelText, x, labelY);
      }
      
      // Sell marker - orange/profit color with exit circle
      if (trade.sellIndex !== undefined && trade.sellIndex >= visibleStartIndex && trade.sellIndex < visibleStartIndex + visibleCandles) {
        const localIndex = trade.sellIndex - visibleStartIndex;
        const x = padding.left + (localIndex / visibleData.length) * chartWidth + candleWidth / 2;
        const y = getY(trade.sellPrice!);
        const isProfitable = (trade.pnlAbsolute ?? 0) >= 0;
        
        // Use contrasting colors: cyan for profit, magenta for loss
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
        
        // Exit cross inside
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x - 3, y - 3);
        ctx.lineTo(x + 3, y + 3);
        ctx.moveTo(x + 3, y - 3);
        ctx.lineTo(x - 3, y + 3);
        ctx.stroke();
        
        // Draw connecting line from buy to sell (dotted)
        if (trade.buyIndex >= visibleStartIndex && trade.buyIndex < visibleStartIndex + visibleCandles) {
          const buyLocalIndex = trade.buyIndex - visibleStartIndex;
          const buyX = padding.left + (buyLocalIndex / visibleData.length) * chartWidth + candleWidth / 2;
          const buyY = getY(trade.buyPrice);
          
          ctx.strokeStyle = isProfitable ? 'rgba(0, 212, 255, 0.6)' : 'rgba(255, 107, 157, 0.6)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 2]);
          ctx.beginPath();
          ctx.moveTo(buyX, buyY);
          ctx.lineTo(x, y);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        
        // PnL label with background
        if (trade.pnlPercent !== undefined) {
          const pnlText = `${isProfitable ? '+' : ''}${trade.pnlPercent.toFixed(1)}%`;
          ctx.font = 'bold 9px system-ui';
          const pnlWidth = ctx.measureText(pnlText).width;
          
          // Background pill
          ctx.fillStyle = exitColor;
          ctx.beginPath();
          ctx.roundRect(x - pnlWidth / 2 - 4, y - 22, pnlWidth + 8, 12, 3);
          ctx.fill();
          
          // Text
          ctx.fillStyle = '#000000';
          ctx.textAlign = 'center';
          ctx.fillText(pnlText, x, y - 14);
        }
      }
    });

    // Draw price axis (right side)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.font = '10px system-ui';
    ctx.textAlign = 'left';
    
    const priceSteps = 6;
    for (let i = 0; i <= priceSteps; i++) {
      const price = maxPrice - (priceRange * i / priceSteps);
      const y = getY(price);
      ctx.fillText(formatPrice(price), width - padding.right + 5, y + 3);
    }

    // Draw grid bounds labels
    ctx.font = '11px system-ui';
    ctx.fillStyle = 'rgba(239, 68, 68, 0.8)';
    ctx.fillText(`↑ ${formatPrice(upperPrice)}`, width - padding.right + 5, upperY - 5);
    ctx.fillStyle = 'rgba(34, 197, 94, 0.8)';
    ctx.fillText(`↓ ${formatPrice(lowerPrice)}`, width - padding.right + 5, lowerY + 15);

    // Draw time axis
    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.font = '10px system-ui';
    ctx.textAlign = 'center';
    
    const timeSteps = Math.min(8, visibleData.length);
    for (let i = 0; i < timeSteps; i++) {
      const dataIndex = Math.floor((i / (timeSteps - 1)) * (visibleData.length - 1));
      const candle = visibleData[dataIndex];
      if (!candle) continue;
      
      const x = padding.left + (dataIndex / visibleData.length) * chartWidth + candleWidth / 2;
      const date = new Date(candle.timestamp);
      const label = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      ctx.fillText(label, x, height - 10);
    }

  }, [dimensions, visibleData, upperPrice, lowerPrice, backtestResult, candleWidth, visibleStartIndex]);

  // Mouse handlers for panning
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX, offset: viewOffset });
  }, [viewOffset]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStart.x;
    const candlesMoved = Math.round(dx / candleWidth);
    setViewOffset(Math.max(0, dragStart.offset + candlesMoved));
  }, [isDragging, dragStart, candleWidth]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      // Zoom
      const delta = e.deltaY > 0 ? -1 : 1;
      setCandleWidth(w => Math.max(MIN_CANDLE_WIDTH, Math.min(MAX_CANDLE_WIDTH, w + delta)));
    } else {
      // Pan
      const delta = e.deltaY > 0 ? -3 : 3;
      setViewOffset(o => Math.max(0, o + delta));
    }
  }, []);

  const handleZoomIn = () => setCandleWidth(w => Math.min(MAX_CANDLE_WIDTH, w + 2));
  const handleZoomOut = () => setCandleWidth(w => Math.max(MIN_CANDLE_WIDTH, w - 2));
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
        <canvas
          ref={canvasRef}
          style={{ width: dimensions.width, height: dimensions.height }}
        />
      </div>

      {/* Legend */}
      <div className="absolute bottom-8 left-4 flex gap-4 text-xs">
        <div className="flex items-center gap-1">
          <div className="w-0 h-0 border-l-4 border-r-4 border-b-8 border-l-transparent border-r-transparent border-b-green-500" />
          <span className="text-white/60">Buy</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-0 h-0 border-l-4 border-r-4 border-t-8 border-l-transparent border-r-transparent border-t-red-500" />
          <span className="text-white/60">Sell</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-4 h-0.5 bg-blue-500/50" />
          <span className="text-white/60">Grid Levels</span>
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

export default GridChart;
