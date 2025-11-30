import React, { useMemo, useRef, useEffect, useState, useCallback } from 'react';
import { cn } from '@/shared/utils/cn';
import { useCryptoStore, useCryptoStoreFn } from '@/features/crypto/store/cryptoStoreHooks';
import { useOHLCQuery } from '@/features/crypto/hooks/useCryptoQueries';
import { useIndicatorStore } from '@/features/crypto/store/indicatorStoreHooks';
import { useTradingStrategyStore, useTradingStrategyStoreFn } from '@/features/strategy/store/tradingStrategyStoreHooks';
import { OHLCPoint, BinanceInterval } from '@/features/crypto/types/crypto';
import { BINANCE_INTERVAL_CONFIG } from '@/features/crypto/config/coingeckoConfig';
import { calculateIndicator, IndicatorResult, INDICATOR_DEFAULTS } from '@/features/crypto/services/indicators';
import { Trade, TradeSignal } from '@/features/strategy/types/strategyTypes';
import { IndicatorSelector } from './IndicatorSelector';
import { Loader } from '@/shared/components/Loader';
import { BiHistory, BiZoomIn, BiZoomOut, BiReset } from 'react-icons/bi';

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
  if (['1m', '5m', '15m', '30m', '1h', '4h'].includes(interval)) {
    return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

const formatFullDate = (timestamp: number): string => {
  const date = new Date(timestamp);
  return date.toLocaleString('en-US', { 
    month: 'short', 
    day: 'numeric',
    hour: '2-digit', 
    minute: '2-digit' 
  });
};

interface ChartViewState {
  visibleStartIndex: number;
  visibleEndIndex: number;
  candleWidth: number;
}

const MIN_CANDLE_WIDTH = 3;
const MAX_CANDLE_WIDTH = 30;
const DEFAULT_CANDLE_WIDTH = 10;
const MIN_VISIBLE_CANDLES = 20;

const drawCandlestickChart = (
  ctx: CanvasRenderingContext2D,
  ohlcData: OHLCPoint[],
  width: number,
  height: number,
  interval: BinanceInterval,
  viewState: ChartViewState,
  crosshair: { x: number; y: number } | null,
  indicatorResults: IndicatorResult[],
  tradeSignals: TradeSignal[],
  trades: Trade[],
) => {
  // Check if we have non-overlay indicators (RSI, MACD)
  const overlayIndicators = indicatorResults.filter((r) => r.isOverlay && r.config.visible);
  const panelIndicators = indicatorResults.filter((r) => !r.isOverlay && r.config.visible);
  
  // Calculate panel heights
  const panelHeight = panelIndicators.length > 0 ? 80 : 0;
  const mainChartHeight = height - panelHeight;
  
  const padding = { top: 20, right: 70, bottom: 30, left: 10 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = mainChartHeight - padding.top - padding.bottom;
  
  // Get visible data slice
  const { visibleStartIndex, visibleEndIndex, candleWidth } = viewState;
  const visibleData = ohlcData.slice(visibleStartIndex, visibleEndIndex + 1);
  
  if (visibleData.length === 0) return;
  
  // Calculate price range for visible data with padding
  const visiblePrices = visibleData.flatMap((c) => [c.high, c.low]);
  
  // Include overlay indicator values in price range calculation
  overlayIndicators.forEach((indicator) => {
    const visibleValues = indicator.values.slice(visibleStartIndex, visibleEndIndex + 1);
    visibleValues.forEach((v) => {
      if (v.value !== null) visiblePrices.push(v.value);
      if (v.upper !== undefined && v.upper !== null) visiblePrices.push(v.upper);
      if (v.lower !== undefined && v.lower !== null) visiblePrices.push(v.lower);
    });
  });
  
  const minPrice = Math.min(...visiblePrices);
  const maxPrice = Math.max(...visiblePrices);
  const priceRange = maxPrice - minPrice || 1;
  const pricePadding = priceRange * 0.05;
  const paddedMinPrice = minPrice - pricePadding;
  const paddedMaxPrice = maxPrice + pricePadding;
  const paddedPriceRange = paddedMaxPrice - paddedMinPrice;

  const gap = Math.max(1, candleWidth * 0.3);
  const totalCandleWidth = candleWidth + gap;

  const getX = (index: number) => padding.left + (index - visibleStartIndex) * totalCandleWidth + candleWidth / 2;
  const getY = (price: number) =>
    padding.top + chartHeight - ((price - paddedMinPrice) / paddedPriceRange) * chartHeight;

  // Clear canvas
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, width, height);

  // Draw horizontal grid lines and price labels
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 1;
  const gridLines = 6;
  Array.from({ length: gridLines }).forEach((_, i) => {
    const y = padding.top + (chartHeight / (gridLines - 1)) * i;
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(width - padding.right, y);
    ctx.stroke();

    const price = paddedMaxPrice - (paddedPriceRange / (gridLines - 1)) * i;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.font = '10px system-ui';
    ctx.textAlign = 'left';
    ctx.fillText(formatPrice(price), width - padding.right + 8, y + 3);
  });

  // Draw overlay indicators BEFORE candlesticks (so candles are on top)
  overlayIndicators.forEach((indicator) => {
    const values = indicator.values;
    const color = indicator.config.color;
    
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([]);
    
    // Draw main line
    ctx.beginPath();
    let started = false;
    
    for (let i = visibleStartIndex; i <= visibleEndIndex; i++) {
      const value = values[i];
      if (value && value.value !== null) {
        const x = getX(i);
        const y = getY(value.value);
        
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
    }
    ctx.stroke();
    
    // Draw upper/lower bands (Bollinger)
    if (values[0]?.upper !== undefined) {
      // Upper band
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      started = false;
      for (let i = visibleStartIndex; i <= visibleEndIndex; i++) {
        const value = values[i];
        if (value && value.upper !== undefined && value.upper !== null) {
          const x = getX(i);
          const y = getY(value.upper);
          if (!started) { ctx.moveTo(x, y); started = true; } else { ctx.lineTo(x, y); }
        }
      }
      ctx.stroke();
      
      // Lower band
      ctx.beginPath();
      started = false;
      for (let i = visibleStartIndex; i <= visibleEndIndex; i++) {
        const value = values[i];
        if (value && value.lower !== undefined && value.lower !== null) {
          const x = getX(i);
          const y = getY(value.lower);
          if (!started) { ctx.moveTo(x, y); started = true; } else { ctx.lineTo(x, y); }
        }
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    
    // Supertrend coloring
    if (values[0]?.direction !== undefined) {
      ctx.lineWidth = 2;
      let currentDirection = values[visibleStartIndex]?.direction;
      ctx.beginPath();
      started = false;
      
      for (let i = visibleStartIndex; i <= visibleEndIndex; i++) {
        const value = values[i];
        if (value && value.value !== null) {
          const x = getX(i);
          const y = getY(value.value);
          
          if (value.direction !== currentDirection) {
            ctx.stroke();
            ctx.strokeStyle = value.direction === 'up' ? '#22c55e' : '#ef4444';
            ctx.beginPath();
            ctx.moveTo(x, y);
            currentDirection = value.direction;
          } else {
            if (!started) {
              ctx.strokeStyle = currentDirection === 'up' ? '#22c55e' : '#ef4444';
              ctx.moveTo(x, y);
              started = true;
            } else {
              ctx.lineTo(x, y);
            }
          }
        }
      }
      ctx.stroke();
    }
  });

  // Draw candlesticks
  visibleData.forEach((candle, i) => {
    const actualIndex = visibleStartIndex + i;
    const x = getX(actualIndex);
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

  // Draw trades (entry/exit markers with connecting lines and PnL) - same design as Strategy Runner
  if (trades && trades.length > 0) {
    trades.forEach((trade) => {
      // Draw entry marker
      if (trade.entryIndex >= visibleStartIndex && trade.entryIndex <= visibleEndIndex) {
        const entryX = getX(trade.entryIndex);
        const entryY = getY(trade.entryPrice);
        const isLong = trade.direction === 'long';
        
        // Entry triangle with white outline for visibility
        // Use cyan for BUY (long), orange for SELL (short) - contrasts with green/red candles
        const entryColor = isLong ? '#00d4ff' : '#ff9500';
        
        // Draw white outline first (larger triangle)
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        if (isLong) {
          ctx.moveTo(entryX, entryY + 6);
          ctx.lineTo(entryX - 8, entryY + 18);
          ctx.lineTo(entryX + 8, entryY + 18);
        } else {
          ctx.moveTo(entryX, entryY - 6);
          ctx.lineTo(entryX - 8, entryY - 18);
          ctx.lineTo(entryX + 8, entryY - 18);
        }
        ctx.closePath();
        ctx.fill();
        
        // Draw colored triangle on top
        ctx.fillStyle = entryColor;
        ctx.beginPath();
        if (isLong) {
          ctx.moveTo(entryX, entryY + 8);
          ctx.lineTo(entryX - 6, entryY + 16);
          ctx.lineTo(entryX + 6, entryY + 16);
        } else {
          ctx.moveTo(entryX, entryY - 8);
          ctx.lineTo(entryX - 6, entryY - 16);
          ctx.lineTo(entryX + 6, entryY - 16);
        }
        ctx.closePath();
        ctx.fill();
        
        // Entry label with background for visibility
        const labelY = isLong ? entryY + 28 : entryY - 22;
        const labelText = isLong ? 'BUY' : 'SELL';
        ctx.font = 'bold 9px system-ui';
        const textWidth = ctx.measureText(labelText).width;
        
        // Background pill
        ctx.fillStyle = entryColor;
        ctx.beginPath();
        ctx.roundRect(entryX - textWidth / 2 - 4, labelY - 8, textWidth + 8, 12, 3);
        ctx.fill();
        
        // Text
        ctx.fillStyle = '#000000';
        ctx.textAlign = 'center';
        ctx.fillText(labelText, entryX, labelY);
      }
      
      // Draw exit marker
      if (trade.exitIndex !== undefined && trade.exitPrice !== undefined && 
          trade.exitIndex >= visibleStartIndex && trade.exitIndex <= visibleEndIndex) {
        const exitX = getX(trade.exitIndex);
        const exitY = getY(trade.exitPrice);
        const isProfitable = (trade.pnlPercent ?? 0) >= 0;
        
        // Use contrasting colors: cyan for profit, magenta for loss
        const exitColor = isProfitable ? '#00d4ff' : '#ff6b9d';
        
        // White outline circle
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(exitX, exitY, 7, 0, Math.PI * 2);
        ctx.fill();
        
        // Exit circle
        ctx.fillStyle = exitColor;
        ctx.beginPath();
        ctx.arc(exitX, exitY, 5, 0, Math.PI * 2);
        ctx.fill();
        
        // Exit cross inside
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(exitX - 3, exitY - 3);
        ctx.lineTo(exitX + 3, exitY + 3);
        ctx.moveTo(exitX + 3, exitY - 3);
        ctx.lineTo(exitX - 3, exitY + 3);
        ctx.stroke();
        
        // Draw line connecting entry to exit (dotted)
        if (trade.entryIndex >= visibleStartIndex && trade.entryIndex <= visibleEndIndex) {
          const lineEntryX = getX(trade.entryIndex);
          const lineEntryY = getY(trade.entryPrice);
          ctx.strokeStyle = isProfitable ? 'rgba(0, 212, 255, 0.6)' : 'rgba(255, 107, 157, 0.6)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 2]);
          ctx.beginPath();
          ctx.moveTo(lineEntryX, lineEntryY);
          ctx.lineTo(exitX, exitY);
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
          ctx.roundRect(exitX - pnlWidth / 2 - 4, exitY - 22, pnlWidth + 8, 12, 3);
          ctx.fill();
          
          // Text
          ctx.fillStyle = '#000000';
          ctx.textAlign = 'center';
          ctx.fillText(pnlText, exitX, exitY - 14);
        }
      }
    });
  }

  // Draw time labels
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.font = '10px system-ui';
  ctx.textAlign = 'center';
  const visibleCount = visibleData.length;
  const labelCount = Math.min(8, Math.floor(visibleCount / 10) + 1);
  const labelStep = Math.max(1, Math.floor(visibleCount / labelCount));
  
  Array.from({ length: labelCount + 1 }).forEach((_, i) => {
    const localIndex = Math.min(i * labelStep, visibleCount - 1);
    const actualIndex = visibleStartIndex + localIndex;
    if (actualIndex < ohlcData.length) {
      const x = getX(actualIndex);
      if (x >= padding.left && x <= width - padding.right) {
        ctx.fillText(formatDate(ohlcData[actualIndex].timestamp, interval), x, mainChartHeight - 8);
      }
    }
  });

  // Draw panel indicators (RSI, MACD)
  if (panelIndicators.length > 0) {
    const panelTop = mainChartHeight;
    const panelPadding = { top: 15, bottom: 5 };
    const panelChartHeight = panelHeight - panelPadding.top - panelPadding.bottom;
    
    // Panel separator line
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, panelTop);
    ctx.lineTo(width, panelTop);
    ctx.stroke();
    
    panelIndicators.forEach((indicator) => {
      const values = indicator.values;
      const color = indicator.config.color;
      const type = indicator.config.type;
      
      // Determine min/max for this indicator
      let panelMin = 0;
      let panelMax = 100;
      
      if (type === 'rsi') {
        panelMin = 0;
        panelMax = 100;
        
        // Draw overbought/oversold lines
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.setLineDash([4, 4]);
        [30, 70].forEach((level) => {
          const y = panelTop + panelPadding.top + panelChartHeight - ((level - panelMin) / (panelMax - panelMin)) * panelChartHeight;
          ctx.beginPath();
          ctx.moveTo(padding.left, y);
          ctx.lineTo(width - padding.right, y);
          ctx.stroke();
        });
        ctx.setLineDash([]);
      } else if (type === 'macd') {
        const visibleValues = values.slice(visibleStartIndex, visibleEndIndex + 1);
        const allValues = visibleValues.flatMap((v) => [v.value, v.signal, v.histogram].filter((x) => x !== null)) as number[];
        if (allValues.length > 0) {
          panelMin = Math.min(...allValues);
          panelMax = Math.max(...allValues);
          const range = panelMax - panelMin || 1;
          panelMin -= range * 0.1;
          panelMax += range * 0.1;
        }
        
        // Draw zero line
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        const zeroY = panelTop + panelPadding.top + panelChartHeight - ((0 - panelMin) / (panelMax - panelMin)) * panelChartHeight;
        ctx.beginPath();
        ctx.moveTo(padding.left, zeroY);
        ctx.lineTo(width - padding.right, zeroY);
        ctx.stroke();
      } else if (type === 'adx') {
        // ADX ranges from 0 to 100
        panelMin = 0;
        panelMax = 100;
        
        // Draw reference lines at 20 (weak) and 40 (strong trend)
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.setLineDash([4, 4]);
        [20, 40].forEach((level) => {
          const y = panelTop + panelPadding.top + panelChartHeight - ((level - panelMin) / (panelMax - panelMin)) * panelChartHeight;
          ctx.beginPath();
          ctx.moveTo(padding.left, y);
          ctx.lineTo(width - padding.right, y);
          ctx.stroke();
        });
        ctx.setLineDash([]);
      } else if (type === 'volumeSma') {
        // Volume ratio: 0 to max (typically 0-5, but can spike)
        // Centered around 1.0 (average volume)
        panelMin = 0;
        const maxRatio = Math.max(...values.slice(visibleStartIndex, visibleEndIndex + 1)
          .filter((v) => v.volumeRatio !== null && v.volumeRatio !== undefined)
          .map((v) => v.volumeRatio!), 3);
        panelMax = Math.min(maxRatio * 1.1, 5);
        
        // Draw reference line at 1.0 (average volume)
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.setLineDash([4, 4]);
        const avgLineY = panelTop + panelPadding.top + panelChartHeight - ((1 - panelMin) / (panelMax - panelMin)) * panelChartHeight;
        ctx.beginPath();
        ctx.moveTo(padding.left, avgLineY);
        ctx.lineTo(width - padding.right, avgLineY);
        ctx.stroke();
        ctx.setLineDash([]);
        
        // Label the 1.0 line
        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.font = '9px system-ui';
        ctx.textAlign = 'right';
        ctx.fillText('avg', padding.left - 4, avgLineY + 3);
      }
      
      const getPanelY = (value: number) =>
        panelTop + panelPadding.top + panelChartHeight - ((value - panelMin) / (panelMax - panelMin)) * panelChartHeight;
      
      // Draw MACD histogram
      if (type === 'macd') {
        for (let i = visibleStartIndex; i <= visibleEndIndex; i++) {
          const value = values[i];
          if (value && value.histogram !== undefined && value.histogram !== null) {
            const x = getX(i);
            const y = getPanelY(value.histogram);
            const zeroY = getPanelY(0);
            const barHeight = Math.abs(y - zeroY);
            
            ctx.fillStyle = value.histogram >= 0 ? 'rgba(34, 197, 94, 0.5)' : 'rgba(239, 68, 68, 0.5)';
            ctx.fillRect(x - candleWidth / 2, Math.min(y, zeroY), candleWidth, barHeight);
          }
        }
      }
      
      // Draw main line
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      let started = false;
      
      for (let i = visibleStartIndex; i <= visibleEndIndex; i++) {
        const value = values[i];
        if (value && value.value !== null) {
          const x = getX(i);
          const y = getPanelY(value.value);
          
          if (!started) { ctx.moveTo(x, y); started = true; } else { ctx.lineTo(x, y); }
        }
      }
      ctx.stroke();
      
      // Draw signal line (MACD)
      if (type === 'macd') {
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 1;
        ctx.beginPath();
        started = false;
        
        for (let i = visibleStartIndex; i <= visibleEndIndex; i++) {
          const value = values[i];
          if (value && value.signal !== undefined && value.signal !== null) {
            const x = getX(i);
            const y = getPanelY(value.signal);
            
            if (!started) { ctx.moveTo(x, y); started = true; } else { ctx.lineTo(x, y); }
          }
        }
        ctx.stroke();
      }
      
      // Draw +DI and -DI lines (ADX)
      if (type === 'adx') {
        // Draw +DI (green/bullish)
        ctx.strokeStyle = '#22c55e';
        ctx.lineWidth = 1;
        ctx.beginPath();
        started = false;
        
        for (let i = visibleStartIndex; i <= visibleEndIndex; i++) {
          const value = values[i];
          if (value && value.plusDI !== undefined && value.plusDI !== null) {
            const x = getX(i);
            const y = getPanelY(value.plusDI);
            
            if (!started) { ctx.moveTo(x, y); started = true; } else { ctx.lineTo(x, y); }
          }
        }
        ctx.stroke();
        
        // Draw -DI (red/bearish)
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 1;
        ctx.beginPath();
        started = false;
        
        for (let i = visibleStartIndex; i <= visibleEndIndex; i++) {
          const value = values[i];
          if (value && value.minusDI !== undefined && value.minusDI !== null) {
            const x = getX(i);
            const y = getPanelY(value.minusDI);
            
            if (!started) { ctx.moveTo(x, y); started = true; } else { ctx.lineTo(x, y); }
          }
        }
        ctx.stroke();
      }
      
      // Draw Volume SMA as bars
      if (type === 'volumeSma') {
        // Draw volume ratio bars
        for (let i = visibleStartIndex; i <= visibleEndIndex; i++) {
          const value = values[i];
          if (value && value.volumeRatio !== undefined && value.volumeRatio !== null) {
            const x = getX(i);
            const y = getPanelY(value.volumeRatio);
            const baseY = getPanelY(0);
            const barHeight = Math.abs(y - baseY);
            
            // Color based on ratio: green if above average (>1), dim if below
            ctx.fillStyle = value.volumeRatio >= 1 
              ? 'rgba(168, 85, 247, 0.6)'  // Purple for above average
              : 'rgba(168, 85, 247, 0.25)'; // Dim purple for below average
            ctx.fillRect(x - candleWidth / 2, y, candleWidth, barHeight);
          }
        }
      }
      
      // Panel label
      ctx.fillStyle = color;
      ctx.font = '10px system-ui';
      ctx.textAlign = 'left';
      ctx.fillText(INDICATOR_DEFAULTS[type].label, padding.left, panelTop + 10);
    });
  }

  // Draw crosshair if hovering
  if (crosshair && crosshair.x >= padding.left && crosshair.x <= width - padding.right && crosshair.y <= mainChartHeight) {
    // Find closest candle
    const candleIndex = Math.round((crosshair.x - padding.left) / totalCandleWidth) + visibleStartIndex;
    const clampedIndex = Math.max(visibleStartIndex, Math.min(visibleEndIndex, candleIndex));
    
    if (clampedIndex >= 0 && clampedIndex < ohlcData.length) {
      const candle = ohlcData[clampedIndex];
      const candleX = getX(clampedIndex);
      
      // Vertical line
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(candleX, padding.top);
      ctx.lineTo(candleX, height - padding.bottom);
      ctx.stroke();
      
      // Horizontal line
      ctx.beginPath();
      ctx.moveTo(padding.left, crosshair.y);
      ctx.lineTo(width - padding.right, crosshair.y);
      ctx.stroke();
      ctx.setLineDash([]);
      
      // Price label on right
      const hoverPrice = paddedMaxPrice - ((crosshair.y - padding.top) / chartHeight) * paddedPriceRange;
      ctx.fillStyle = '#3b82f6';
      ctx.fillRect(width - padding.right + 2, crosshair.y - 10, padding.right - 4, 20);
      ctx.fillStyle = '#fff';
      ctx.font = '10px system-ui';
      ctx.textAlign = 'left';
      ctx.fillText(formatPrice(hoverPrice), width - padding.right + 6, crosshair.y + 4);
      
      // OHLC info tooltip at top
      const tooltipY = 12;
      ctx.font = '11px system-ui';
      ctx.textAlign = 'left';
      const isGreen = candle.close >= candle.open;
      
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.fillText(formatFullDate(candle.timestamp), padding.left, tooltipY);
      
      const ohlcStartX = padding.left + 140;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.fillText('O:', ohlcStartX, tooltipY);
      ctx.fillStyle = isGreen ? '#22c55e' : '#ef4444';
      ctx.fillText(formatPrice(candle.open), ohlcStartX + 15, tooltipY);
      
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.fillText('H:', ohlcStartX + 90, tooltipY);
      ctx.fillStyle = '#22c55e';
      ctx.fillText(formatPrice(candle.high), ohlcStartX + 105, tooltipY);
      
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.fillText('L:', ohlcStartX + 180, tooltipY);
      ctx.fillStyle = '#ef4444';
      ctx.fillText(formatPrice(candle.low), ohlcStartX + 193, tooltipY);
      
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.fillText('C:', ohlcStartX + 268, tooltipY);
      ctx.fillStyle = isGreen ? '#22c55e' : '#ef4444';
      ctx.fillText(formatPrice(candle.close), ohlcStartX + 283, tooltipY);
    }
  }
};

export const PriceChart: React.FC<Props> = ({ className }) => {
  const { selectedCoin, candleInterval } = useCryptoStore();
  const { setCandleInterval } = useCryptoStoreFn();
  const { indicators } = useIndicatorStore();
  const { backtestResults, strategies, focusTradeTimestamp } = useTradingStrategyStore();
  const { clearFocusTradeTimestamp } = useTradingStrategyStoreFn();
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  
  // Use coin symbol for Binance API
  const coinSymbol = selectedCoin?.symbol ?? null;
  
  const { data: ohlcData = [], isLoading, loadMoreHistory } = useOHLCQuery(coinSymbol, candleInterval);
  
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  // View state for zoom/pan
  const [viewState, setViewState] = useState<ChartViewState>({
    visibleStartIndex: 0,
    visibleEndIndex: 0,
    candleWidth: DEFAULT_CANDLE_WIDTH,
  });
  
  // Crosshair state
  const [crosshair, setCrosshair] = useState<{ x: number; y: number } | null>(null);
  
  // Dragging state
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState<{ x: number; startIndex: number } | null>(null);

  // Calculate indicator values
  const indicatorResults = useMemo(() => {
    if (ohlcData.length === 0) return [];
    return indicators.map((config) => calculateIndicator(ohlcData, config));
  }, [ohlcData, indicators]);

  // Collect all trade signals from enabled strategies
  const tradeSignals = useMemo(() => {
    const allSignals: TradeSignal[] = [];
    strategies.forEach((strategy) => {
      if (!strategy.enabled) return;
      const result = backtestResults.get(strategy.id);
      if (result) {
        allSignals.push(...result.signals);
      }
    });
    return allSignals.sort((a, b) => a.timestamp - b.timestamp);
  }, [strategies, backtestResults]);

  // Collect all trades from enabled strategies for chart display
  const trades = useMemo(() => {
    const allTrades: Trade[] = [];
    strategies.forEach((strategy) => {
      if (!strategy.enabled) return;
      const result = backtestResults.get(strategy.id);
      if (result) {
        allTrades.push(...result.trades);
      }
    });
    return allTrades.sort((a, b) => a.entryTimestamp - b.entryTimestamp);
  }, [strategies, backtestResults]);

  // Initialize view to show latest candles when data changes
  useEffect(() => {
    if (ohlcData.length > 0) {
      const canvas = canvasRef.current;
      if (!canvas) return;
      
      const rect = canvas.getBoundingClientRect();
      const chartWidth = rect.width - 80; // approximate padding
      const visibleCandles = Math.floor(chartWidth / (viewState.candleWidth + viewState.candleWidth * 0.3));
      const clampedVisible = Math.max(MIN_VISIBLE_CANDLES, Math.min(ohlcData.length, visibleCandles));
      
      setViewState((prev) => ({
        ...prev,
        visibleStartIndex: Math.max(0, ohlcData.length - clampedVisible),
        visibleEndIndex: ohlcData.length - 1,
      }));
    }
  }, [ohlcData.length, candleInterval]);

  // Focus chart on trade when focusTradeTimestamp is set
  useEffect(() => {
    if (!focusTradeTimestamp || ohlcData.length === 0) return;
    
    const { entryTimestamp, exitTimestamp } = focusTradeTimestamp;
    
    // Find the indices for entry and exit timestamps
    let entryIndex = ohlcData.findIndex((c) => c.timestamp >= entryTimestamp);
    if (entryIndex === -1) entryIndex = 0;
    
    let exitIndex = exitTimestamp 
      ? ohlcData.findIndex((c) => c.timestamp >= exitTimestamp)
      : entryIndex + 10; // Show 10 candles if no exit
    if (exitIndex === -1) exitIndex = ohlcData.length - 1;
    
    // Calculate visible range to center on the trade
    const tradeLength = exitIndex - entryIndex;
    const padding = Math.max(5, Math.floor(tradeLength * 0.5)); // Add padding around trade
    
    const newStart = Math.max(0, entryIndex - padding);
    const newEnd = Math.min(ohlcData.length - 1, exitIndex + padding);
    
    // Calculate optimal candle width for this view
    const canvas = canvasRef.current;
    if (canvas) {
      const rect = canvas.getBoundingClientRect();
      const chartWidth = rect.width - 80;
      const visibleCandles = newEnd - newStart + 1;
      const optimalCandleWidth = Math.min(
        MAX_CANDLE_WIDTH,
        Math.max(MIN_CANDLE_WIDTH, chartWidth / (visibleCandles * 1.3))
      );
      
      setViewState({
        visibleStartIndex: newStart,
        visibleEndIndex: newEnd,
        candleWidth: optimalCandleWidth,
      });
    } else {
      setViewState((prev) => ({
        ...prev,
        visibleStartIndex: newStart,
        visibleEndIndex: newEnd,
      }));
    }
    
    // Clear the focus timestamp after scrolling
    clearFocusTradeTimestamp();
  }, [focusTradeTimestamp, ohlcData, clearFocusTradeTimestamp]);

  // Handle loading more historical data
  const handleLoadMore = async () => {
    setIsLoadingMore(true);
    try {
      await loadMoreHistory(500);
    } finally {
      setIsLoadingMore(false);
    }
  };

  // Calculate visible candle count based on width and candle size
  const recalculateVisibleRange = useCallback((newCandleWidth: number, centerIndex?: number) => {
    const canvas = canvasRef.current;
    if (!canvas || ohlcData.length === 0) return;
    
    const rect = canvas.getBoundingClientRect();
    const chartWidth = rect.width - 80;
    const totalCandleWidth = newCandleWidth + newCandleWidth * 0.3;
    const visibleCandles = Math.floor(chartWidth / totalCandleWidth);
    const clampedVisible = Math.max(MIN_VISIBLE_CANDLES, visibleCandles);
    
    setViewState((prev) => {
      const center = centerIndex ?? Math.floor((prev.visibleStartIndex + prev.visibleEndIndex) / 2);
      const halfVisible = Math.floor(clampedVisible / 2);
      
      let newStart = center - halfVisible;
      let newEnd = center + halfVisible;
      
      // Clamp to data bounds
      if (newStart < 0) {
        newStart = 0;
        newEnd = Math.min(ohlcData.length - 1, clampedVisible - 1);
      }
      if (newEnd >= ohlcData.length) {
        newEnd = ohlcData.length - 1;
        newStart = Math.max(0, ohlcData.length - clampedVisible);
      }
      
      return {
        candleWidth: newCandleWidth,
        visibleStartIndex: newStart,
        visibleEndIndex: newEnd,
      };
    });
  }, [ohlcData.length]);

  // Zoom handler
  const handleZoom = useCallback((delta: number, centerX?: number) => {
    setViewState((prev) => {
      const zoomFactor = delta > 0 ? 0.9 : 1.1;
      const newWidth = Math.max(MIN_CANDLE_WIDTH, Math.min(MAX_CANDLE_WIDTH, prev.candleWidth * zoomFactor));
      
      if (newWidth === prev.candleWidth) return prev;
      
      // Calculate center index from mouse position
      const canvas = canvasRef.current;
      let centerIndex = Math.floor((prev.visibleStartIndex + prev.visibleEndIndex) / 2);
      
      if (centerX !== undefined && canvas) {
        const rect = canvas.getBoundingClientRect();
        const chartX = centerX - rect.left - 10;
        const totalCandleWidth = prev.candleWidth + prev.candleWidth * 0.3;
        const relativeIndex = Math.floor(chartX / totalCandleWidth);
        centerIndex = prev.visibleStartIndex + relativeIndex;
        centerIndex = Math.max(prev.visibleStartIndex, Math.min(prev.visibleEndIndex, centerIndex));
      }
      
      // Recalculate visible range
      const chartWidth = canvas ? canvas.getBoundingClientRect().width - 80 : 800;
      const totalCandleWidth = newWidth + newWidth * 0.3;
      const visibleCandles = Math.floor(chartWidth / totalCandleWidth);
      const clampedVisible = Math.max(MIN_VISIBLE_CANDLES, visibleCandles);
      const halfVisible = Math.floor(clampedVisible / 2);
      
      let newStart = centerIndex - halfVisible;
      let newEnd = centerIndex + halfVisible;
      
      if (newStart < 0) {
        newStart = 0;
        newEnd = Math.min(ohlcData.length - 1, clampedVisible - 1);
      }
      if (newEnd >= ohlcData.length) {
        newEnd = ohlcData.length - 1;
        newStart = Math.max(0, ohlcData.length - clampedVisible);
      }
      
      return {
        candleWidth: newWidth,
        visibleStartIndex: newStart,
        visibleEndIndex: newEnd,
      };
    });
  }, [ohlcData.length]);

  // Pan handler
  const handlePan = useCallback((deltaCandles: number) => {
    setViewState((prev) => {
      const visibleCount = prev.visibleEndIndex - prev.visibleStartIndex;
      let newStart = prev.visibleStartIndex + deltaCandles;
      let newEnd = prev.visibleEndIndex + deltaCandles;
      
      // Clamp to bounds
      if (newStart < 0) {
        newStart = 0;
        newEnd = visibleCount;
      }
      if (newEnd >= ohlcData.length) {
        newEnd = ohlcData.length - 1;
        newStart = Math.max(0, ohlcData.length - 1 - visibleCount);
      }
      
      return {
        ...prev,
        visibleStartIndex: newStart,
        visibleEndIndex: newEnd,
      };
    });
  }, [ohlcData.length]);

  // Reset view to show latest data
  const handleResetView = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || ohlcData.length === 0) return;
    
    const rect = canvas.getBoundingClientRect();
    const chartWidth = rect.width - 80;
    const totalCandleWidth = DEFAULT_CANDLE_WIDTH + DEFAULT_CANDLE_WIDTH * 0.3;
    const visibleCandles = Math.floor(chartWidth / totalCandleWidth);
    const clampedVisible = Math.max(MIN_VISIBLE_CANDLES, Math.min(ohlcData.length, visibleCandles));
    
    setViewState({
      candleWidth: DEFAULT_CANDLE_WIDTH,
      visibleStartIndex: Math.max(0, ohlcData.length - clampedVisible),
      visibleEndIndex: ohlcData.length - 1,
    });
  }, [ohlcData.length]);

  // Mouse event handlers
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX, startIndex: viewState.visibleStartIndex });
  }, [viewState.visibleStartIndex]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const rect = canvas.getBoundingClientRect();
    setCrosshair({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    
    if (isDragging && dragStart) {
      const deltaX = dragStart.x - e.clientX;
      const totalCandleWidth = viewState.candleWidth + viewState.candleWidth * 0.3;
      const deltaCandles = Math.round(deltaX / totalCandleWidth);
      
      if (deltaCandles !== 0) {
        const newStart = dragStart.startIndex + deltaCandles;
        const visibleCount = viewState.visibleEndIndex - viewState.visibleStartIndex;
        
        let clampedStart = Math.max(0, Math.min(ohlcData.length - 1 - visibleCount, newStart));
        let clampedEnd = clampedStart + visibleCount;
        
        setViewState((prev) => ({
          ...prev,
          visibleStartIndex: clampedStart,
          visibleEndIndex: clampedEnd,
        }));
      }
    }
  }, [isDragging, dragStart, viewState.candleWidth, viewState.visibleStartIndex, viewState.visibleEndIndex, ohlcData.length]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
    setDragStart(null);
  }, []);

  const handleMouseLeave = useCallback(() => {
    setCrosshair(null);
    setIsDragging(false);
    setDragStart(null);
  }, []);

  const handleWheel = useCallback((e: WheelEvent) => {
    e.preventDefault();
    
    if (e.ctrlKey || e.metaKey) {
      // Zoom with ctrl/cmd + scroll
      handleZoom(e.deltaY, e.clientX);
    } else {
      // Pan with regular scroll
      const totalCandleWidth = viewState.candleWidth + viewState.candleWidth * 0.3;
      const deltaCandles = Math.round(e.deltaX / totalCandleWidth) || (e.deltaY > 0 ? 3 : -3);
      handlePan(deltaCandles);
    }
  }, [handleZoom, handlePan, viewState.candleWidth]);

  // Attach wheel event listener with passive: false to allow preventDefault
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      container.removeEventListener('wheel', handleWheel);
    };
  }, [handleWheel]);

  // Get stats for visible data
  const { priceChange, priceChangePercent, currentPrice } = useMemo(() => {
    if (ohlcData.length === 0) {
      return { priceChange: 0, priceChangePercent: 0, currentPrice: 0 };
    }

    const firstClose = ohlcData[viewState.visibleStartIndex]?.close ?? ohlcData[0].close;
    const lastClose = ohlcData[viewState.visibleEndIndex]?.close ?? ohlcData[ohlcData.length - 1].close;
    const latestClose = ohlcData[ohlcData.length - 1].close;
    const change = lastClose - firstClose;
    const changePercent = (change / firstClose) * 100;
    
    return { priceChange: change, priceChangePercent: changePercent, currentPrice: latestClose };
  }, [ohlcData, viewState.visibleStartIndex, viewState.visibleEndIndex]);

  const isPositive = priceChange >= 0;
  const hasData = ohlcData.length > 0;

  // Draw chart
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

    drawCandlestickChart(ctx, ohlcData, rect.width, rect.height, candleInterval, viewState, crosshair, indicatorResults, tradeSignals, trades);
  }, [ohlcData, candleInterval, hasData, viewState, crosshair, indicatorResults, tradeSignals, trades]);

  if (!selectedCoin) {
    return (
      <div className={cn('flex items-center justify-center bg-slate-800/50 rounded-xl border border-white/10', className)}>
        <p className="text-white/40 text-sm">Select a cryptocurrency to view its price chart</p>
      </div>
    );
  }

  return (
    <div className={cn('bg-slate-800/50 rounded-xl border border-white/10 flex overflow-hidden', className)}>
      {/* Left sidebar panel for indicators */}
      <div className="w-48 flex-shrink-0 border-r border-white/10 p-3 flex flex-col">
        <IndicatorSelector className="flex-1 overflow-y-auto" />
      </div>

      {/* Main chart area */}
      <div className="flex-1 flex flex-col p-5 min-w-0">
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

        {/* Controls row */}
        <div className="flex-shrink-0 flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <span className="text-xs text-white/40">
              {ohlcData.length} candles • Showing {viewState.visibleEndIndex - viewState.visibleStartIndex + 1}
            </span>
            <button
              type="button"
              onClick={handleLoadMore}
              disabled={isLoadingMore || isLoading}
              className={cn(
                'flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded transition-colors',
                'bg-slate-700/50 text-white/60 hover:text-white hover:bg-slate-600/50',
                'disabled:opacity-50 disabled:cursor-not-allowed',
              )}
            >
              <BiHistory size={12} className={isLoadingMore ? 'animate-spin' : ''} />
              {isLoadingMore ? 'Loading...' : 'Load More'}
            </button>
          </div>
          
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => handleZoom(100)}
              className="p-1.5 text-white/50 hover:text-white hover:bg-white/10 rounded transition-colors"
              title="Zoom Out"
            >
              <BiZoomOut size={16} />
            </button>
            <button
              type="button"
              onClick={() => handleZoom(-100)}
              className="p-1.5 text-white/50 hover:text-white hover:bg-white/10 rounded transition-colors"
              title="Zoom In"
            >
              <BiZoomIn size={16} />
            </button>
            <button
              type="button"
              onClick={handleResetView}
              className="p-1.5 text-white/50 hover:text-white hover:bg-white/10 rounded transition-colors"
              title="Reset View"
            >
              <BiReset size={16} />
            </button>
          </div>
        </div>

        <div 
          ref={containerRef}
          className="relative flex-1 min-h-0 cursor-crosshair"
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseLeave}
        >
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
        
        {/* Instructions hint */}
        <div className="flex-shrink-0 mt-2 text-[10px] text-white/30 text-center">
          Drag to pan • Scroll to navigate • Ctrl+Scroll to zoom • Hover for details
        </div>
      </div>
    </div>
  );
};
