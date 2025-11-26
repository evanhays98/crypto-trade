import React from 'react';
import { cn } from '@/shared/utils/cn';

type CheckBoxProps = {
  checked: boolean;
  onChange: (val: boolean) => void;
  label?: React.ReactNode;
  className?: string;
  disabled?: boolean;
};

export const CheckBox: React.FC<CheckBoxProps> = ({
  checked,
  onChange,
  label,
  className,
  disabled,
}) => {
  return (
    <button
      type="button"
      onClick={() => !disabled && onChange(!checked)}
      className={cn(
        'inline-flex items-center gap-2 select-none cursor-pointer',
        disabled && 'opacity-60 cursor-not-allowed',
        className,
      )}
      role="checkbox"
      aria-checked={checked}
      aria-label={typeof label === 'string' ? label : 'checkbox'}
    >
      <span
        className={cn(
          'w-5 h-5 rounded-md border-2 flex items-center justify-center transition-colors',
          checked
            ? 'bg-gradient-to-br from-blue-500 to-purple-500 border-blue-500'
            : 'bg-white/90 border-blue-300',
        )}
      >
        {checked && (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="white"
            strokeWidth={3}
            className="w-3.5 h-3.5"
          >
            <path d="M20 6L9 17l-5-5" />
          </svg>
        )}
      </span>
      {label && <span className={cn('text-sm text-blue-900')}>{label}</span>}
    </button>
  );
};

export default CheckBox;
