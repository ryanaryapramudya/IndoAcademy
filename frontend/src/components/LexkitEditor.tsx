'use client';

import React from 'react';
import { DefaultTemplate } from './lexkit/DefaultTemplate';

interface LexkitEditorProps {
  value: string;
  onChange: (html: string) => void;
  className?: string;
  placeholder?: string;
}

export default function LexkitEditor({ value, onChange, className, placeholder }: LexkitEditorProps) {
  return <DefaultTemplate value={value} onChange={onChange} className={className} placeholder={placeholder} />;
}

export { DefaultTemplate };
