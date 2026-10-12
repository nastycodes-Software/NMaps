import { useState } from 'react';
import { Copy, CopyPlus, Map as MapIcon, Plus, Trash2 } from 'lucide-react';
import { EmptyState, Page } from '@/components/AppShell';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { IconButton } from '@/components/Editor';
import { MapSketch } from '@/components/MapSketch';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/sonner';
import { message, request, type SavedMap } from '@/lib/api';
import { t } from '@/lib/i18n';
import { go } from '@/lib/router';
import { useData } from '@/lib/useData';

export const shortcode = (id: number) => `[nmaps id="${id}"]`;

export async function copyShortcode(id: number) {
  try {
    await navigator.clipboard.writeText(shortcode(id));
    toast.success(t('Shortcode copied.'));
  } catch {
    // Browsers offer the clipboard only over HTTPS.
    toast.info(t('Copy it by hand: {code}', { code: shortcode(id) }));
  }
}

export function Overview() {
  const { data, setData, waiting } = useData();
  const [removing, setRemoving] = useState<SavedMap | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    try { await action(); } catch (error) { toast.error(message(error)); }
    setBusy(false);
  }
  const create = (map: { title: string; config?: SavedMap['config'] }) => run(async () => { go(`#/maps/${(await request<SavedMap>('POST', '/maps', map)).id}`); });
  const remove = (map: SavedMap) => run(async () => {
    await request('DELETE', `/maps/${map.id}`);
    setData((now) => ({ ...now, maps: now.maps.filter(({ id }) => id !== map.id) }));
    setRemoving(null);
  });
  const add = <Button onClick={() => void create({ title: t('New map') })} disabled={busy}><Plus />{t('New map')}</Button>;

  return (
    <Page title={t('Maps')} description={t('Maps in your own style, with your own places.')} actions={add}>
      {!data ? waiting : data.maps.length === 0 ? (
        <EmptyState icon={MapIcon} title={t('Your first map')} description={t('Choose a style, add places, and put the shortcode on a page.')} action={add} />
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {data.maps.map((map) => (
            <li key={map.id} className="flex flex-col overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] transition-colors focus-within:border-[var(--color-accent)] hover:border-[var(--color-accent)]">
              <a href={`#/maps/${map.id}`}>
                <MapSketch colors={map.config.colors} marker={map.config.marker.color} className="block aspect-video w-full" />
                <h2 className="truncate px-3 py-2.5 font-sans text-sm font-medium tracking-normal">{map.title}</h2>
              </a>
              <div className="flex items-center gap-1 border-t border-[var(--color-border-subtle)] px-3 py-1.5">
                <button type="button" onClick={() => void copyShortcode(map.id)} title={t('Copy shortcode')} className="mr-auto inline-flex h-7 items-center gap-2 rounded-[var(--radius-md)] bg-[var(--color-bg-muted)] px-2 font-mono text-[11px] hover:text-[var(--color-accent-text)]">{shortcode(map.id)}<Copy className="size-3" aria-hidden /></button>
                <IconButton icon={CopyPlus} label={t('Duplicate')} disabled={busy} onClick={() => void create({ title: t('{name} (copy)', { name: map.title }), config: map.config })} />
                <IconButton icon={Trash2} label={t('Delete')} onClick={() => setRemoving(map)} />
              </div>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={removing !== null} onOpenChange={(open) => { if (!open) setRemoving(null); }} loading={busy}
        title={t('Delete “{name}”?', { name: removing?.title ?? '' })} description={t('Pages with its shortcode will show nothing in its place. This cannot be undone.')}
        confirmLabel={t('Delete')} onConfirm={() => void remove(removing!)}
      />
    </Page>
  );
}
