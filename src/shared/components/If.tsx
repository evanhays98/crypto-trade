import React from 'react';

export const If: React.FC<{ when: boolean; children: React.ReactNode }> = ({ when, children }) => {
  if (!when) return null;
  return <>{children}</>;
};