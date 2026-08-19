/**
 * What the website studio and every Builder and Studio share: the ground a
 * page lies on, the head of a column, and the one control for "one of a few".
 */
import { useEffect, useRef, type ReactNode } from 'react';
import { type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/** The ground a page lies on, and the sheet itself: the same in every stage. */
export const GROUND = 'bg-[var(--color-bg-muted)]';
export const SHEET = 'overflow-hidden rounded-[var(--radius-md)] shadow-[0_0_0_1px_var(--color-border),0_16px_40px_-20px_rgba(20,19,15,0.35)]';

// ── Segments ───────────────────────────────────────────────────

export interface Segment<K extends string> {
  key: K;
  label: string;
  /** Drawn instead of the label, which becomes the tooltip. */
  icon?: LucideIcon;
  disabled?: boolean;
  /** A count or warning beside it. */
  badge?: { value: ReactNode; tone?: 'neutral' | 'danger' | 'accent' };
}

/** One of a few. `tabs` when it switches what is shown, a group of buttons when it sets a value. */
export function Segments<K extends string>({ items, value, onChange, label, tabs = false, naming = false, className }: {
  items: Segment<K>[];
  value: K | null;
  onChange: (key: K) => void;
  label: string;
  tabs?: boolean;
  /** Icons, and the chosen one by its name: for more tabs than names have room. */
  naming?: boolean;
  className?: string;
}) {
  const track = useRef<HTMLDivElement>(null);
  // Where the tabs are wider than the window, the chosen one is in view.
  useEffect(() => {
    if (tabs) track.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [tabs, value]);

  return (
    <div ref={track} role={tabs ? 'tablist' : 'group'} aria-label={label} className={cn('flex h-8 min-w-0 gap-0.5 rounded-[var(--radius-md)] bg-[var(--color-bg-muted)] p-0.5', className)}>
      {items.map((item) => {
        const active = item.key === value;
        const named = !item.icon || (naming && active);

        return (
          <button
            key={item.key}
            type="button"
            role={tabs ? 'tab' : undefined}
            aria-selected={tabs ? active : undefined}
            aria-pressed={tabs ? undefined : active}
            aria-label={named ? undefined : item.label}
            title={named ? undefined : item.label}
            disabled={item.disabled}
            onClick={() => onChange(item.key)}
            className={cn(
              'flex min-w-0 items-center justify-center gap-1.5 rounded-[6px] text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] disabled:cursor-not-allowed disabled:opacity-45',
              naming ? (active ? 'flex-1 px-1.5' : 'w-8 shrink-0') : item.icon ? 'flex-1' : 'flex-auto px-2.5',
              active ? 'bg-[var(--color-bg)] font-medium text-[var(--color-fg)] shadow-[0_1px_2px_rgba(0,0,0,0.14)] [[data-nmaps-theme=dark]_&]:bg-[color-mix(in_srgb,var(--color-fg)_16%,var(--color-bg-muted))]' : 'text-[var(--color-fg-muted)] enabled:hover:text-[var(--color-fg)]',
            )}
          >
            {item.icon && !named && <item.icon className="size-4 shrink-0" aria-hidden />}
            {named && <span className="truncate">{item.label}</span>}
            {item.badge && (
              <span className={cn('rounded-full px-1 text-[10px] font-semibold leading-4 tabular-nums', !named && '-ml-1', item.badge.tone === 'danger' ? 'bg-[var(--color-danger)] text-[var(--color-danger-foreground)]' : item.badge.tone === 'accent' ? 'bg-[var(--color-accent)] text-[var(--color-accent-foreground)]' : 'bg-[var(--color-border)] text-[var(--color-fg)]')}>{item.badge.value}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

// ── Columns ────────────────────────────────────────────────────

/** The head of a column. */
export function PaneHead({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('flex h-12 shrink-0 items-center gap-1 border-b border-[var(--color-border)] pl-4 pr-2', className)}>{children}</div>;
}

export function PaneTitle({ children }: { children: ReactNode }) {
  return <h2 className="min-w-0 flex-1 truncate font-sans text-[13px] font-medium tracking-normal">{children}</h2>;
}
