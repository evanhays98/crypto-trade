import React from 'react';
import { CoinSelector, PriceChart } from '@/features/crypto/components';

export const Home: React.FC = () => {
  return (
    <div className="min-h-dvh h-dvh flex flex-col bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      <header className="flex items-center justify-between px-6 py-3 border-b border-white/10">
        <h1 className="text-lg font-semibold text-white">Crypto Tracker</h1>
        <CoinSelector />
      </header>

      <main className="flex-1 p-6 overflow-hidden  flex flex-col">
        <PriceChart className="flex-1" />
      </main>
    </div>
  );
};
