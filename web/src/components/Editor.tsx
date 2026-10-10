/** The frame of both editors, after the editor shell of NCanvas: what there is on the left, the map in the middle, the selection or the look on the right. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, ChevronRight, CircleDot, Loader2, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen, type LucideIcon } from 'lucide-react';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';
import { setDirty } from '@/lib/router';
import { cn } from '@/lib/utils';

export function IconButton({ icon: Icon, label, className, ...props }: { icon: LucideIcon; label: string; className?: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <Button variant="ghost" size="icon-sm" className={cn('!rounded-[var(--radius-md)]', className)} aria-label={label} title={label} {...props}><Icon /></Button>;
}

interface EditorProps {
  /** The page the editor was opened from. */
  back: { href: string; label: string };
  title: ReactNode;
  dirty: boolean;
  saving: boolean;
  onSave: () => void;
  actions?: ReactNode;
  view?: ReactNode;
  left: ReactNode;
  leftLabel: string;
  right: ReactNode;
  rightLabel: string;
  /** What the right panel shows. On a small window a new value opens it. */
  reveal: string | null;
  children: ReactNode;
}

const wide = () => window.innerWidth >= 1024;

export function Editor({ back, title, dirty, saving, onSave, actions, view, left, leftLabel, right, rightLabel, reveal, children }: EditorProps) {
  const [open, setOpen] = useState(() => ({ left: wide(), right: wide() }));
  // On a small window one panel at a time lies over the map.
  const toggle = (side: 'left' | 'right') => setOpen((now) => wide() ? { ...now, [side]: !now[side] } : { left: false, right: false, [side]: !now[side] });

  useEffect(() => { if (reveal && !wide()) setOpen({ left: false, right: true }); }, [reveal]);
  useEffect(() => {
    // Two panels over a map that has become narrow would hide it.
    let before = wide();
    const onResize = () => { if (before !== wide()) { before = wide(); setOpen({ left: before, right: before }); } };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => { setDirty(dirty); return () => setDirty(false); }, [dirty]);
  const save = useRef(onSave);
  save.current = () => { if (dirty && !saving) onSave(); };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') { event.preventDefault(); save.current(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const pane = 'flex min-h-0 shrink-0 flex-col bg-[var(--color-bg)] max-lg:absolute max-lg:bottom-0 max-lg:top-12 max-lg:z-30 max-lg:shadow-xl max-w-[calc(100vw-48px)]';
  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-[var(--color-bg)]">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface)] px-3">
        <nav className="flex min-w-0 flex-1 items-center gap-1 text-sm">
          <a href={back.href} className="shrink-0 rounded-sm text-[var(--color-fg-muted)] transition-colors hover:text-[var(--color-fg)]">{back.label}</a>
          <ChevronRight className="size-3.5 shrink-0 text-[var(--color-fg-subtle)]" aria-hidden />
          {title}
          <span role="status" className="ml-2 inline-flex shrink-0 items-center gap-1.5 text-[11px] text-[var(--color-fg-muted)] max-sm:hidden">
            {saving ? <Loader2 className="size-3 animate-spin" /> : dirty ? <CircleDot className="size-3 text-[var(--color-warning)]" /> : <Check className="size-3 text-[var(--color-success)]" />}
            {dirty ? t('Unsaved changes') : t('Saved')}
          </span>
        </nav>
        <div className="flex shrink-0 items-center gap-1">
          <ThemeToggle />
          {actions}
          <Button variant="accent" size="sm" className="ml-1" onClick={onSave} disabled={!dirty} loading={saving}>{t('Save')}</Button>
        </div>
      </header>
      <div className="relative flex min-h-0 flex-1">
        {open.left && <aside aria-label={leftLabel} className={cn(pane, 'left-0 w-72 border-r border-[var(--color-border)]')}>{left}</aside>}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[var(--color-border)] px-2">
            <IconButton icon={open.left ? PanelLeftClose : PanelLeftOpen} label={`${leftLabel}: ${open.left ? t('Hide panel') : t('Show panel')}`} onClick={() => toggle('left')} />
            {view}
            <IconButton icon={open.right ? PanelRightClose : PanelRightOpen} label={`${rightLabel}: ${open.right ? t('Hide panel') : t('Show panel')}`} onClick={() => toggle('right')} />
          </div>
          <div className="relative flex min-h-0 flex-1 bg-[var(--color-bg-muted)]">{children}</div>
        </div>
        {open.right && <aside aria-label={rightLabel} className={cn(pane, 'right-0 w-80 border-l border-[var(--color-border)]')}>{right}</aside>}
      </div>
    </div>
  );
}

const folded = new Map<string, boolean>();

/** A part of a panel that folds, and stays the way it was left. */
export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(!folded.get(title));
  return (
    <section className="border-b border-[var(--color-border)]">
      <div className="flex h-10 items-center pl-4 pr-3 text-[13px] font-medium transition-colors hover:bg-[var(--color-bg-muted)]">
        <button type="button" aria-expanded={open} onClick={() => { folded.set(title, open); setOpen(!open); }} className="flex h-full min-w-0 flex-1 items-center gap-1.5 text-left">
          <ChevronRight className={cn('size-3 shrink-0 text-[var(--color-fg-muted)] transition-transform', open && 'rotate-90')} aria-hidden />
          <span className="truncate">{title}</span>
        </button>
        {action}
      </div>
      {open && <div className="space-y-3 px-4 pb-4 pt-1">{children}</div>}
    </section>
  );
}

export const Hint = ({ children }: { children: ReactNode }) => <p className="text-xs leading-relaxed text-[var(--color-fg-muted)]">{children}</p>;
