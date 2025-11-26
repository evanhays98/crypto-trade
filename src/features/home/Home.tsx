import React from 'react';
import { CoinSelector, PriceChart } from '@/features/crypto/components';
import { StrategyPanel } from '@/features/strategy/components/StrategyPanel';
import { useStrategyStore, useStrategyStoreFn } from '@/features/strategy/store/strategyStoreHooks';
import { BiBarChartAlt2 } from 'react-icons/bi';

export const Home: React.FC = () => {
  const { isPanelOpen } = useStrategyStore();
  const { setPanelOpen } = useStrategyStoreFn();

  return (
    <div className="h-dvh flex flex-col bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 overflow-hidden">
      <header className="flex-shrink-0 flex items-center justify-between px-6 py-3 border-b border-white/10">
        <h1 className="text-lg font-semibold text-white">Crypto Tracker</h1>
        <div className="flex items-center gap-3">
          <CoinSelector />
          {!isPanelOpen && (
            <button
              type="button"
              onClick={() => setPanelOpen(true)}
              className="p-2 text-white/60 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
              title="Open Strategy Panel"
            >
              <BiBarChartAlt2 size={20} />
            </button>
          )}
        </div>
      </header>

      <div className="flex-1 min-h-0 flex">
        <main className="flex-1 min-h-0 p-6 flex flex-col">
          <PriceChart className="flex-1 min-h-0" />
        </main>
        <StrategyPanel />
      </div>
    </div>
  );
};
