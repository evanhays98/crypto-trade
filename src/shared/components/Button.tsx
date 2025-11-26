import React from 'react';
import { cn } from '@/shared/utils/cn';

export type ButtonColor = 'primary' | 'success' | 'danger' | 'warning' | 'info' | 'light' | 'dark';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon' | 'iconSm';
export type ButtonVariant = 'solid' | 'outline' | 'ghost';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  color?: ButtonColor;
  size?: ButtonSize;
  variant?: ButtonVariant;
  className?: string;
}

const colorClasses: Record<ButtonColor, { solid: string; outline: string; ghost: string; text: string }> = {
  primary: {
    solid: 'bg-gradient-to-br from-blue-500 to-purple-500 text-white hover:from-blue-600 hover:to-purple-600',
    outline: 'border-2 border-blue-500 text-blue-600 bg-transparent hover:bg-gradient-to-br hover:from-blue-50 hover:to-purple-50',
    ghost: 'bg-gradient-to-br from-blue-100/50 to-purple-200/50 text-blue-700 hover:bg-gradient-to-br hover:from-blue-100 hover:to-purple-200',
    text: 'text-white',
  },
  success: {
    solid: 'bg-gradient-to-br from-green-500 to-emerald-500 text-white hover:from-green-600 hover:to-emerald-600',
    outline: 'border-2 border-green-500 text-green-600 bg-transparent hover:bg-gradient-to-br hover:from-green-50 hover:to-emerald-50',
    ghost: 'bg-gradient-to-br from-green-100/50 to-emerald-200/50 text-green-700 hover:bg-gradient-to-br hover:from-green-100 hover:to-emerald-200',
    text: 'text-white',
  },
  danger: {
    solid: 'bg-gradient-to-br from-red-500 to-pink-500 text-white hover:from-red-600 hover:to-pink-600',
    outline: 'border-2 border-red-500 text-red-600 bg-transparent hover:bg-gradient-to-br hover:from-red-50 hover:to-pink-50',
    ghost: 'bg-gradient-to-br from-red-100/50 to-pink-200/50 text-red-700 hover:bg-gradient-to-br hover:from-red-100 hover:to-pink-200',
    text: 'text-white',
  },
  warning: {
    solid: 'bg-gradient-to-br from-yellow-400 to-orange-400 text-yellow-900 hover:from-yellow-500 hover:to-orange-500',
    outline: 'border-2 border-yellow-400 text-yellow-700 bg-transparent hover:bg-gradient-to-br hover:from-yellow-50 hover:to-orange-50',
    ghost: 'bg-gradient-to-br from-yellow-100/50 to-orange-200/50 text-yellow-700 hover:bg-gradient-to-br hover:from-yellow-100 hover:to-orange-200',
    text: 'text-yellow-900',
  },
  info: {
    solid: 'bg-gradient-to-br from-cyan-500 to-blue-400 text-white hover:from-cyan-600 hover:to-blue-500',
    outline: 'border-2 border-cyan-500 text-cyan-600 bg-transparent hover:bg-gradient-to-br hover:from-cyan-50 hover:to-blue-50',
    ghost: 'bg-gradient-to-br from-cyan-100/50 to-blue-200/50 text-cyan-700 hover:bg-gradient-to-br hover:from-cyan-100 hover:to-blue-200',
    text: 'text-white',
  },
  light: {
    solid: 'bg-gradient-to-br from-gray-100 to-gray-300 text-gray-700 hover:from-gray-200 hover:to-gray-400',
    outline: 'border-2 border-gray-300 text-gray-700 bg-transparent hover:bg-gradient-to-br hover:from-gray-50 hover:to-gray-200',
    ghost: 'bg-gradient-to-br from-gray-100/50 to-gray-300/50 text-gray-700 hover:bg-gradient-to-br hover:from-gray-100 hover:to-gray-300',
    text: 'text-gray-700',
  },
  dark: {
    solid: 'bg-gradient-to-br from-gray-700 to-gray-900 text-white hover:from-gray-800 hover:to-gray-950',
    outline: 'border-2 border-gray-700 text-gray-800 bg-transparent hover:bg-gradient-to-br hover:from-gray-700/10 hover:to-gray-900/10',
    ghost: 'bg-gradient-to-br from-gray-700/50 to-gray-900/50 text-gray-800 hover:bg-gradient-to-br hover:from-gray-700 hover:to-gray-900',
    text: 'text-white',
  },
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-[13px]',
  md: 'px-4 py-2 text-base',
  lg: 'px-6 py-3 text-lg',
  icon: 'w-9 h-9 p-0 flex items-center justify-center rounded-full',
  iconSm: 'w-7 h-7 p-0 flex items-center justify-center rounded-full',
};

const baseButtonClass = [
  'rounded-full',
  'shadow-lg',
  'transition-colors',
  'duration-150',
  'disabled:opacity-60',
  'disabled:cursor-not-allowed',
  'inline-flex',
  'items-center',
  'justify-center',
  'font-semibold',
  'cursor-pointer',
  'flex items-center gap-3',
  'border-2 border-transparent',
];

const Button: React.FC<ButtonProps> =
  ({
     color = 'primary',
     size = 'md',
     variant = 'solid',
     className = '',
     children,
     ...props
   }) => {
    return (
      <button
        className={cn(
          baseButtonClass,
          'transition-all font-semibold',
          colorClasses[color][variant],
          sizeClasses[size],
          className,
        )}
        {...props}
      >
        {children}
      </button>
    );
  };

export { Button };
