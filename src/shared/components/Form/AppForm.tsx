import React, { useEffect } from 'react';
import { Form, FormikContextType, FormikProvider } from 'formik';
import classnames from 'classnames';
import { Button, ButtonColor } from '../Button';
import { If } from '../If';

export interface CustomFormProps<Values extends Record<string, unknown>> {
  formik: FormikContextType<Values>;
  children: React.ReactNode;
  onCancel?: () => void;
  submitLabel?: string;
  buttonColor?: ButtonColor;
  className?: string;
}

export const AppForm = <Values extends Record<string, unknown>>(
  { formik, children, onCancel, submitLabel = 'Save', buttonColor, className }: CustomFormProps<Values>,
) => {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCancel?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onCancel]);

  return (
    <FormikProvider value={formik}>
      <Form className={classnames('flex flex-col gap-4', className)}>
        {children}
        <div className='flex justify-end gap-4 mt-6'>
          <If when={!!onCancel}>
            <Button type='button' color={buttonColor} onClick={onCancel} variant='ghost'>
              Cancel
            </Button>
          </If>
          <Button type='submit' color={buttonColor}>{submitLabel}</Button>
        </div>
      </Form>
    </FormikProvider>
  );
};
