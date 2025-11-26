import React from 'react';
import { cn } from '@/shared/utils/cn';
import { useStrategyStore, useStrategyStoreFn } from '@/features/strategy/store/strategyStoreHooks';
import { ParamSlider } from './ParamSlider';

interface Props {
  className?: string;
}

export const RiskManagementPanel: React.FC<Props> = ({ className }) => {
  const { strategy, backtestConfig } = useStrategyStore();
  const { setRiskManagement, setBacktestConfig } = useStrategyStoreFn();
  const { riskManagement } = strategy;

  return (
    <div className={cn('space-y-4', className)}>
      <h3 className="text-xs font-semibold text-white/40 uppercase tracking-wider">Risk Management</h3>

      {/* Stop Loss */}
      <div className="space-y-2">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={riskManagement.stopLossPercent !== null}
            onChange={(e) =>
              setRiskManagement({ stopLossPercent: e.target.checked ? 5 : null })
            }
            className="w-4 h-4 rounded bg-slate-600 border-slate-500 text-red-500"
          />
          <span className="text-sm text-white/80">Stop Loss</span>
        </label>
        {riskManagement.stopLossPercent !== null && (
          <ParamSlider
            label="Loss %"
            value={riskManagement.stopLossPercent}
            min={1}
            max={20}
            step={0.5}
            onChange={(v) => setRiskManagement({ stopLossPercent: v })}
          />
        )}
      </div>

      {/* Take Profit */}
      <div className="space-y-2">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={riskManagement.takeProfitPercent !== null}
            onChange={(e) =>
              setRiskManagement({ takeProfitPercent: e.target.checked ? 10 : null })
            }
            className="w-4 h-4 rounded bg-slate-600 border-slate-500 text-green-500"
          />
          <span className="text-sm text-white/80">Take Profit</span>
        </label>
        {riskManagement.takeProfitPercent !== null && (
          <ParamSlider
            label="Profit %"
            value={riskManagement.takeProfitPercent}
            min={1}
            max={50}
            step={1}
            onChange={(v) => setRiskManagement({ takeProfitPercent: v })}
          />
        )}
      </div>

      {/* Trailing Stop */}
      <div className="space-y-2">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={riskManagement.trailingStopPercent !== null}
            onChange={(e) =>
              setRiskManagement({ trailingStopPercent: e.target.checked ? 3 : null })
            }
            className="w-4 h-4 rounded bg-slate-600 border-slate-500 text-yellow-500"
          />
          <span className="text-sm text-white/80">Trailing Stop</span>
        </label>
        {riskManagement.trailingStopPercent !== null && (
          <ParamSlider
            label="Trail %"
            value={riskManagement.trailingStopPercent}
            min={1}
            max={10}
            step={0.5}
            onChange={(v) => setRiskManagement({ trailingStopPercent: v })}
          />
        )}
      </div>

      {/* Position Size */}
      <div className="pt-2 border-t border-white/10">
        <ParamSlider
          label="Position Size"
          value={riskManagement.positionSizePercent}
          min={10}
          max={100}
          step={10}
          onChange={(v) => setRiskManagement({ positionSizePercent: v })}
        />
      </div>

      {/* Backtest Config */}
      <div className="pt-2 border-t border-white/10 space-y-3">
        <h4 className="text-xs font-semibold text-white/40 uppercase tracking-wider">Backtest Settings</h4>
        
        <div className="flex items-center gap-2">
          <span className="text-xs text-white/60 w-20">Initial $</span>
          <input
            type="number"
            value={backtestConfig.initialCapital}
            onChange={(e) => setBacktestConfig({ initialCapital: Number(e.target.value) })}
            className="flex-1 px-2 py-1 text-sm bg-slate-700 text-white rounded border border-slate-600 focus:border-blue-500 outline-none"
          />
        </div>

        <ParamSlider
          label="Fee %"
          value={backtestConfig.tradingFeePercent}
          min={0}
          max={1}
          step={0.05}
          onChange={(v) => setBacktestConfig({ tradingFeePercent: v })}
        />
      </div>
    </div>
  );
};
