import React from 'react';
import { NavLink } from 'react-router-dom';
import { cn } from '@/shared/utils/cn';
import { BiLineChart, BiStore, BiSearch, BiPlayCircle, BiGridAlt } from 'react-icons/bi';

export const Header: React.FC = () => {
  return (
    <header className="flex-shrink-0 flex items-center gap-6 px-6 py-3 border-b border-white/10 bg-slate-900/50 backdrop-blur-sm">
      <h1 className="text-lg font-semibold text-white">Crypto Trader</h1>
      
      <nav className="flex items-center gap-1">
        <NavLink
          to="/"
          className={({ isActive }) =>
            cn(
              'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors',
              isActive
                ? 'bg-blue-500/20 text-blue-400'
                : 'text-white/60 hover:text-white hover:bg-white/5'
            )
          }
        >
          <BiLineChart size={18} />
          Chart
        </NavLink>
        
        <NavLink
          to="/signal-grid"
          className={({ isActive }) =>
            cn(
              'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors',
              isActive
                ? 'bg-blue-500/20 text-blue-400'
                : 'text-white/60 hover:text-white hover:bg-white/5'
            )
          }
        >
          <BiGridAlt size={18} />
          Signal Grid
        </NavLink>
        
        <NavLink
          to="/runner"
          className={({ isActive }) =>
            cn(
              'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors',
              isActive
                ? 'bg-blue-500/20 text-blue-400'
                : 'text-white/60 hover:text-white hover:bg-white/5'
            )
          }
        >
          <BiPlayCircle size={18} />
          Strategy Runner
        </NavLink>
        
        <NavLink
          to="/finder"
          className={({ isActive }) =>
            cn(
              'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors',
              isActive
                ? 'bg-blue-500/20 text-blue-400'
                : 'text-white/60 hover:text-white hover:bg-white/5'
            )
          }
        >
          <BiSearch size={18} />
          Strategy Finder
        </NavLink>
        
        <NavLink
          to="/marketplace"
          className={({ isActive }) =>
            cn(
              'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors',
              isActive
                ? 'bg-blue-500/20 text-blue-400'
                : 'text-white/60 hover:text-white hover:bg-white/5'
            )
          }
        >
          <BiStore size={18} />
          Marketplace
        </NavLink>
      </nav>
    </header>
  );
};
