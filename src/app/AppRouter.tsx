import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { Home } from '@/features/home/Home';
import { Marketplace } from '@/features/marketplace/Marketplace';
import { StrategyFinder } from '@/features/strategyFinder/StrategyFinder';
import { StrategyRunner } from '@/features/strategyRunner/StrategyRunner';
import { SignalGridStrategy } from '@/features/signalGridStrategy/SignalGridStrategy';
import { Header } from '@/shared/components/Header';
import { useSaveAppSettings } from '@/shared/globalStore/appSettings/useSaveAppSettings';

export const AppRouter = () => {
  useSaveAppSettings();

  return (
    <div className="h-dvh flex flex-col bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 overflow-hidden">
      <Header />
      <main className="flex-1 min-h-0 overflow-hidden">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/signal-grid" element={<SignalGridStrategy />} />
          <Route path="/marketplace" element={<Marketplace />} />
          <Route path="/finder" element={<StrategyFinder />} />
          <Route path="/runner" element={<StrategyRunner />} />
        </Routes>
      </main>
    </div>
  );
};
