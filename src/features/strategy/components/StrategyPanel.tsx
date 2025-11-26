import React, { useEffect, useRef } from 'react';
import { cn } from '@/shared/utils/cn';
import { useStrategyStore, useStrategyStoreFn, strategyStore } from '@/features/strategy/store/strategyStoreHooks';
import { useCryptoStore } from '@/features/crypto/store/cryptoStoreHooks';
import { usePriceHistoryQuery } from '@/features/crypto/hooks/useCryptoQueries';
import { runBacktest } from '@/features/strategy/services/backtestService';
import { IndicatorPanel } from './IndicatorPanel';
import { ConditionsPanel } from './ConditionsPanel';
import { RiskManagementPanel } from './RiskManagementPanel';
import { BacktestResults } from './BacktestResults';
import { BiX, BiRefresh } from 'react-icons/bi';
import debounce from 'lodash/debounce';
import { PricePoint } from '@/features/crypto/types/crypto';

interface Props {
  className?: string;
}

// Debounced function outside component to avoid recreation
const runBacktestDebounced = debounce((priceData: PricePoint[]) => {
  const store = strategyStore.getStore();
  const { strategy, backtestConfig } = store;

  if (priceData.length < 50) {
    store.setBacktestResults(null);
    store.setIsCalculating(false);
    return;
  }

  const results = runBacktest({
    priceData,
    strategy,
    config: backtestConfig,
  });

  store.setBacktestResults(results);
  store.setIsCalculating(false);
}, 300);

export const StrategyPanel: React.FC<Props> = ({ className }) => {
  const { strategy, backtestConfig, isPanelOpen } = useStrategyStore();
  const { setIsCalculating, setPanelOpen, resetStrategy } = useStrategyStoreFn();
  const { selectedCoin } = useCryptoStore();

  // Get price data for backtest - always use 1 year for more data
  const { data: priceData = [], isLoading: isPriceLoading } = usePriceHistoryQuery(selectedCoin?.id ?? null, '1y');

  // Track if we've already scheduled a backtest for current state
  const lastRunRef = useRef<string>('');

  // Create a stable key for the current strategy state
  const strategyKey = JSON.stringify({ strategy, backtestConfig });

  // Run backtest when strategy or data changes
  useEffect(() => {
    const currentKey = `${selectedCoin?.id}-${priceData.length}-${strategyKey}`;
    
    // Skip if same as last run or no data
    if (currentKey === lastRunRef.current || priceData.length === 0 || isPriceLoading) {
      return;
    }

    lastRunRef.current = currentKey;
    setIsCalculating(true);
    runBacktestDebounced(priceData);

    return () => {
      runBacktestDebounced.cancel();
    };
  }, [selectedCoin?.id, priceData, strategyKey, isPriceLoading, setIsCalculating]);

  if (!isPanelOpen) {
    return null;
  }

  return (
    <div
      className={cn(
        'w-80 bg-slate-800/80 backdrop-blur-sm border-l border-white/10 flex flex-col overflow-hidden',
        className
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-white/10">
        <h2 className="text-sm font-semibold text-white">Strategy Backtest</h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={resetStrategy}
            className="p-1.5 text-white/50 hover:text-white/80 hover:bg-white/10 rounded transition-colors"
            title="Reset strategy"
          >
            <BiRefresh size={18} />
          </button>
          <button
            type="button"
            onClick={() => setPanelOpen(false)}
            className="p-1.5 text-white/50 hover:text-white/80 hover:bg-white/10 rounded transition-colors"
          >
            <BiX size={18} />
          </button>
        </div>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {!selectedCoin ? (
          <div className="text-center py-8">
            <p className="text-white/40 text-sm">Select a cryptocurrency to start backtesting</p>
          </div>
        ) : (
          <>
            <BacktestResults />
            <div className="border-t border-white/10 pt-4">
              <IndicatorPanel />
            </div>
            <div className="border-t border-white/10 pt-4">
              <ConditionsPanel />
            </div>
            <div className="border-t border-white/10 pt-4">
              <RiskManagementPanel />
            </div>
          </>
        )}
      </div>
    </div>
  );
};
