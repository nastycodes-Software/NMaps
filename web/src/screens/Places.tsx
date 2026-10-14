import { useState } from 'react';
import { EyeOff, MapPinned, Pencil, Plus, Search } from 'lucide-react';
import { EmptyState, Page } from '@/components/AppShell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { t } from '@/lib/i18n';
import { useData } from '@/lib/useData';

const TH = 'mono-label whitespace-nowrap px-3 py-2.5 text-left text-[var(--color-fg-muted)]';

/** Every place in one table. shortcut: all rows at once, add pages when somebody has several thousand places. */
export function Places() {
  const { data, waiting } = useData();
  const [filter, setFilter] = useState('');
  const [chosen, setChosen] = useState('all');

  const words = filter.toLowerCase().trim();
  const found = data?.places.filter(({ title, address, collection }) => (chosen === 'all' || String(collection) === chosen) && `${title} ${address}`.toLowerCase().includes(words)) ?? [];
  const add = <Button asChild><a href="#/places/edit/new"><Plus />{t('New place')}</a></Button>;

  return (
    <Page
      title={t('Places')} description={t('What your maps show, sorted into collections.')}
      actions={<><Button variant="outline" asChild><a href="#/places/edit"><MapPinned />{t('Edit on the map')}</a></Button>{add}</>}
    >
      {!data ? waiting : data.places.length === 0 ? (
        <EmptyState icon={MapPinned} title={t('There are no places yet.')} description={t('Add places by address, by a click on the map, or from a CSV file.')} action={add} />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--color-fg-muted)]" aria-hidden />
              <Input type="search" value={filter} onChange={(event) => setFilter(event.target.value)} placeholder={t('Search places')} aria-label={t('Search places')} className="h-8 pl-8 text-[13px]" />
            </div>
            <Select value={chosen} onValueChange={setChosen}>
              <SelectTrigger aria-label={t('Collection')} className="h-8 w-auto min-w-36 gap-2 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('All collections')}</SelectItem>
                {data.collections.map(({ id, name }) => <SelectItem key={id} value={String(id)}>{name}</SelectItem>)}
              </SelectContent>
            </Select>
            <span role="status" className="mono-label ms-auto text-[var(--color-fg-subtle)]">{t('{n} of {all}', { n: found.length, all: data.places.length })}</span>
          </div>
          {found.length === 0 ? (
            <p className="rounded-lg border border-dashed border-[var(--color-border-strong)] px-6 py-8 text-center text-sm text-[var(--color-fg-muted)]">{t('Nothing found.')}</p>
          ) : (
            <div className="relative overflow-x-auto rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)]">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[var(--color-border)] bg-[var(--color-bg-subtle)]">
                    <th className={TH}>{t('Name')}</th><th className={TH}>{t('Collection')}</th><th className={`${TH} max-md:hidden`}>{t('Address')}</th><th className={TH}><span className="sr-only">{t('Edit')}</span></th>
                  </tr>
                </thead>
                <tbody>
                  {found.map((place) => {
                    const collection = data.collections.find(({ id }) => id === place.collection);
                    const href = `#/places/edit/place/${place.id}`;
                    return (
                      <tr key={place.id} className="border-b border-[var(--color-border-subtle)] transition-colors last:border-b-0 hover:bg-[var(--color-bg-subtle)]">
                        <td className="px-3 py-2.5">
                          <a href={href} className="font-medium hover:text-[var(--color-accent-text)]">{place.title}</a>
                          {!place.visible && <span className="ml-2 inline-flex items-center gap-1 text-xs text-[var(--color-fg-muted)]"><EyeOff className="size-3" aria-hidden />{t('Hidden')}</span>}
                        </td>
                        <td className="px-3 py-2.5">
                          {collection && <a href={`#/places/edit/collection/${collection.id}`} title={t('Edit collection')} className="inline-flex items-center gap-2 text-[var(--color-fg-muted)] hover:text-[var(--color-fg)]"><i className="size-2.5 shrink-0 rounded-full" style={{ background: collection.color }} />{collection.name}</a>}
                        </td>
                        <td className="px-3 py-2.5 text-[var(--color-fg-muted)] max-md:hidden">{place.address}</td>
                        <td className="px-3 py-1.5 text-right"><Button variant="ghost" size="icon-xs" asChild><a href={href} aria-label={`${t('Edit')}: ${place.title}`} title={t('Edit')}><Pencil /></a></Button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </Page>
  );
}
