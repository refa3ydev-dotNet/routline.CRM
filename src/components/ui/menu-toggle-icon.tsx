'use client'

import { cn } from '@/lib/utils'

type MenuToggleIconProps = {
  open: boolean;
  className?: string;
  duration?: number;
};

export function MenuToggleIcon({ open, className, duration = 300 }: MenuToggleIconProps) {
  const line =
    'absolute left-0 top-1/2 block h-0.5 w-full -translate-y-1/2 rounded-full bg-current transition-transform ease-out';

  return (
    <span className={cn('relative block size-5', className)} aria-hidden="true">
      <span
        className={cn(line, open && 'rotate-45')}
        style={{ transitionDuration: `${duration}ms` }}
      />
      <span
        className={cn(line, open && '-rotate-45')}
        style={{ transitionDuration: `${duration}ms` }}
      />
    </span>
  );
}
