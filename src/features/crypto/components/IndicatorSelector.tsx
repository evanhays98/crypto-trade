import React, { useState, useRef, useEffect } from 'react';
import { cn } from '@/shared/utils/cn';
import { useIndicatorStore, useIndicatorStoreFn } from '@/features/crypto/store/indicatorStoreHooks';
import { 
  IndicatorType, 
  INDICATOR_DEFAULTS, 
  INDICATOR_COLORS,
  IndicatorConfig,
} from '@/features/crypto/services/indicators';
import { BiPlus, BiX, BiShow, BiHide, BiCog, BiTrash } from 'react-icons/bi';

interface Props {
  className?: string;
}

const INDICATOR_LIST: { type: IndicatorType; label: string; description: string }[] = [
  { type: 'sma', label: 'SMA', description: 'Simple Moving Average' },
  { type: 'ema', label: 'EMA', description: 'Exponential Moving Average' },
  { type: 'bollinger', label: 'Bollinger', description: 'Bollinger Bands' },
  { type: 'supertrend', label: 'Supertrend', description: 'Supertrend Indicator' },
  { type: 'rsi', label: 'RSI', description: 'Relative Strength Index' },
  { type: 'macd', label: 'MACD', description: 'MACD Oscillator' },
  { type: 'adx', label: 'ADX', description: 'Average Directional Index' },
  { type: 'volumeSma', label: 'Volume SMA', description: 'Volume vs Moving Average' },
];

// Individual indicator item with settings
const IndicatorItem: React.FC<{ indicator: IndicatorConfig }> = ({ indicator }) => {
  const { removeIndicator, updateIndicatorParams, updateIndicatorColor, toggleIndicatorVisibility } = useIndicatorStoreFn();
  const [showSettings, setShowSettings] = useState(false);
  const defaults = INDICATOR_DEFAULTS[indicator.type];

  return (
    <div className="bg-slate-700/30 rounded-lg overflow-hidden">
      <div className="flex items-center gap-2 px-2 py-1.5">
        {/* Color indicator */}
        <div 
          className="w-3 h-3 rounded-full flex-shrink-0"
          style={{ backgroundColor: indicator.color }}
        />
        
        {/* Label */}
        <span className="text-xs font-medium text-white flex-1 truncate">
          {defaults.label}
          <span className="text-white/40 ml-1">
            ({Object.values(indicator.params).join(', ')})
          </span>
        </span>
        
        {/* Actions */}
        <button
          type="button"
          onClick={() => toggleIndicatorVisibility(indicator.id)}
          className="p-1 text-white/40 hover:text-white transition-colors"
          title={indicator.visible ? 'Hide' : 'Show'}
        >
          {indicator.visible ? <BiShow size={14} /> : <BiHide size={14} />}
        </button>
        
        <button
          type="button"
          onClick={() => setShowSettings(!showSettings)}
          className={cn(
            'p-1 transition-colors',
            showSettings ? 'text-blue-400' : 'text-white/40 hover:text-white'
          )}
          title="Settings"
        >
          <BiCog size={14} />
        </button>
        
        <button
          type="button"
          onClick={() => removeIndicator(indicator.id)}
          className="p-1 text-white/40 hover:text-red-400 transition-colors"
          title="Remove"
        >
          <BiX size={14} />
        </button>
      </div>
      
      {/* Settings panel */}
      {showSettings && (
        <div className="px-2 pb-2 pt-1 border-t border-white/5 space-y-2">
          {/* Parameters */}
          {Object.entries(indicator.params).map(([key, value]) => (
            <div key={key} className="flex items-center gap-2">
              <label className="text-[10px] text-white/50 w-16 capitalize">{key}</label>
              <input
                type="number"
                value={value}
                onChange={(e) => updateIndicatorParams(indicator.id, { [key]: Number(e.target.value) })}
                className="flex-1 px-2 py-0.5 text-xs bg-slate-600/50 text-white rounded border border-white/10 focus:border-blue-500/50 outline-none"
                min={1}
              />
            </div>
          ))}
          
          {/* Color picker */}
          <div className="flex items-center gap-2">
            <label className="text-[10px] text-white/50 w-16">Color</label>
            <div className="flex gap-1 flex-wrap">
              {INDICATOR_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => updateIndicatorColor(indicator.id, color)}
                  className={cn(
                    'w-4 h-4 rounded-full transition-transform',
                    indicator.color === color && 'ring-2 ring-white ring-offset-1 ring-offset-slate-800'
                  )}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const IndicatorSelector: React.FC<Props> = ({ className }) => {
  const { indicators, isAddMenuOpen } = useIndicatorStore();
  const { addIndicator, setAddMenuOpen, clearAllIndicators } = useIndicatorStoreFn();
  const menuRef = useRef<HTMLDivElement>(null);

  // Close menu on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setAddMenuOpen(false);
      }
    };
    
    if (isAddMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isAddMenuOpen, setAddMenuOpen]);

  return (
    <div className={cn('flex flex-col gap-2', className)} ref={menuRef}>
      {/* Header with Add button */}
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-white/60">Indicators</span>
        <div className="flex items-center gap-1">
          {indicators.length > 0 && (
            <button
              type="button"
              onClick={clearAllIndicators}
              className="p-1 text-white/40 hover:text-red-400 transition-colors"
              title="Clear All"
            >
              <BiTrash size={14} />
            </button>
          )}
          <button
            type="button"
            onClick={() => setAddMenuOpen(!isAddMenuOpen)}
            className={cn(
              'p-1 rounded transition-colors',
              isAddMenuOpen ? 'bg-blue-500 text-white' : 'text-white/60 hover:text-white hover:bg-white/10'
            )}
            title="Add Indicator"
          >
            <BiPlus size={16} />
          </button>
        </div>
      </div>

      {/* Add indicator menu */}
      {isAddMenuOpen && (
        <div className="bg-slate-700/50 rounded-lg border border-white/10 overflow-hidden">
          {INDICATOR_LIST.map((item) => (
            <button
              key={item.type}
              type="button"
              onClick={() => addIndicator(item.type)}
              className="w-full flex items-center gap-2 px-3 py-2 hover:bg-white/5 transition-colors text-left"
            >
              <div 
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: INDICATOR_DEFAULTS[item.type].color }}
              />
              <div className="flex-1">
                <div className="text-xs font-medium text-white">{item.label}</div>
                <div className="text-[10px] text-white/40">{item.description}</div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Active indicators list */}
      {indicators.length > 0 && (
        <div className="space-y-1">
          {indicators.map((indicator) => (
            <IndicatorItem key={indicator.id} indicator={indicator} />
          ))}
        </div>
      )}
      
      {/* Empty state */}
      {indicators.length === 0 && !isAddMenuOpen && (
        <div className="text-[10px] text-white/30 text-center py-2">
          Click + to add indicators
        </div>
      )}
    </div>
  );
};
