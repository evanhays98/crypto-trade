import React from 'react';
import { getIn, useFormikContext } from 'formik';

interface FieldErrorProps {
  name: string | string[];
  className?: string;
}

export const FieldError: React.FC<FieldErrorProps> = ({ name, className }) => {
  const { errors, touched } = useFormikContext<any>();
  const error = getIn(errors, name);
  const isTouched = getIn(touched, name);
  if (!error || (typeof isTouched === 'boolean' && !isTouched)) return null;
  return (
    <p
      className={className || 'text-xs !text-danger-600'}>
      {typeof error === 'string' ? error : Array.isArray(error) ? error.join(', ') : null}
    </p>
  );
};
