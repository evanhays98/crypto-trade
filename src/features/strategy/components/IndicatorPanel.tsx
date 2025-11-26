import React from 'react';
import { cn } from '@/shared/utils/cn';
import { useStrategyStore, useStrategyStoreFn } from '@/features/strategy/store/strategyStoreHooks';
import { IndicatorType } from '@/features/strategy/types/strategy';
import { ParamSlider } from './ParamSlider';

const INDICATOR_LABELS: Record<IndicatorType, string> = {
  RSI: 'RSI',
  MACD: 'MACD',
  SMA: 'SMA',
  EMA: 'EMA',
  BollingerBands: 'Bollinger',
  Stochastic: 'Stochastic',
  ATR: 'ATR',
};

interface Props {
  className?: string;
}

export const IndicatorPanel: React.FC<Props> = ({ className }) => {
  const { strategy } = useStrategyStore();
  const { toggleIndicator, updateIndicatorParams } = useStrategyStoreFn();

  return (
    <div className={cn('space-y-3', className)}>
      <h3 className="text-xs font-semibold text-white/40 uppercase tracking-wider">Indicators</h3>
      
      {strategy.indicators.map((indicator) => (
        <div
          key={indicator.type}
          className={cn(
            'p-3 rounded-lg border transition-colors',
            indicator.enabled
              ? 'bg-slate-700/50 border-blue-500/30'
              : 'bg-slate-800/30 border-white/5'
          )}
        >
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={indicator.enabled}
              onChange={() => toggleIndicator(indicator.type)}
              className="w-4 h-4 rounded bg-slate-600 border-slate-500 text-blue-500 focus:ring-blue-500/50"
            />
            <span className={cn('text-sm font-medium', indicator.enabled ? 'text-white' : 'text-white/50')}>
              {INDICATOR_LABELS[indicator.type]}
            </span>
          </label>

          {indicator.enabled && (
            <div className="mt-3 space-y-2">
              {indicator.type === 'RSI' && (
                <ParamSlider
                  label="Period"
                  value={(indicator.params as any).period}
                  min={7}
                  max={21}
                  onChange={(v) => updateIndicatorParams('RSI', { period: v })}
                />
              )}

              {indicator.type === 'MACD' && (
                <>
                  <ParamSlider
                    label="Fast"
                    value={(indicator.params as any).fastPeriod}
                    min={5}
                    max={20}
                    onChange={(v) => updateIndicatorParams('MACD', { fastPeriod: v })}
                  />
                  <ParamSlider
                    label="Slow"
                    value={(indicator.params as any).slowPeriod}
                    min={15}
                    max={40}
                    onChange={(v) => updateIndicatorParams('MACD', { slowPeriod: v })}
                  />
                  <ParamSlider
                    label="Signal"
                    value={(indicator.params as any).signalPeriod}
                    min={5}
                    max={15}
                    onChange={(v) => updateIndicatorParams('MACD', { signalPeriod: v })}
                  />
                </>
              )}

              {indicator.type === 'SMA' && (
                <ParamSlider
                  label="Period"
                  value={(indicator.params as any).period}
                  min={10}
                  max={200}
                  step={5}
                  onChange={(v) => updateIndicatorParams('SMA', { period: v })}
                />
              )}

              {indicator.type === 'EMA' && (
                <ParamSlider
                  label="Period"
                  value={(indicator.params as any).period}
                  min={10}
                  max={200}
                  step={5}
                  onChange={(v) => updateIndicatorParams('EMA', { period: v })}
                />
              )}

              {indicator.type === 'BollingerBands' && (
                <>
                  <ParamSlider
                    label="Period"
                    value={(indicator.params as any).period}
                    min={10}
                    max={50}
                    onChange={(v) => updateIndicatorParams('BollingerBands', { period: v })}
                  />
                  <ParamSlider
                    label="Std Dev"
                    value={(indicator.params as any).stdDev}
                    min={1}
                    max={4}
                    step={0.5}
                    onChange={(v) => updateIndicatorParams('BollingerBands', { stdDev: v })}
                  />
                </>
              )}

              {indicator.type === 'Stochastic' && (
                <>
                  <ParamSlider
                    label="K Period"
                    value={(indicator.params as any).kPeriod}
                    min={5}
                    max={21}
                    onChange={(v) => updateIndicatorParams('Stochastic', { kPeriod: v })}
                  />
                  <ParamSlider
                    label="D Period"
                    value={(indicator.params as any).dPeriod}
                    min={1}
                    max={10}
                    onChange={(v) => updateIndicatorParams('Stochastic', { dPeriod: v })}
                  />
                </>
              )}

              {indicator.type === 'ATR' && (
                <ParamSlider
                  label="Period"
                  value={(indicator.params as any).period}
                  min={7}
                  max={21}
                  onChange={(v) => updateIndicatorParams('ATR', { period: v })}
                />
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};
