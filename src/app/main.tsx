import React from 'react';
import { createRoot } from 'react-dom/client';
import App from '@/app/App';
import '@/input.css';
import '@/styles/index.scss';

createRoot(document.getElementById('root')!).render(<App />);
