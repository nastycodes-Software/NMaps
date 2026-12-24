/** The frame of every ordinary screen, after the app shell of NCanvas: the areas in a bar on top, then the head of the page and its content. */
import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { MadeBy, Support } from '@/components/Credits';
import { ThemeToggle } from '@/components/ThemeToggle';
import { t, type Key } from '@/lib/i18n';

const AREAS: Array<[string, Key]> = [['#/', 'Maps'], ['#/places', 'Places']];
const INSET = 'px-4 sm:px-6 lg:px-8';

/** Editors (`focus`) take the whole window and bring a bar of their own. */
export function AppShell({ route, focus, children }: { route: string; focus: boolean; children: ReactNode }) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      {!focus && (
        <div className={`flex h-12 shrink-0 items-center justify-between gap-4 border-b border-[var(--color-border)] bg-[var(--color-bg)] ${INSET}`}>
          <nav aria-label={t('Areas of NMaps')} className="flex h-full min-w-0 gap-5">
            {AREAS.map(([href, label]) => (
              <a key={href} href={href} aria-current={href === (route === '#/places' ? route : '#/') ? 'page' : undefined} className="inline-flex shrink-0 items-center whitespace-nowrap border-y-2 border-transparent text-sm font-medium text-[var(--color-fg-muted)] outline-none transition-colors hover:text-[var(--color-fg)] focus-visible:text-[var(--color-fg)] focus-visible:underline aria-[current=page]:border-b-[var(--color-accent)] aria-[current=page]:text-[var(--color-fg)]">{t(label)}</a>
            ))}
          </nav>
          <div className="flex shrink-0 items-center gap-1">
            <Support />
            <ThemeToggle />
          </div>
        </div>
      )}
      <main className={focus ? 'flex min-h-0 flex-1 flex-col' : 'min-h-0 flex-1 overflow-y-auto'}>{children}</main>
      {!focus && <MadeBy />}
    </div>
  );
}

export function Page({ title, description, actions, children }: { title: string; description: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <>
      <header className={`flex flex-wrap items-start justify-between gap-x-6 gap-y-3 border-b border-[var(--color-border)] bg-[var(--color-bg)] py-4 lg:py-5 ${INSET}`}>
        <div className="min-w-0 flex-1 basis-64 space-y-1">
          <h1 className="flex min-h-9 items-center text-[1.5rem] font-medium leading-tight tracking-[-0.025em]">{title}</h1>
          <p className="max-w-3xl text-sm text-[var(--color-fg-muted)]">{description}</p>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </header>
      <div className={`space-y-6 py-5 sm:py-6 lg:py-7 ${INSET}`}>{children}</div>
    </>
  );
}

export function EmptyState({ icon: Icon, title, description, action }: { icon: LucideIcon; title: string; description: string; action: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-[var(--color-border-strong)] px-6 py-12 text-center">
      <span className="flex size-10 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-fg-muted)]"><Icon className="size-4" strokeWidth={1.75} aria-hidden /></span>
      <h2 className="mt-1 text-sm font-semibold">{title}</h2>
      <p className="max-w-md text-xs leading-relaxed text-[var(--color-fg-muted)]">{description}</p>
      <div className="mt-2">{action}</div>
    </div>
  );
}
