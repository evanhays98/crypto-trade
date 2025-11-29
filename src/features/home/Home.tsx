import React from 'react';
import { CoinSelector, PriceChart } from '@/features/crypto/components';
import { TradingStrategyPanel } from '@/features/strategy/components/TradingStrategyPanel';

export const Home: React.FC = () => {
  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="flex-shrink-0 flex items-center justify-end px-6 py-2 border-b border-white/5">
        <CoinSelector />
      </div>

      <div className="flex-1 min-h-0 p-6 flex gap-4">
        <PriceChart className="flex-1 min-w-0" />
        
        {/* Strategy Panel */}
        <div className="w-80 flex-shrink-0 bg-slate-800/50 rounded-xl border border-white/10 p-4 overflow-hidden">
          <TradingStrategyPanel className="h-full" />
        </div>
      </div>
    </div>
  );
};
