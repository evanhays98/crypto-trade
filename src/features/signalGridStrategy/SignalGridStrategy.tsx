import React from 'react';
import { CoinSelector } from '@/features/crypto/components';
import { SignalGridStrategyPanel } from '@/features/signalGridStrategy/components';
import { useCryptoStore, useCryptoStoreFn } from '@/features/crypto/store/cryptoStoreHooks';
import { useOHLCQuery } from '@/features/crypto/hooks/useCryptoQueries';
import { Loader } from '@/shared/components/Loader';
import { cn } from '@/shared/utils/cn';
import { BINANCE_INTERVAL_CONFIG, BinanceInterval } from '@/features/crypto/config/coingeckoConfig';

const INTERVALS: BinanceInterval[] = ['1m', '5m', '15m', '30m', '1h', '4h', '1d', '1w'];

export const SignalGridStrategy: React.FC = () => {
  const { selectedCoin, candleInterval } = useCryptoStore();
  const { setCandleInterval } = useCryptoStoreFn();
  const { data: ohlcData = [], isLoading } = useOHLCQuery(selectedCoin?.symbol ?? null, candleInterval);

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Header with clear context info */}
      <div className="flex-shrink-0 px-6 py-3 border-b border-white/10 bg-slate-800/30">
        <div className="flex items-center justify-between gap-4">
          {/* Left: Title */}
          <div>
            <h2 className="text-white font-medium">Signal Grid Strategy</h2>
            <p className="text-white/50 text-xs">SuperTrend reversal entry with TP/SL management</p>
          </div>

          {/* Center: Current Context - clearly visible */}
          <div className="flex items-center gap-4 px-4 py-2 bg-slate-700/50 rounded-lg border border-white/10">
            <div className="flex items-center gap-2">
              <span className="text-white/50 text-xs">Token:</span>
              <span className="text-white font-medium">
                {selectedCoin ? (
                  <span className="flex items-center gap-1.5">
                    {selectedCoin.image && (
                      <img src={selectedCoin.image} alt="" className="w-4 h-4 rounded-full" />
                    )}
                    {selectedCoin.name}
                    <span className="text-white/40 uppercase text-xs">({selectedCoin.symbol})</span>
                  </span>
                ) : (
                  <span className="text-orange-400">No coin selected</span>
                )}
              </span>
            </div>
            <div className="w-px h-4 bg-white/20" />
            <div className="flex items-center gap-2">
              <span className="text-white/50 text-xs">Timeframe:</span>
              <span className="text-blue-400 font-medium">{BINANCE_INTERVAL_CONFIG[candleInterval].label}</span>
            </div>
            <div className="w-px h-4 bg-white/20" />
            <div className="flex items-center gap-2">
              <span className="text-white/50 text-xs">Candles:</span>
              <span className="text-white/70">{ohlcData.length}</span>
            </div>
          </div>

          {/* Right: Selectors */}
          <div className="flex items-center gap-3">
            {/* Interval selector */}
            <div className="flex items-center gap-1 bg-slate-700/30 rounded-lg p-1">
              {INTERVALS.map((interval) => (
                <button
                  key={interval}
                  onClick={() => setCandleInterval(interval)}
                  className={cn(
                    'px-2 py-1 text-xs font-medium rounded transition-colors',
                    candleInterval === interval
                      ? 'bg-blue-500 text-white'
                      : 'text-white/50 hover:text-white hover:bg-white/5'
                  )}
                >
                  {BINANCE_INTERVAL_CONFIG[interval].label}
                </button>
              ))}
            </div>
            
            {/* Coin selector */}
            <CoinSelector />
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 min-h-0">
        {isLoading ? (
          <div className="h-full flex items-center justify-center">
            <Loader />
            <span className="ml-2 text-white/60">Loading {selectedCoin?.symbol?.toUpperCase() || ''} {BINANCE_INTERVAL_CONFIG[candleInterval].label} data...</span>
          </div>
        ) : ohlcData.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center gap-4">
            <p className="text-white/40">No price data available.</p>
            <p className="text-white/30 text-sm">Select a coin and timeframe to get started.</p>
          </div>
        ) : (
          <SignalGridStrategyPanel 
            ohlcData={ohlcData} 
            coinName={selectedCoin?.name ?? 'Unknown'}
            coinSymbol={selectedCoin?.symbol ?? ''}
            interval={candleInterval}
            className="h-full" 
          />
        )}
      </div>
    </div>
  );
};

export default SignalGridStrategy;
