import { Toaster as Sonner, toast, type ToasterProps } from 'sonner';
import { CheckCircle2, AlertTriangle, Info, XCircle, Loader2 } from 'lucide-react';

/**
 * Toasts in the product's own skin: a raised sheet, the status icon in its
 * tone, no coloured backgrounds. Every module reports through this one.
 */
function Toaster(props: ToasterProps) {
  return (
    <Sonner
      position="bottom-right"
      gap={8}
      offset={16}
      icons={{
        success: <CheckCircle2 className="h-4 w-4 text-[var(--color-success)]" />,
        error: <XCircle className="h-4 w-4 text-[var(--color-danger)]" />,
        warning: <AlertTriangle className="h-4 w-4 text-[var(--color-warning)]" />,
        info: <Info className="h-4 w-4 text-[var(--color-info)]" />,
        loading: <Loader2 className="h-4 w-4 animate-spin text-[var(--color-fg-muted)]" />,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            'flex w-[22rem] items-start gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-3 font-sans text-sm text-[var(--color-fg)] shadow-lg',
          title: 'font-medium leading-snug',
          description: 'text-xs text-[var(--color-fg-muted)]',
          icon: 'mt-0.5 shrink-0',
          actionButton: 'neo-btn neo-btn--primary neo-btn--xs ml-auto',
          cancelButton: 'neo-btn neo-btn--ghost neo-btn--xs',
          closeButton: 'text-[var(--color-fg-muted)]',
        },
      }}
      {...props}
    />
  );
}

export { toast, Toaster };
