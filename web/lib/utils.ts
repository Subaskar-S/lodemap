import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { ClassValue } from 'clsx';

/** Joins class names and resolves conflicting Tailwind classes. Used by the shadcn components. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
