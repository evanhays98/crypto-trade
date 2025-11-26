import React, { useMemo, useState } from 'react';
import { cn } from '@/shared/utils/cn';
import { Button } from './Button';
import { Icon } from './Icon';

type WebFrameProps = {
  webUrl: string;
  title?: string;
  className?: string;
};

export default function WebFrame({ webUrl, title = 'Embedded Page', className }: WebFrameProps) {
  const [reloadSeed, setReloadSeed] = useState(0);

  const src = useMemo(() => {
    const url = new URL(webUrl, window.location.origin);
    url.searchParams.set('_r', String(reloadSeed));
    return url.toString();
  }, [webUrl, reloadSeed]);

  return (
    <div className='w-full h-full flex-1 flex flex-col items-center justify-center rounded-xs overflow-hidden border-2 border-white/30 bg-gradient-to-br from-blue-500 to-purple-500'>
      <div className='relative bg-white h-full w-full'>
        <div className='absolute top-2 left-2 z-10 flex'>
          <Button size='iconSm' variant='ghost' onClick={() => setReloadSeed(s => s + 1)} title='Refresh page'>
            <Icon name='FaSync' lib='fa' size={14} className='text-blue-700' />
          </Button>
        </div>
        <iframe src={src} title={title} className={cn('w-full h-full', className)} style={{ border: 'none' }} />
      </div>
    </div>
  );
}
