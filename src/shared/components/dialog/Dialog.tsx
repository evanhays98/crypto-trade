import { cn } from '@/shared/utils/cn';
import React, { useEffect, useRef } from 'react';
import ReactDOM from 'react-dom';
import { Button } from '../Button';
import { Icon } from '../Icon';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
  backdropClassName?: string;
  disableBackdropClick?: boolean;
  ariaLabelledBy?: string;
  ariaDescribedBy?: string;
}

export const Dialog: React.FC<DialogProps> = ({
  open,
  onClose,
  children,
  className,
  backdropClassName,
  disableBackdropClick = false,
  ariaLabelledBy,
  ariaDescribedBy,
}) => {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (open && dialogRef.current) {
      dialogRef.current.focus();
    }
  }, [open]);

  if (!open) return null;

  const dialogContent = (
    <div
      className={cn(
        'fixed inset-0 z-50 flex items-center justify-center',
        'bg-black/30 backdrop-blur-xs',
        backdropClassName,
      )}
      onClick={() => !disableBackdropClick && onClose()}
      aria-modal="true"
      role="dialog"
      aria-labelledby={ariaLabelledBy}
      aria-describedby={ariaDescribedBy}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className={cn(
          'relative bg-white/80 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/40 px-4 py-4',
          'w-full mx-4 p-0 flex flex-col outline-none animate-fadeIn',
          // Constrain height and enable scrolling when content is too tall
          'max-h-[90vh] overflow-auto',
          className,
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close button at top right */}
        <Button
          size="icon"
          variant="ghost"
          className="sticky top-2 right-2 self-end z-10"
          aria-label="Close dialog"
          onClick={onClose}
        >
          <Icon name="FaTimes" lib="fa" size={20} className="text-blue-900" />
        </Button>
        {children}
      </div>
    </div>
  );

  return ReactDOM.createPortal(dialogContent, document.body);
};
