import React from 'react';
import { CoinSelector, PriceChart } from '@/features/crypto/components';
import { TradingStrategyPanel } from '@/features/strategy/components/TradingStrategyPanel';

export const Home: React.FC = () => {
  return (
    <div className="h-dvh flex flex-col bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 overflow-hidden">
      <header className="flex-shrink-0 flex items-center justify-between px-6 py-3 border-b border-white/10">
        <h1 className="text-lg font-semibold text-white">Crypto Tracker</h1>
        <CoinSelector />
      </header>

      <main className="flex-1 min-h-0 p-6 flex gap-4">
        <PriceChart className="flex-1 min-w-0" />
        
        {/* Strategy Panel */}
        <div className="w-80 flex-shrink-0 bg-slate-800/50 rounded-xl border border-white/10 p-4 overflow-hidden">
          <TradingStrategyPanel className="h-full" />
        </div>
      </main>
    </div>
  );
};
