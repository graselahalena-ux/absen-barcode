import { useState } from 'react';
import { getInitials } from '../lib/store';

interface Props {
  src?: string;
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

export function Avatar({ src, name, size = 'md', className = '' }: Props) {
  const [failed, setFailed] = useState(false);

  const sizeCls = {
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-xs',
    lg: 'w-14 h-14 text-base',
    xl: 'w-20 h-20 text-xl',
  }[size];

  if (!src || failed) {
    return (
      <div
        className={`${sizeCls} rounded-full bg-slate-900 text-sky-100 font-semibold flex items-center justify-center shrink-0 select-none ${className}`}
        aria-label={name}
      >
        {getInitials(name)}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${sizeCls} rounded-full object-cover object-top bg-slate-200 shrink-0 ${className}`}
    />
  );
}
