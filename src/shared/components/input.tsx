import React, { FC, useEffect, useLayoutEffect, useRef, useState } from 'react';
import classnames from 'classnames';

export interface InputProps {
  className?: string;
  children?: React.ReactNode;
  autoResize?: boolean;
  readOnly?: boolean;
}

type Props = React.InputHTMLAttributes<
  HTMLInputElement | HTMLTextAreaElement
> &
  InputProps;

export const Input: FC<Props> =
  ({
     className,
     children,
     autoResize,
     readOnly,
     ...rest
   }) => {
    const [value, setValue] = useState(rest.value ?? '');
    const textAreaRef = useRef<HTMLTextAreaElement>(null);

    useLayoutEffect(() => {
      if (autoResize && textAreaRef.current) {
        const el = textAreaRef.current;
        el.style.height = 'auto';
        el.style.height = `${el.scrollHeight}px`;
      }
    }, [value, autoResize]);

    useEffect(() => {
      setValue(rest.value ?? '');
    }, [rest.value]);

    const handleChange = (
      e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => {
      rest.onChange?.(e);
      setValue(e.target.value);
    };

    const containerClasses = classnames(
      'relative flex items-center justify-between gap-4 w-fit rounded-md shadow-sm overflow-hidden',
      readOnly && 'bg-blue-100 text-gray-500 border border-blue-200 cursor-not-allowed opacity-80',
      className,
    );

    const fieldClasses =
      'flex-1 min-h-[30px] w-full bg-white outline-none border-none px-4 py-1.5 text-sm placeholder:font-normal  ' +
      (readOnly ? ' bg-transparent text-gray-500 cursor-not-allowed' : '');

    return (
      <div className={classnames(containerClasses)}>
        {autoResize ? (
          <textarea
            {...rest}
            ref={textAreaRef}
            value={value as string}
            onChange={handleChange}
            rows={1}
            className={classnames(fieldClasses, 'resize-none overflow-hidden leading-0')}
            readOnly={readOnly}
          />
        ) : (
          <input
            {...rest}
            // Do NOT force type="text"; preserve incoming type (e.g., password)
            value={value as string}
            onChange={handleChange}
            className={classnames(fieldClasses, 'leading-0')}
            readOnly={readOnly}
          />
        )}
        {children}
      </div>
    );
  };

export default Input;
