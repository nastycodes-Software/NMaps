import { useEffect, useMemo, useRef, useState } from 'react';
import { Building2, ChevronRight, EyeOff, FileUp, ImagePlus, Loader2, MapPinPlus, Plus, Search, Settings2, Shapes, Sparkles, Store, Trash2, X } from 'lucide-react';
import { PaneHead, PaneTitle } from '@/components/Chrome';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ColorField } from '@/components/controls';
import { Editor, Hint, IconButton, Section } from '@/components/Editor';
import { MapCanvas } from '@/components/MapCanvas';
import { ImportDialog, type Imported } from '@/components/ImportDialog';
import { Button } from '@/components/ui/button';
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, SwitchField } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from '@/components/ui/sonner';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { interpret } from '@/lib/ai';
import { message, request, type Everything } from '@/lib/api';
import { isMatch } from '@/lib/csv';
import { host, pickImage } from '@/lib/host';
import { t, type Key } from '@/lib/i18n';
import { PRESETS } from '@/lib/presets';
import { useData } from '@/lib/useData';
import { cn } from '@/lib/utils';
import { geocode, type Found } from '@/map/geocode';
import { ICONS } from '@/map/icons';
import type { Collection, Config, Field as PlaceField, MapView, Place } from '@/map/types';
import schema from '../../../plugin/resources/schema.json';

type Content = Pick<Everything, 'collections' | 'places'>;
type Selection = { kind: 'place' | 'collection'; id: number } | null;

/** The map places are edited on: neutral colours, every street name, nothing a visitor would operate. */
const CANVAS: Config = (() => {
  const defaults = Object.fromEntries(Object.entries(schema.properties).map(([group, { properties }]) => [group, Object.fromEntries(Object.entries(properties).map(([key, property]) => [key, (property as { default: unknown }).default]))])) as unknown as Config;
  const config = PRESETS.find(({ id }) => id === 'clear')!.apply(defaults);
  return {
    ...config,
    marker: { ...config.marker, iconColor: '#ffffff' },
    layout: { ...config.layout, radius: 0 },
    layers: { ...config.layers, pois: true },
    features: { ...config.features, list: false, search: false, filter: false, popup: false, route: 'off', locate: false, fullscreen: false, cooperative: false },
  };
})();

const CONTACT: PlaceField[] = [
  { key: 'phone', label: t('Phone number'), type: 'phone' }, { key: 'email', label: t('E-mail'), type: 'email' },
  { key: 'website', label: t('Website'), type: 'url' }, { key: 'hours', label: t('Opening hours'), type: 'textarea' },
];
const KINDS: Array<{ name: Key; hint: Key; icon: typeof Store; values: Omit<Collection, 'id'> }> = [
  { name: 'Dealers', hint: 'Shops or partners that sell your products.', icon: Store, values: { name: t('Dealers'), color: '#c2370f', icon: 'store', fields: CONTACT } },
  { name: 'Locations', hint: 'Your own branches, offices or shops.', icon: Building2, values: { name: t('Locations'), color: '#1f6feb', icon: 'building', fields: CONTACT } },
  { name: 'Something else', hint: 'Start empty and add your own fields.', icon: Shapes, values: { name: t('New collection'), color: '#3b6b35', icon: 'map-pin', fields: [] } },
];
const FIELD_TYPES: Array<[PlaceField['type'], Key]> = [['text', 'Text'], ['textarea', 'Long text'], ['phone', 'Phone number'], ['email', 'E-mail'], ['url', 'Link (URL)']];

// New entries have negative numbers until the server gives them one.
let temporary = 0;

/** An icon drawn from the same data as on the map. */
function Icon({ name, className }: { name: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      {(ICONS[name] ?? ICONS['map-pin']!).map(([Tag, attributes], index) => { const Shape = Tag as 'path'; return <Shape key={index} {...attributes as object} />; })}
    </svg>
  );
}

interface Opening { open?: string; id: number }

/** `open` says what to begin with: a `new` place, or the `place` or `collection` with this `id`. */
export function PlacesEditor(opening: Opening) {
  const { data, waiting } = useData();
  return data ? <Loaded data={data} {...opening} /> : waiting;
}

function Loaded({ data, open, id: opened }: { data: Everything } & Opening) {
  const [saved, setSaved] = useState<Content>({ collections: data.collections, places: data.places });
  const [content, setContent] = useState(saved);
  const [selection, setSelection] = useState<Selection>(open === 'place' || open === 'collection' ? { kind: open, id: opened } : null);
  const [saving, setSaving] = useState(false);
  const [creating, setCreating] = useState(data.collections.length === 0);
  const [importing, setImporting] = useState<number | null>(null);
  const [adding, setAdding] = useState(open === 'new' && data.collections.length > 0);
  const [removing, setRemoving] = useState<Selection>(null);
  const [filter, setFilter] = useState('');
  const [folded, setFolded] = useState<number[]>([]);
  const view = useRef<MapView | null>(null);
  useEffect(() => { if (open === 'place') view.current?.select(opened, true); }, [open, opened]);

  // An entry that was changed is another object than the saved one.
  const changed = {
    collections: content.collections.filter((entry) => !saved.collections.includes(entry)),
    places: content.places.filter((entry) => !saved.places.includes(entry)),
  };
  const place = selection?.kind === 'place' ? content.places.find(({ id }) => id === selection.id) : undefined;
  const collection = content.collections.find(({ id }) => id === (place?.collection ?? selection?.id)) ?? content.collections[0];

  const setPlace = (id: number, change: Partial<Place>) => setContent((now) => ({ ...now, places: now.places.map((entry) => entry.id === id ? { ...entry, ...change } : entry) }));
  const setCollection = (id: number, change: Partial<Collection>) => setContent((now) => ({ ...now, collections: now.collections.map((entry) => entry.id === id ? { ...entry, ...change } : entry) }));

  function select(next: Selection, fly = false) {
    setSelection(next);
    setAdding(false);
    view.current?.select(next?.kind === 'place' ? next.id : null, fly);
  }

  function addPlace(lat: number, lng: number, address = '') {
    if (!collection) return;
    const id = --temporary;
    setContent((now) => ({ ...now, places: [...now.places, { id, title: address.split(',')[0] || t('New place'), description: '', visible: true, collection: collection.id, lat, lng, address, values: {}, imageId: 0, image: '' }] }));
    setSelection({ kind: 'place', id });
    setAdding(false);
  }

  function importPlaces(target: number, imported: Imported[], fields: PlaceField[]) {
    const updates = new Map(imported.filter(({ id }) => id !== null).map((entry) => [entry.id, entry as Place]));
    const added = imported.filter(({ id }) => id === null).map((entry): Place => ({ ...entry, id: --temporary }));
    setContent((now) => ({
      collections: fields.length ? now.collections.map((entry) => entry.id === target ? { ...entry, fields: [...entry.fields, ...fields] } : entry) : now.collections,
      places: [...now.places.map((entry) => updates.get(entry.id) ?? entry), ...added],
    }));
  }

  function addCollection(values: Omit<Collection, 'id'>) {
    const id = --temporary;
    setContent((now) => ({ ...now, collections: [...now.collections, { id, ...values }] }));
    select({ kind: 'collection', id });
    setCreating(false);
  }

  /** Puts an answer of the server in place. Whoever kept typing meanwhile keeps the newer text, under the number the entry now has. */
  function settle(kind: 'collection' | 'place', sent: Collection | Place, result: Collection | Place) {
    const swap = <T extends { id: number }>(list: T[]) => list.map((entry) => entry.id !== sent.id ? entry : JSON.stringify(entry) === JSON.stringify(sent) ? result as unknown as T : { ...entry, id: result.id });
    const move = (places: Place[]) => places.map((entry) => entry.collection === sent.id && sent.id !== result.id ? { ...entry, collection: result.id } : entry);
    setContent((now) => kind === 'place' ? { ...now, places: swap(now.places) } : { collections: swap(now.collections), places: move(now.places) });
    setSaved((now) => kind === 'place'
      ? { ...now, places: [...now.places.filter(({ id }) => id !== sent.id), result as Place] }
      : { ...now, collections: [...now.collections.filter(({ id }) => id !== sent.id), result as Collection] });
    setSelection((now) => now?.kind === kind && now.id === sent.id ? { kind, id: result.id } : now);
  }

  async function save() {
    setSaving(true);
    let failed = false;
    // One by one: what was saved stays saved even if a later entry fails, so a second try creates nothing twice.
    const store = async <T extends Collection | Place>(kind: 'collection' | 'place', sent: T, name: string) => {
      try {
        const result = await request<T>(sent.id > 0 ? 'PUT' : 'POST', sent.id > 0 ? `/${kind}s/${sent.id}` : `/${kind}s`, sent);
        settle(kind, sent, result);
        return result.id;
      } catch (error) {
        failed = true;
        toast.error(t('“{name}” was not saved: {message}', { name, message: message(error) }));
        return sent.id;
      }
    };
    const numbers = new Map<number, number>();
    for (const entry of changed.collections) numbers.set(entry.id, await store('collection', entry, entry.name));
    for (const entry of changed.places) await store('place', { ...entry, collection: numbers.get(entry.collection) ?? entry.collection }, entry.title);
    setSaving(false);
    if (!failed) toast.success(t('Saved.'));
  }

  async function remove({ kind, id }: NonNullable<Selection>) {
    setSaving(true);
    try {
      if (id > 0) await request('DELETE', `/${kind}s/${id}`);
      const without = (from: Content): Content => kind === 'place'
        ? { ...from, places: from.places.filter((entry) => entry.id !== id) }
        : { collections: from.collections.filter((entry) => entry.id !== id), places: from.places.filter((entry) => entry.collection !== id) };
      setSaved(without);
      setContent(without);
      select(null);
      setRemoving(null);
    } catch (error) {
      toast.error(message(error));
    }
    setSaving(false);
  }

  const shown = useMemo(() => ({ title: t('Places'), config: CANVAS, places: content.places, collections: content.collections, lang: host.lang, services: host.services }), [content]);
  const words = filter.toLowerCase().trim();
  const found = content.places.filter(({ title, address }) => `${title} ${address}`.toLowerCase().includes(words));

  const leftPanel = (
    <>
      <PaneHead>
        <PaneTitle>{t('Collections')}</PaneTitle>
        <IconButton icon={Plus} label={t('New collection')} onClick={() => setCreating(true)} />
      </PaneHead>
      <div className="border-b border-[var(--color-border)] p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--color-fg-muted)]" aria-hidden />
          <Input type="search" value={filter} onChange={(event) => setFilter(event.target.value)} placeholder={t('Search places')} aria-label={t('Search places')} className="h-8 pl-8 text-[13px]" />
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {words && found.length === 0 && <p className="p-2 text-[13px] text-[var(--color-fg-muted)]">{t('Nothing found.')}</p>}
        {content.collections.map((group) => {
          const places = found.filter((entry) => entry.collection === group.id);
          if (words && places.length === 0) return null;
          const open = !!words || !folded.includes(group.id);
          return (
            <section key={group.id} className="mb-3">
              <div className={cn('flex h-8 items-center gap-1 rounded-[var(--radius-md)] pr-1 text-[13px] font-medium', selection?.kind === 'collection' && selection.id === group.id && 'bg-[var(--color-bg-muted)]')}>
                <button type="button" aria-expanded={open} onClick={() => setFolded((now) => open ? [...now, group.id] : now.filter((id) => id !== group.id))} className="flex h-full min-w-0 flex-1 items-center gap-2 px-2 text-left">
                  <ChevronRight className={cn('size-3 shrink-0 text-[var(--color-fg-muted)] transition-transform', open && 'rotate-90')} aria-hidden />
                  <span className="grid size-5 shrink-0 place-items-center rounded-full text-white" style={{ background: group.color }}><Icon name={group.icon} className="size-3" /></span>
                  <span className="min-w-0 flex-1 truncate">{group.name}</span>
                  <span className="text-xs font-normal tabular-nums text-[var(--color-fg-muted)]">{places.length}</span>
                </button>
                <IconButton icon={Settings2} label={`${t('Edit')}: ${group.name}`} className="!size-6" onClick={() => select({ kind: 'collection', id: group.id })} />
              </div>
              {open && (
                <ul className="ml-4 mt-1 border-l border-[var(--color-border)] pl-2">
                  {places.map((entry) => {
                    const active = selection?.kind === 'place' && selection.id === entry.id;
                    return (
                      <li key={entry.id}>
                        <button type="button" aria-pressed={active} onClick={() => select({ kind: 'place', id: entry.id }, true)} className={cn('flex h-7 w-full items-center gap-2 rounded-[var(--radius-md)] px-2 text-left text-[13px] transition-colors hover:bg-[var(--color-bg-muted)]', active ? 'bg-[var(--color-bg-muted)] font-medium' : 'text-[var(--color-fg-muted)]')}>
                          <span className="min-w-0 flex-1 truncate">{entry.title}</span>
                          {!entry.visible && <EyeOff className="size-3 shrink-0" aria-hidden />}
                        </button>
                      </li>
                    );
                  })}
                  {places.length === 0 && <li className="p-2 text-xs text-[var(--color-fg-muted)]">{t('No places yet. Add one, or search for its address.')}</li>}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </>
  );

  const selected = selection?.kind === 'collection' ? content.collections.find(({ id }) => id === selection.id) : undefined;
  const rightPanel = place && collection ? (
    <PlaceInspector key={place.id} place={place} collection={collection} collections={content.collections} set={(change) => setPlace(place.id, change)} flyTo={(lat, lng) => view.current?.flyTo(lat, lng)} onDelete={() => setRemoving(selection)} />
  ) : selected ? (
    <CollectionInspector key={selected.id} collection={selected} set={(change) => setCollection(selected.id, change)} onImport={() => setImporting(selected.id)} onDelete={() => setRemoving(selection)} />
  ) : (
    <>
      <PaneHead><PaneTitle>{t('Nothing is selected')}</PaneTitle></PaneHead>
      <div className="p-4"><Hint>{t('Select a place in the list or on the map.')}</Hint></div>
    </>
  );

  const target = content.collections.find(({ id }) => id === importing);
  const doomed = removing?.kind === 'place' ? content.places.find(({ id }) => id === removing.id)?.title : content.collections.find(({ id }) => id === removing?.id)?.name;
  return (
    <>
      <Editor
        back={{ href: '#/places', label: t('Places') }} title={<span className="font-medium">{t('Edit on the map')}</span>}
        dirty={changed.collections.length + changed.places.length > 0} saving={saving} onSave={() => void save()}
        view={(
          <div className="flex min-w-0 items-center gap-2">
            <AddressSearch label={t('Find an address and add it')} disabled={!collection} onFound={({ lat, lng, label }) => { addPlace(lat, lng, label); view.current?.flyTo(lat, lng); }} />
            <Button variant={adding ? 'primary' : 'outline'} size="sm" aria-pressed={adding} disabled={!collection} onClick={() => setAdding(!adding)}><MapPinPlus /><span className="max-sm:sr-only">{t('New place')}</span></Button>
          </div>
        )}
        left={leftPanel} leftLabel={t('Collections')} right={rightPanel} rightLabel={t('Place')} reveal={selection && `${selection.kind} ${selection.id}`}
      >
        <MapCanvas
          data={shown} view={view} className="places-canvas absolute inset-0"
          hooks={{
            onSelect: (id) => select({ kind: 'place', id }),
            onMove: (id, lat, lng) => { setPlace(id, { lat, lng }); select({ kind: 'place', id }); },
            onClick: (lat, lng) => { if (adding) addPlace(lat, lng); },
          }}
        />
        {adding && <p role="status" className="absolute left-1/2 top-3 z-10 -translate-x-1/2 whitespace-nowrap rounded-full bg-[var(--color-ink)] px-4 py-2 text-[13px] text-[var(--color-ink-foreground)] shadow-md">{t('Click the map to set the new place')}</p>}
      </Editor>

      {target && (
        <ImportDialog
          collection={target} places={content.places.filter((entry) => entry.collection === target.id)} center={() => view.current?.camera() ?? CANVAS.view}
          onImport={(places, fields) => importPlaces(target.id, places, fields)} onClose={() => setImporting(null)}
        />
      )}
      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('What do you want to show?')}</DialogTitle>
            <DialogDescription>{t('A collection holds places of one kind and says which details they have.')}</DialogDescription>
          </DialogHeader>
          <DialogBody className="grid gap-2">
            {KINDS.map(({ name, hint, icon: KindIcon, values }) => (
              <button key={name} type="button" onClick={() => addCollection(values)} className="flex items-center gap-4 rounded-[var(--radius-md)] border border-[var(--color-border)] p-4 text-left transition-colors hover:border-[var(--color-accent)] hover:bg-[var(--color-accent-subtle)]">
                <KindIcon className="size-5 shrink-0" aria-hidden />
                <span><span className="block font-medium">{t(name)}</span><span className="text-[13px] text-[var(--color-fg-muted)]">{t(hint)}</span></span>
              </button>
            ))}
          </DialogBody>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={removing !== null} onOpenChange={(open) => { if (!open) setRemoving(null); }} loading={saving}
        title={t('Delete “{name}”?', { name: doomed ?? '' })} confirmLabel={t('Delete')} onConfirm={() => void remove(removing!)}
        description={removing?.kind === 'collection' ? t('Its {n} places will be deleted too. This cannot be undone.', { n: content.places.filter((entry) => entry.collection === removing.id).length }) : t('This cannot be undone.')}
      />
    </>
  );
}

/** Addresses to choose from. The geocoder guesses when it does not know one, so nothing is taken over unseen. */
function useAddress(onFound: (found: Found) => void) {
  const [busy, setBusy] = useState(false);
  const [found, setFound] = useState<Found[]>([]);
  /** What was asked for, while the geocoder has only guessed at it. */
  const [unsure, setUnsure] = useState('');
  async function ask(text: string) {
    setBusy(true);
    setUnsure('');
    try {
      const results = await interpret(text, 5);
      setFound(results);
      if (results.length === 0) toast.error(t('This address was not found.'));
    } catch (error) {
      toast.error(message(error));
    }
    setBusy(false);
  }
  return {
    busy,
    async search(text: string) {
      if (!text.trim() || busy) return;
      setBusy(true);
      try {
        const results = await geocode(host.services.geocoder, text, host.lang, undefined, 5);
        if (results.length === 0 && host.ai) return void ask(text);
        setFound(results);
        setUnsure(host.ai && !results.some(({ label }) => isMatch(text, label)) ? text : '');
        if (results.length === 0) toast.error(t('This address was not found.'));
      } catch {
        toast.error(t('The address search does not answer.'));
      }
      setBusy(false);
    },
    clear: () => setFound([]),
    list: found.length > 0 && (
      <ul aria-label={t('Address')} className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] p-1 shadow-lg">
        {found.map((entry, index) => (
          <li key={index}><button type="button" onClick={() => { setFound([]); onFound(entry); }} className="w-full rounded-[var(--radius-sm)] px-2 py-1.5 text-left text-[13px] hover:bg-[var(--color-bg-muted)]">{entry.label}</button></li>
        ))}
        {unsure && <li className="mt-1 border-t border-[var(--color-border)] pt-1"><button type="button" disabled={busy} onClick={() => void ask(unsure)} className="flex w-full items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-left text-[13px] hover:bg-[var(--color-bg-muted)]"><Sparkles className="size-3.5 shrink-0" aria-hidden />{t('Not listed? Search with AI')}</button></li>}
      </ul>
    ),
  };
}

function AddressSearch({ label, disabled, onFound }: { label: string; disabled: boolean; onFound: (found: Found) => void }) {
  const [text, setText] = useState('');
  const address = useAddress((found) => { setText(''); onFound(found); });
  return (
    <form onSubmit={(event) => { event.preventDefault(); void address.search(text); }} onKeyDown={(event) => { if (event.key === 'Escape') address.clear(); }} className="relative w-72 min-w-0">
      {address.busy ? <Loader2 className="absolute left-2.5 top-2 size-4 animate-spin" aria-hidden /> : <Search className="pointer-events-none absolute left-2.5 top-2 size-4 text-[var(--color-fg-muted)]" aria-hidden />}
      <Input value={text} onChange={(event) => { setText(event.target.value); address.clear(); }} placeholder={label} aria-label={label} disabled={disabled} className="h-8 pl-8 text-[13px]" />
      <div className="absolute inset-x-0 top-9 z-20">{address.list}</div>
    </form>
  );
}

function PlaceInspector({ place, collection, collections, set, flyTo, onDelete }: { place: Place; collection: Collection; collections: Collection[]; set: (change: Partial<Place>) => void; flyTo: (lat: number, lng: number) => void; onDelete: () => void }) {
  const search = useAddress(({ lat, lng }) => { set({ lat, lng }); flyTo(lat, lng); });
  async function chooseImage() {
    const image = await pickImage(t('Choose image'));
    if (image) set({ imageId: image.id, image: image.url });
  }
  const position = (axis: 'lat' | 'lng', limit: number, label: string) => (
    <Field label={label} htmlFor={axis}>
      <Input id={axis} type="number" step="any" min={-limit} max={limit} value={+place[axis].toFixed(6)} onChange={(event) => { const next = event.target.valueAsNumber; if (Math.abs(next) <= limit) set({ [axis]: next }); }} className="font-mono text-xs" />
    </Field>
  );
  return (
    <>
      <PaneHead><PaneTitle>{place.title || t('Place')}</PaneTitle><IconButton icon={Trash2} label={t('Delete place')} onClick={onDelete} /></PaneHead>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <Section title={t('Place')}>
          <Field label={t('Name')} htmlFor="title"><Input id="title" value={place.title} onChange={(event) => set({ title: event.target.value })} /></Field>
          <Field label={t('Collection')} htmlFor="collection">
            <Select value={String(place.collection)} onValueChange={(id) => set({ collection: Number(id) })}>
              <SelectTrigger id="collection"><SelectValue /></SelectTrigger>
              <SelectContent>{collections.map(({ id, name }) => <SelectItem key={id} value={String(id)}>{name}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <SwitchField label={t('Visible on maps')} htmlFor="visible"><Switch id="visible" checked={place.visible} onCheckedChange={(visible) => set({ visible })} /></SwitchField>
        </Section>
        <Section title={t('Address')}>
          <Field label={t('Address')} htmlFor="address"><Textarea id="address" rows={2} className="min-h-0" value={place.address} onChange={(event) => set({ address: event.target.value.replace(/\n/g, ' ') })} /></Field>
          <Button variant="outline" size="sm" disabled={!place.address.trim()} loading={search.busy} onClick={() => void search.search(place.address)}><Search />{t('Find address')}</Button>
          {search.list}
          <div className="grid grid-cols-2 gap-3">{position('lat', 90, t('Latitude'))}{position('lng', 180, t('Longitude'))}</div>
          <Hint>{t('Drag the marker to correct the position.')}</Hint>
        </Section>
        <Section title={t('Description')}>
          {place.image && <img src={place.image} alt="" className="aspect-video w-full rounded-[var(--radius-md)] object-cover" />}
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => void chooseImage()}><ImagePlus />{t('Choose image')}</Button>
            {place.image && <IconButton icon={X} label={t('Remove image')} onClick={() => set({ imageId: 0, image: '' })} />}
          </div>
          <Textarea aria-label={t('Description')} rows={4} value={place.description} onChange={(event) => set({ description: event.target.value })} />
        </Section>
        {collection.fields.length > 0 && (
          <Section title={collection.name}>
            {collection.fields.map(({ key, label, type }) => {
              const props = { id: `field-${key}`, value: place.values[key] ?? '', onChange: (event: { target: { value: string } }) => set({ values: { ...place.values, [key]: event.target.value } }) };
              return <Field key={key} label={label} htmlFor={props.id}>{type === 'textarea' ? <Textarea rows={3} {...props} /> : <Input type={type === 'phone' ? 'tel' : type} {...props} />}</Field>;
            })}
          </Section>
        )}
      </div>
    </>
  );
}

function CollectionInspector({ collection, set, onImport, onDelete }: { collection: Collection; set: (change: Partial<Collection>) => void; onImport: () => void; onDelete: () => void }) {
  const setField = (key: string, change: Partial<PlaceField>) => set({ fields: collection.fields.map((field) => field.key === key ? { ...field, ...change } : field) });
  return (
    <>
      <PaneHead><PaneTitle>{collection.name || t('Collection')}</PaneTitle><IconButton icon={Trash2} label={t('Delete collection')} onClick={onDelete} /></PaneHead>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <Section title={t('Collection')}>
          <Field label={t('Name')} htmlFor="name"><Input id="name" value={collection.name} onChange={(event) => set({ name: event.target.value })} /></Field>
          <ColorField label={t('Colour')} value={collection.color} onChange={(color) => set({ color })} />
          <div role="group" aria-label={t('Icon')} className="grid grid-cols-8 gap-1">
            {Object.keys(ICONS).map((name) => (
              <button key={name} type="button" aria-label={name} title={name} aria-pressed={collection.icon === name} onClick={() => set({ icon: name })} className={cn('grid aspect-square place-items-center rounded-[var(--radius-md)] transition-colors hover:bg-[var(--color-bg-muted)]', collection.icon === name && 'bg-[var(--color-ink)] text-[var(--color-ink-foreground)] hover:bg-[var(--color-ink)]')}><Icon name={name} className="size-4" /></button>
            ))}
          </div>
        </Section>
        <Section title={t('Import')}>
          <Hint>{t(host.ai ? 'Take over a list of places from a CSV file or any text.' : 'Take over a list of places from a CSV file.')}</Hint>
          <Button variant="outline" size="sm" onClick={onImport}><FileUp />{t(host.ai ? 'Import places' : 'Import CSV')}</Button>
        </Section>
        <Section title={t('Fields')}>
          <Hint>{t('Every place of this collection has these fields. Empty ones are not shown.')}</Hint>
          {collection.fields.map((field) => (
            <div key={field.key} className="flex items-center gap-1.5">
              <Input aria-label={t('Name of the field')} value={field.label} onChange={(event) => setField(field.key, { label: event.target.value })} className="h-8 px-2 text-[13px]" />
              <Select value={field.type} onValueChange={(type) => setField(field.key, { type: type as PlaceField['type'] })}>
                <SelectTrigger aria-label={t('Type')} className="h-8 w-28 shrink-0 px-2 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>{FIELD_TYPES.map(([type, name]) => <SelectItem key={type} value={type}>{t(name)}</SelectItem>)}</SelectContent>
              </Select>
              <IconButton icon={X} label={`${t('Remove field')}: ${field.label}`} className="!w-7 shrink-0" onClick={() => set({ fields: collection.fields.filter(({ key }) => key !== field.key) })} />
            </div>
          ))}
          <Button variant="outline" size="sm" onClick={() => set({ fields: [...collection.fields, { key: `f${Date.now().toString(36)}`, label: t('New field'), type: 'text' }] })}><Plus />{t('Add field')}</Button>
        </Section>
      </div>
    </>
  );
}
