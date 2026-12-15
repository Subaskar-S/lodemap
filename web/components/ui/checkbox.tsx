'use client';
import { cn } from '@/lib/utils';
import type * as React from 'react';

interface CheckboxProps extends Omit<React.ComponentProps<'input'>, 'type' | 'onChange'> {
  readonly onCheckedChange?: (checked: boolean) => void;
}

/**
 * A native checkbox with the project accent colour. It replaces the Radix version because Radix
 * sets inline `style` attributes, which the Content-Security-Policy blocks (ADR 0008).
 */
function Checkbox({ className, onCheckedChange, ...props }: CheckboxProps) {
  return (
    <input
      type="checkbox"
      data-slot="checkbox"
      onChange={(event) => {
        onCheckedChange?.(event.target.checked);
      }}
      className={cn('accent-primary size-4 shrink-0 cursor-pointer disabled:opacity-50', className)}
      {...props}
    />
  );
}

export { Checkbox };
