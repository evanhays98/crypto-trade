import React from 'react';
import classnames from 'classnames';
import { Icon, TIconLib } from '@/shared/components/Icon';

interface Props {
  bool: boolean;
  trueIcon?: {
    name: string;
    lib: TIconLib;
  };
  falseIcon?: {
    name: string;
    lib: TIconLib;
  };
  onChange: (val: boolean) => void;
}

export const ToggleSwitch: React.FC<Props> = ({ bool, trueIcon, falseIcon, onChange }) => {

  const iconTrue = trueIcon || { name: 'FaCheck', lib: 'fa' };
  const iconFalse = falseIcon || { name: 'FaTimes', lib: 'fa' };
  const iconClassNames = classnames('z-[1]');

  return (<div
    onClick={() => onChange(!bool)}
    className={classnames(
      'relative inline-flex items-center justify-between',
      'px-[6px] py-[6px] rounded-full bg-white',
      'shadow transition-colors hover:bg-main-20 cursor-pointer',
    )}
  >
    <Icon name={iconFalse.name} lib={iconFalse.lib}
          className={classnames(iconClassNames, bool ? '!text-main-200' : '!text-white')} />

    <div className='w-4' />

    <Icon name={iconTrue.name} lib={iconTrue.lib}
          className={classnames(iconClassNames, !bool ? '!text-main-200' : '!text-white')} />

    <div className='absolute inset-0 flex p-1 pointer-events-none'>
      <div
        className={classnames('h-full w-6 rounded-full bg-main-500 shadow transition-transform', bool && 'translate-x-9')} />
    </div>
  </div>);
};

export default ToggleSwitch;
