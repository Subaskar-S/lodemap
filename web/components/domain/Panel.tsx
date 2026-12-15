import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

/** A framed deck panel for content that has its own heading. Nothing sits outside a panel. */
export function Panel({
  children,
  className,
}: {
  readonly children: ReactNode;
  readonly className?: string;
}) {
  return (
    <div
      className={cn('border-border bg-card flex flex-col gap-3 rounded-md border p-4', className)}
    >
      {children}
    </div>
  );
}
