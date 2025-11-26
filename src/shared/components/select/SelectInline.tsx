import React from 'react';
import classnames from 'classnames';
import { Button } from '@/shared/components/Button';
import { TSelectOption } from '@/shared/components/select/types';

interface Props<T> {
  options: TSelectOption<T>[];
  selected?: string;
  setSelected: (opt: TSelectOption<T>) => void;
  classNameButton?: string;
  className?: string;
}

export const SelectInline =
  <T, >({
          options,
          selected,
          setSelected,
          classNameButton,
          className,
        }: Props<T>) => {

    return (
      <div
        className={classnames(
          'flex flex-row items-center gap-2 transition-all w-fit ',
          className,
        )}
      >

        {options.map((option) => (
          <Button
            key={option.value}
            size='sm'
            variant={selected === option.value ? 'solid' : 'ghost'}
            className={classnames('rounded-md', classNameButton, selected === option.value && 'cursor-default pointer-events-none')}
            onClick={() => {
              setSelected(option);
            }}
          >
            {option.label}
          </Button>
        ))}
      </div>
    );
  };

export default SelectInline;
