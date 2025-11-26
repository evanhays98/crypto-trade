import React, { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import classnames from 'classnames';
import { TSelectOption, TSelectValue } from './types';
import { Icon } from '../Icon';
import { If } from '../If';
import { useAvailablePlacement } from '@/shared/utils/useAvailablePlacement';

interface Props<T, O extends boolean = false> {
  options: TSelectOption<T>[];
  title?: string;
  isOptional?: O;

  setSelected: O extends true
    ? (option?: TSelectOption<T> | undefined) => void
    : (option: TSelectOption<T>) => void;
  selected: O extends true
    ? TSelectValue | undefined
    : TSelectValue;

  className?: string;
  parentPortal?: HTMLElement | string | null;
}

export const Select =
  <T, O extends boolean = false>(
    {
      options,
      title = 'Select',
      selected,
      setSelected,
      className,
      parentPortal,
      isOptional,
    }: Props<T, O>) => {
    const [open, setOpen] = useState(false);

    const dropdownRef = useRef<HTMLDivElement | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const placement = useAvailablePlacement(
      dropdownRef,
      containerRef.current?.parentElement,
      parentPortal ?? document.body,
    );

    const optionMap = useMemo(
      () =>
        options.reduce<Record<TSelectValue, string | ReactNode>>(
          (acc, { value, label }) => ({ ...acc, [value]: label }),
          {},
        ),
      [options],
    );

    const getLabel = useCallback(
      (val: TSelectValue | undefined) =>
        val === undefined ? title : optionMap[val] ?? title,
      [optionMap, title],
    );

    useEffect(() => {
      const handler = (e: MouseEvent) => {
        if (
          containerRef.current &&
          !containerRef.current.contains(e.target as Node)
        )
          setOpen(false);
      };
      document.addEventListener('click', handler);
      return () => document.removeEventListener('click', handler);
    }, []);

    useEffect(() => {
      const el = dropdownRef.current;
      if (!el) return;

      const onWheel = (e: WheelEvent) => {
        const { scrollTop, scrollHeight, clientHeight } = el;
        const atTop = scrollTop === 0;
        const atBottom = scrollTop + clientHeight >= scrollHeight;
        if ((e.deltaY < 0 && atTop) || (e.deltaY > 0 && atBottom))
          e.preventDefault();
      };

      el.addEventListener('wheel', onWheel, { passive: false });
      return () => el.removeEventListener('wheel', onWheel);
    }, []);

    const base =
      'flex items-center justify-between min-h-[30px] min-w-[140px] w-fit ' +
      'rounded-md bg-white shadow-md px-4 py-1.5 px-1 relative';
    const arrowClass = classnames(
      'transition-transform',
      open && 'rotate-90',
    );

    const dropdownBase =
      'absolute left-0 right-0 flex flex-col ' +
      'overflow-y-auto transition-all duration-200 z-[505] opacity-0 max-h-0';
    const dropdownOpen = 'opacity-100 max-h-96';
    const dropdownPlacement = placement.top && !placement.bottom
      ? 'bottom-full mb-0'
      : 'top-full mt-0';
    const dropDownContainer = 'bg-white rounded-md  overflow-hidden border border-blue-100/50 my-1';

    return (
      <div
        ref={containerRef}
        className={classnames(base, className)}
        onClick={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
      >
        <span className={classnames('text-sm ', !selected && '!text-gray-500')}>{getLabel(selected)}</span>

        <Icon name='FaChevronRight' lib='fa' size={12} className={arrowClass} />

        <div
          ref={dropdownRef}
          className={classnames(
            dropdownBase,
            dropdownPlacement,
            open && dropdownOpen,
          )}
          onMouseLeave={() => setOpen(false)}
        >
          <div className={classnames(dropDownContainer)}>
            <If when={!!isOptional && !!selected}>
              <div
                className='flex items-center gap-2 px-3 py-1.5 cursor-pointer bg-white hover:bg-warning-50 text-sm justify-between !text-warning-700'
                onClick={() => {
                  if (!isOptional) return;
                  // @ts-ignore
                  setSelected(undefined);
                  setOpen(false);
                }}
              >
                remove
                <Icon size='sm' name='faClose' lib='fa' />
              </div>
            </If>
            {options.map((option) => (
              <div
                key={option.value}
                className='px-3 py-1.5 cursor-pointer text-sm hover:bg-blue-100'
                onClick={() => {
                  setSelected(option);
                  setOpen(false);
                }}
              >
                {option.label}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

export default Select;
