import React from 'react';
import classnames from 'classnames';

interface Props {
  label?: string | React.ReactNode;
  position?: 'bottom' | 'right' | 'left';
  children?: React.ReactNode;
  className?: string;
}

export const LabelContainer: React.FC<Props> = ({ label, position = 'bottom', children, className }) => {
  const labelIsString = typeof label === 'string';
  return (
    <div className={classnames('flex flex-wrap flex-col gap-1', {
      'flex-row items-center gap-2': position === 'right',
      'flex-row-reverse items-center justify-end gap-2': position === 'left',
    }, className)}>
      {label && labelIsString &&
        <p className='text-sm font-bold text-main-800'>{label}</p>}
      {label && !labelIsString && label}
      {children}
    </div>
  );
};