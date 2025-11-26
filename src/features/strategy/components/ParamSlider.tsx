import React from 'react';
import { cn } from '@/shared/utils/cn';

interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  disabled?: boolean;
  className?: string;
}

export const ParamSlider: React.FC<Props> = ({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  disabled = false,
  className,
}) => {
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <span className="text-xs text-white/60 w-20 shrink-0">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        disabled={disabled}
        className="flex-1 h-1.5 bg-slate-600 rounded-lg appearance-none cursor-pointer accent-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
      />
      <span className="text-xs text-white font-medium w-10 text-right">{value}</span>
    </div>
  );
};
