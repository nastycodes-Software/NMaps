import { Coffee } from 'lucide-react';
import { About } from '@/components/About';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

const WEBSITE = 'https://nasty.codes';
const COFFEE = 'https://buymeacoffee.com/nastycodes';

/** Who made the plugin, and its version: the last line of every ordinary screen. */
export function MadeBy() {
  // Only the name is a link, wherever a language puts it.
  const [before, after] = t('Made by {name}', { name: '\n' }).split('\n');

  return (
    <footer className="flex shrink-0 flex-wrap justify-between gap-x-4 border-t border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-1.5 text-xs text-[var(--color-fg-muted)] sm:px-6 lg:px-8 print:hidden">
      <span>
        {before}
        <a href={WEBSITE} target="_blank" rel="noreferrer" className="rounded-sm underline underline-offset-4 outline-none hover:text-[var(--color-fg)] focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]">nasty.codes Software</a>
        {after}
      </span>
      <About />
    </footer>
  );
}

/** A way to support the plugin. Only its icon is left on a phone. */
export function Support() {
  return (
    <Button asChild variant="ghost" size="sm" title={t('Support NMaps')}>
      <a href={COFFEE} target="_blank" rel="noreferrer">
        <Coffee aria-hidden /><span className="max-sm:sr-only">{t('Buy me a coffee')}</span>
      </a>
    </Button>
  );
}
