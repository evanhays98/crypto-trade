import React from 'react';
import { cn } from '@/shared/utils/cn';

interface DialogContentProps {
  children: React.ReactNode;
  className?: string;
}

export const DialogContent: React.FC<DialogContentProps> = ({ children, className }) => (
  <div className={cn('text-blue-900 text-base', className)}>
    {children}
  </div>
);
