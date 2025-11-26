import { ReactNode } from 'react';

export type TSelectValue = string;

export interface TSelectOption<T = unknown> {
  value: TSelectValue;
  label: string | ReactNode;
  data?: T;
}