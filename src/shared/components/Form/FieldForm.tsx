import React, { useMemo } from 'react';
import { useField } from 'formik';
import { cn } from '@/shared/utils/cn';
import { LabelContainer } from '../LabelContainer';
import { If } from '@/shared/components/If';


export interface FieldProps {
  name: string;
  label?: string | React.ReactNode;
  labelPosition?: 'bottom' | 'right' | 'left';
  className?: string;
  children: React.ReactElement;
}

export const FieldForm: React.FC<FieldProps> =
  ({
     name,
     label,
     labelPosition = 'bottom',
     children,
     className,
   }) => {
    const [field, meta] = useField(name);
    const errorMessage = useMemo(() => {
      const hasError = meta.touched && meta.error;
      if (Array.isArray(meta.error) && hasError) return meta.error.join(', ');
      return hasError ? meta.error : '';
    }, [meta.error, meta.touched]);


    const childElement = React.isValidElement(children)
      ? React.cloneElement(children as React.ReactElement<any>, {
        id: name,
        onBlur: field.onBlur,
      } as any)
      : children;

    return (
      <LabelContainer
        label={label}
        position={labelPosition}
        className={cn('w-full mb-2', className)}
      >
        {childElement}
        <If when={!!errorMessage}>
          <p className='text-xs !text-danger-600 text-pretty'>{errorMessage}</p>
        </If>
      </LabelContainer>
    );
  };
