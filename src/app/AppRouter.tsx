import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { Home } from '@/features/home/Home';
import { useSaveAppSettings } from '@/shared/globalStore/appSettings/useSaveAppSettings';

export const AppRouter = () => {
  useSaveAppSettings();

  return (
    <Routes>
      <Route path="/" element={<Home />} />
    </Routes>
  );
};
