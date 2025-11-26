import React from 'react';
import { cn } from '@/shared/utils/cn';

interface DialogActionsProps {
  children: React.ReactNode;
  className?: string;
}

export const DialogActions: React.FC<DialogActionsProps> = ({ children, className }) => (
  <div className={cn('flex gap-3 justify-end', className)}>
    {children}
  </div>
);
