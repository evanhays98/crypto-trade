import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
  className?: string;
  style?: React.CSSProperties;
  wheelScale?: number;
  lineHeightPx?: number;
  enableGentleWheel?: boolean;
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const getDeltaPx = (e: WheelEvent, lineHeightPx?: number) => {
  if (e.deltaMode === 1) {
    return (lineHeightPx ?? 20) * e.deltaY; // "lines" → px
  }
  return e.deltaY; // pixels
};

const quantizeToLine = (px: number, lineHeightPx?: number) =>
  lineHeightPx ? Math.round(px / lineHeightPx) * lineHeightPx : px;

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  (
    {
      className = '',
      style,
      wheelScale = 0.25,
      lineHeightPx,
      enableGentleWheel = true,
      ...props
    },
    forwardedRef,
  ) => {
    const innerRef = useRef<HTMLTextAreaElement>(null);

    useImperativeHandle(forwardedRef, () => innerRef.current as HTMLTextAreaElement, []);

    useEffect(() => {
      if (!enableGentleWheel || !innerRef.current) return;

      const el = innerRef.current;

      const handleWheel = (e: WheelEvent) => {
        e.preventDefault(); // now allowed because passive: false

        const rawPx = getDeltaPx(e, lineHeightPx);
        const scaledPx = rawPx * wheelScale;
        const snappedPx = quantizeToLine(scaledPx, lineHeightPx);

        const nextTop = clamp(
          el.scrollTop + snappedPx,
          0,
          el.scrollHeight - el.clientHeight,
        );

        el.scrollTop = nextTop;
      };

      el.addEventListener('wheel', handleWheel, { passive: false });
      return () => el.removeEventListener('wheel', handleWheel);
    }, [enableGentleWheel, lineHeightPx, wheelScale]);

    return (
      <textarea
        ref={innerRef}
        className={`w-full p-3 rounded-xl resize-none focus:outline-none min-h-[48px] bg-white/90 shadow transition-all duration-200 text-base ${className}`}
        style={style}
        {...props}
      />
    );
  },
);

Textarea.displayName = 'Textarea';
