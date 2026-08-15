import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * The text control. 36px like every page-level control; `bg` on the page,
 * a line that darkens on hover and turns ember with a 1px ring on
 * focus. `inputClassName` is exported so a native control that has no kit
 * counterpart yet (a colour or file input) can wear the same skin.
 */
export const inputClassName =
  'flex h-9 w-full min-w-0 rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-[var(--color-fg)] transition-colors placeholder:text-[var(--color-fg-subtle)] hover:border-[var(--color-border-strong)] focus-visible:border-[var(--color-accent)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--color-accent)] disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-[var(--color-danger)] file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-[var(--color-fg)]';

const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => (
    <input type={type} className={cn(inputClassName, className)} ref={ref} {...props} />
  )
);
Input.displayName = 'Input';

export { Input };
