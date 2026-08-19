import { Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';

/** Light or dark. The WordPress screen around this document keeps the choice (`resources/admin.js`). */
export function ThemeToggle() {
  return (
    <Button variant="ghost" size="icon-sm" className="shrink-0" aria-label={t('Light or dark')} title={t('Light or dark')} onClick={() => (window.parent as Window).nmapsFrame?.toggleTheme()}>
      <Moon className="dark:hidden" />
      <Sun className="hidden dark:block" />
    </Button>
  );
}
