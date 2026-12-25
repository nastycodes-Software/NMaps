import { useEffect, useRef, useState } from 'react';
import { FileUp, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from '@/components/ui/sonner';
import { Textarea } from '@/components/ui/textarea';
import { interpret } from '@/lib/ai';
import { message, request } from '@/lib/api';
import { coordinate, decode, isMatch, joinAddress, parseCsv, portions } from '@/lib/csv';
import { host } from '@/lib/host';
import { t } from '@/lib/i18n';
import { geocode, type Found } from '@/map/geocode';
import type { Collection, Field, Place } from '@/map/types';

export type Imported = Omit<Place, 'id'> & { id: number | null };

const GUESSES: Array<[string, RegExp]> = [
  ['title', /^(name|firma|firmenname|händler|haendler|titel|title|company|dealer|store)$/i],
  ['address', /^(adresse|address|stra(ß|ss)e.*|street.*|plz|postleitzahl|zip.*|postcode|postal.*|ort|stadt|city|town|land|country)$/i],
  ['lat', /^(lat|latitude|breitengrad|breite)$/i],
  ['lng', /^(lng|lon|long|longitude|längengrad|laengengrad|länge)$/i],
  ['description', /^(beschreibung|description|info|text)$/i],
];
const FIELD_GUESSES: Array<[Field['type'], RegExp]> = [['phone', /tel|phone|fon/i], ['email', /mail/i], ['url', /web|url|homepage|internet/i]];

function guess(header: string, fields: Field[]): string {
  const same = fields.find(({ label, key }) => [label, key].some((name) => name.toLowerCase() === header.toLowerCase()));
  if (same) return `field:${same.key}`;
  const known = GUESSES.find(([, pattern]) => pattern.test(header));
  if (known) return known[0];
  const type = FIELD_GUESSES.find(([, pattern]) => pattern.test(header))?.[0];
  const field = type && fields.find((candidate) => candidate.type === type);
  return field ? `field:${field.key}` : 'skip';
}

const wait = (ms: number) => new Promise((resolve) => { window.setTimeout(resolve, ms); });
/** Addresses already asked for, so a second try after a failure goes on where the first one stopped. */
const known = new Map<string, { found: Found | null; certain: boolean }>();

/** Characters the AI reads at once, see `Assistant::TEXT`. */
const PORTION = 3000;

/** Reads a CSV file, or with AI any text, into a collection. Nothing is stored until the places are saved. */
export function ImportDialog({ collection, places, center, onImport, onClose }: {
  collection: Collection;
  /** Those of the collection: rows with the same name and address update them. */
  places: Place[];
  /** Where places without a known position are put. */
  center: () => { lat: number; lng: number };
  onImport: (places: Imported[], fields: Field[]) => void;
  onClose: () => void;
}) {
  const [rows, setRows] = useState<string[][]>([]);
  const [targets, setTargets] = useState<string[]>([]);
  const [progress, setProgress] = useState<{ done: number; all: number } | null>(null);
  const [text, setText] = useState('');
  const [reading, setReading] = useState(false);
  const stopped = useRef(false);
  useEffect(() => { stopped.current = false; return () => { stopped.current = true; }; }, []);
  const header = rows[0] ?? [];
  const body = rows.slice(1);

  async function read(file: File | undefined) {
    if (!file) return;
    const parsed = parseCsv(decode(await file.arrayBuffer()));
    if (parsed.length < 2) { toast.error(t('This file has no rows. The first line must hold the column names.')); return; }
    setRows(parsed);
    setTargets(parsed[0]!.map((name) => guess(name, collection.fields)));
  }

  /** The AI turns a text into the same table a file has. */
  async function readText() {
    setReading(true);
    try {
      const found: string[][] = [];
      for (const part of portions(text, PORTION)) {
        found.push(...(await request<{ rows: string[][] }>('POST', '/ai/places', { text: part, fields: collection.fields.map(({ label }) => label) })).rows);
        if (stopped.current) return;
      }
      if (found.length) {
        setRows([[t('Name'), t('Address'), t('Description'), ...collection.fields.map(({ label }) => label)], ...found]);
        setTargets(['title', 'address', 'description', ...collection.fields.map(({ key }) => `field:${key}`)]);
      } else toast.error(t('No places with an address were found in this text.'));
    } catch (error) {
      if (!stopped.current) toast.error(message(error));
    }
    setReading(false);
  }

  async function locate(address: string) {
    if (!known.has(address)) {
      // The free service asks for restraint.
      await wait(1000);
      const ask = () => geocode(host.services.geocoder, address, host.lang);
      const [found] = await ask().catch(async () => { await wait(5000); return ask(); });
      const certain = !!found && isMatch(address, found.label);
      // Without an answer of the AI the guess of the geocoder stays.
      const [meant] = certain || !host.ai ? [] : await interpret(address, 1).catch(() => []);
      known.set(address, { found: meant ?? found ?? null, certain });
    }
    return known.get(address)!;
  }

  async function run() {
    const created: Field[] = [];
    const fieldOf = targets.map((target, column) => {
      if (target !== 'new') return target.startsWith('field:') ? target.slice(6) : null;
      const label = header[column] || t('New field');
      const field: Field = { key: `f${Date.now().toString(36)}${column}`, label, type: FIELD_GUESSES.find(([, pattern]) => pattern.test(label))?.[0] ?? 'text' };
      created.push(field);
      return field.key;
    });
    const entries = new Map<string, Imported>();
    let review = 0;
    try {
      for (const [index, row] of body.entries()) {
        setProgress({ done: index, all: body.length });
        const cells = (target: string) => row.filter((_, column) => targets[column] === target);
        const address = joinAddress(cells('address'));
        const title = cells('title').filter(Boolean).join(' ') || address;
        if (!title) continue;
        const id = `${title}\n${address}`.toLowerCase();
        const old = entries.get(id) ?? places.find((place) => `${place.title}\n${place.address}`.toLowerCase() === id);
        const lat = coordinate(cells('lat')[0] ?? '', 90);
        const lng = coordinate(cells('lng')[0] ?? '', 180);
        let position = lat !== null && lng !== null ? { lat, lng } : old && { lat: old.lat, lng: old.lng };
        let visible = old?.visible ?? true;
        if (!position) {
          const { found, certain } = address ? await locate(address) : { found: null, certain: false };
          if (stopped.current) return;
          if (!certain) { visible = false; review++; }
          position = found ? { lat: found.lat, lng: found.lng } : center();
        }
        const values = { ...old?.values };
        row.forEach((cell, column) => { const key = fieldOf[column]; if (key && cell) values[key] = cell; });
        entries.set(id, {
          id: old?.id ?? null, title, address, visible, collection: collection.id, ...position, values,
          description: cells('description').filter(Boolean).join('\n') || (old?.description ?? ''), imageId: old?.imageId ?? 0, image: old?.image ?? '',
        });
      }
    } catch {
      setProgress(null);
      toast.error(t('The address search does not answer. Nothing was imported. Try again to go on from here.'));
      return;
    }
    onImport([...entries.values()], created);
    toast.success(t('{n} places were read. Check them and save.', { n: entries.size }));
    if (review) toast.warning(t('{n} addresses were not found for certain. These places are hidden until you check them.', { n: review }), { duration: Infinity, closeButton: true });
    onClose();
  }

  const options: Array<[string, string]> = [
    ['skip', t('Do not import')], ['title', t('Name')], ['address', t('Address')], ['lat', t('Latitude')], ['lng', t('Longitude')], ['description', t('Description')],
    ...collection.fields.map(({ key, label }): [string, string] => [`field:${key}`, label]), ['new', t('As a new field')],
  ];
  const ready = targets.includes('title') && (targets.includes('address') || (targets.includes('lat') && targets.includes('lng')));

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>{t(host.ai ? 'Import places into “{name}”' : 'Import CSV into “{name}”', { name: collection.name })}</DialogTitle>
          <DialogDescription>{t('Exported from Excel or another program. The first line holds the column names.')}</DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4">
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-[var(--radius-md)] border border-dashed border-[var(--color-border-strong)] p-4 text-sm focus-within:border-[var(--color-accent)] hover:bg-[var(--color-bg-muted)]">
            <FileUp className="size-4" aria-hidden />{rows.length ? t('Choose another file') : t('Choose CSV file')}
            <input type="file" accept=".csv,.txt,text/csv" className="sr-only" disabled={progress !== null || reading} onChange={(event) => { void read(event.target.files?.[0]); event.target.value = ''; }} />
          </label>
          {host.ai && rows.length === 0 && (
            <div className="space-y-2">
              <label htmlFor="import-text" className="block text-sm font-medium">{t('Or paste any text')}</label>
              <Textarea id="import-text" rows={7} value={text} disabled={reading} onChange={(event) => setText(event.target.value)} placeholder={t('A list from an e-mail, a contact page, an imprint …')} />
              <div className="flex items-center justify-between gap-4">
                <p role="status" className="text-[13px] text-[var(--color-fg-muted)]">{t(reading ? 'The AI is reading. This can take a minute.' : 'The AI finds names, addresses and contact details in it. The text goes to the AI provider of your WordPress.')}</p>
                <Button variant="outline" size="sm" className="shrink-0" disabled={!text.trim()} loading={reading} onClick={() => void readText()}><Sparkles />{t('Read with AI')}</Button>
              </div>
            </div>
          )}
          {rows.length > 0 && (
            <>
              <p className="text-[13px] text-[var(--color-fg-muted)]">{t('Choose what each column holds. Street, postcode and city may all be “Address”.')}</p>
              <ul className="divide-y divide-[var(--color-border)]">
                {header.map((name, column) => (
                  <li key={column} className="flex items-center gap-3 py-2">
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{name || '–'}</span><span className="block truncate text-xs text-[var(--color-fg-muted)]">{body.find((row) => row[column])?.[column] ?? '–'}</span></span>
                    <Select value={targets[column]} disabled={progress !== null} onValueChange={(target) => setTargets((now) => now.map((old, index) => index === column ? target : old))}>
                      <SelectTrigger aria-label={name || String(column + 1)} className="w-52 shrink-0"><SelectValue /></SelectTrigger>
                      <SelectContent>{options.map(([key, label]) => <SelectItem key={key} value={key}>{label}</SelectItem>)}</SelectContent>
                    </Select>
                  </li>
                ))}
              </ul>
              <p role="status" className="text-[13px] text-[var(--color-fg-muted)]">
                {progress ? t('Row {n} of {all}. Keep this window open.', { n: progress.done + 1, all: progress.all })
                  : ready ? t('Without coordinates, each address is looked up, about one per second. Rows with the name and address of an existing place update it.')
                    : t('A name and an address, or latitude and longitude, are needed.')}
              </p>
            </>
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{t('Cancel')}</Button>
          <Button onClick={() => void run()} disabled={!ready} loading={progress !== null}>{t('Import {n} rows', { n: body.length })}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
