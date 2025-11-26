import React from 'react';
import { cn } from '@/shared/utils/cn';

interface DialogTitleProps {
  children: React.ReactNode;
  className?: string;
}

export const DialogTitle: React.FC<DialogTitleProps> = ({ children, className }) => (
  <div
    className={cn(
      'mt-2 mb-8 text-lg font-bold tracking-wide flex items-center gap-2 select-none',
      'bg-gradient-to-r from-blue-600 via-purple-500 to-pink-500 text-transparent bg-clip-text',
      className,
    )}
  >
    {children}
  </div>
);
