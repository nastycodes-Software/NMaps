import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * One button, six roles, three heights — a pill with a mono label, as on
 * nasty.codes.
 *
 * Roles: `primary` is the ink slab (turns ember on hover) — the one action
 * a screen leads with. `accent` is ember at rest, for a builder's Publish.
 * `outline` (alias `secondary`) is the lined button beside it; it fills
 * with ink on hover. `ghost` is the quiet toolbar control. `danger`
 * destroys. `link` reads as text, in the sentence's own face.
 *
 * Heights: `md` (36px) is the page-level control — headers, dialogs, forms.
 * `sm` (32px) is the toolbar control next to inputs. `xs` (28px) is the
 * dense control of the immersive surfaces. `icon*` are the square
 * counterparts. Surfaces pick a size instead of overriding heights per call
 * site, which is what keeps the same button the same everywhere.
 */
const buttonVariants = cva('neo-btn', {
  variants: {
    variant: {
      default: 'neo-btn--primary',
      primary: 'neo-btn--primary',
      accent: 'neo-btn--accent',
      secondary: 'neo-btn--outline',
      outline: 'neo-btn--outline',
      danger: 'neo-btn--danger',
      destructive: 'neo-btn--danger',
      ghost: 'neo-btn--ghost',
      link: 'neo-btn--link',
    },
    size: {
      default: '',
      md: '',
      sm: 'neo-btn--sm',
      xs: 'neo-btn--xs',
      lg: 'neo-btn--lg',
      icon: 'neo-btn--icon',
      'icon-sm': 'neo-btn--icon neo-btn--sm',
      'icon-xs': 'neo-btn--icon neo-btn--xs',
    },
  },
  defaultVariants: {
    variant: 'primary',
    size: 'md',
  },
});

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  /** Shows a spinner in place of the leading icon and disables the button. */
  loading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading = false, disabled, children, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        {...props}
      >
        {loading && !asChild ? (
          <>
            <Loader2 className="animate-spin" aria-hidden />
            {children}
          </>
        ) : (
          children
        )}
      </Comp>
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
