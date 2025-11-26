import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useVisibility } from '@/shared/utils/useVisibility';
import { cn } from '@/shared/utils/cn';

interface Props {
  children?: React.ReactNode;
  hiddenClassName?: string;
}

type divProps = React.HTMLAttributes<HTMLDivElement>;


export const HiddenVisible: React.FC<Props & divProps> = ({ children, hiddenClassName, className, ...rest }) => {
  const [ref, isVisible] = useVisibility<HTMLDivElement>();

  const contentRef = useRef<HTMLDivElement>(null);
  const [lastHeight, setLastHeight] = useState<number>(0);

  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const h = entry.contentRect.height;
        // Store the latest non-zero height
        if (h >= 0) setLastHeight(h);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [isVisible]);

  const hiddenStyle = useMemo<React.CSSProperties>(() => ({ height: lastHeight || 0 }), [lastHeight]);

  if (!isVisible) {
    return (
      <div ref={ref} {...rest} className={cn(hiddenClassName, className)}
           style={{ ...(rest.style || {}), ...hiddenStyle }} />
    );
  }

  return (
    <div ref={ref} {...rest} className={className}>
      <div ref={contentRef}>{children}</div>
    </div>
  );
};
