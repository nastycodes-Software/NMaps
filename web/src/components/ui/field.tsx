import * as React from 'react';
import { cn } from '@/lib/utils';
import { Label } from '@/components/ui/label';

/**
 * A labelled control: label above, control, then a hint or an error — never
 * both. The same block in a dialog, a settings panel and an inspector, so
 * a form field looks the same wherever it is filled in.
 *
 * `SwitchField` is its row-shaped sibling for a boolean: label and hint on
 * the left, the switch on the right.
 */
interface FieldProps {
  label: React.ReactNode;
  htmlFor?: string;
  error?: string | null;
  hint?: React.ReactNode;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
  /** Rendered on the label row's right edge — a reset button, a counter. */
  trailing?: React.ReactNode;
}

export function Field({ label, htmlFor, error, hint, required, children, className, trailing }: FieldProps) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={htmlFor} required={required}>{label}</Label>
        {trailing}
      </div>
      {children}
      {error ? (
        <p role="alert" className="text-xs text-[var(--color-danger)]">{error}</p>
      ) : hint ? (
        <p className="text-xs text-[var(--color-fg-muted)]">{hint}</p>
      ) : null}
    </div>
  );
}

export function SwitchField({
  label,
  hint,
  htmlFor,
  children,
  className,
}: {
  label: React.ReactNode;
  hint?: React.ReactNode;
  htmlFor?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex items-start justify-between gap-4 py-1', className)}>
      <div className="min-w-0 space-y-0.5">
        <Label htmlFor={htmlFor} className="leading-snug">{label}</Label>
        {hint && <p className="text-xs text-[var(--color-fg-muted)]">{hint}</p>}
      </div>
      <div className="shrink-0 pt-0.5">{children}</div>
    </div>
  );
}

/** The grid two short fields share on one row — never more than two. */
export function FieldRow({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('grid gap-4 sm:grid-cols-2', className)}>{children}</div>;
}
