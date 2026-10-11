import { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, ImagePlus, Locate, Monitor, Redo2, Smartphone, Tablet, Undo2, X } from 'lucide-react';
import { PaneHead, SHEET, Segments } from '@/components/Chrome';
import { Choice, Color, ConfigContext, Range, Toggle, withSetting, type Path } from '@/components/controls';
import { Editor, Hint, IconButton, Section } from '@/components/Editor';
import { MapCanvas } from '@/components/MapCanvas';
import { MapSketch } from '@/components/MapSketch';
import { Button } from '@/components/ui/button';
import { SwitchField } from '@/components/ui/field';
import { toast } from '@/components/ui/sonner';
import { Switch } from '@/components/ui/switch';
import { message, request, type Everything, type SavedMap } from '@/lib/api';
import { host, pickImage } from '@/lib/host';
import { t, type Key } from '@/lib/i18n';
import { PRESETS } from '@/lib/presets';
import { useData } from '@/lib/useData';
import { useHistory } from '@/lib/useHistory';
import { cn } from '@/lib/utils';
import type { ColorKey, Config, MapView } from '@/map/types';
import { copyShortcode, shortcode } from './Overview';

const COLOR_NAMES: Record<ColorKey, Key> = {
  land: 'Land', nature: 'Nature', water: 'Water', building: 'Buildings', road: 'Roads', highway: 'Motorways', outline: 'Edges and rail', border: 'Borders', label: 'Labels', halo: 'Label outline',
};
const WIDTHS = { desktop: null, tablet: 768, phone: 390 } as const;

export function MapEditor({ id }: { id: number }) {
  const { data, waiting } = useData();
  if (!data) return waiting;
  const map = data.maps.find((candidate) => candidate.id === id);
  if (!map) return <div className="grid h-full place-content-center justify-items-center gap-3"><p>{t('This map no longer exists.')}</p><Button asChild><a href="#/">{t('Maps')}</a></Button></div>;
  return <Loaded map={map} data={data} />;
}

function Loaded({ map, data }: { map: SavedMap; data: Everything }) {
  const { value, set, undo, redo, canUndo, canRedo } = useHistory({ title: map.title, config: map.config });
  const [saved, setSaved] = useState(value);
  const [saving, setSaving] = useState(false);
  const [left, setLeft] = useState<'styles' | 'places' | 'functions'>('styles');
  const [right, setRight] = useState<'map' | 'marker' | 'ui'>('map');
  const [device, setDevice] = useState<keyof typeof WIDTHS>('desktop');
  const [picked, setPicked] = useState<ColorKey | null>(null);
  const view = useRef<MapView | null>(null);
  const { config, title } = value;
  const change = (update: (config: Config) => Config, key: string) => set((now) => ({ ...now, config: update(now.config) }), key);

  async function save() {
    setSaving(true);
    try {
      await request('PUT', `/maps/${map.id}`, value);
      setSaved(value);
      toast.success(t('Saved.'));
    } catch (error) {
      toast.error(message(error));
    }
    setSaving(false);
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const field = event.target as HTMLElement;
      // Text fields have an undo of their own.
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'z' || field.matches?.('input:not([type=range],[type=color]), textarea')) return;
      event.preventDefault();
      if (event.shiftKey) redo(); else undo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo]);

  useEffect(() => { if (picked && right === 'map') document.querySelector('[data-highlighted]')?.scrollIntoView({ block: 'nearest' }); }, [picked, right]);

  const shown = useMemo(() => {
    const places = data.places.filter((place) => place.visible && (config.data.all || config.data.collections.includes(place.collection)));
    return { title: map.title, config, places, collections: data.collections.filter(({ id }) => places.some((place) => place.collection === id)), lang: host.lang, services: host.services };
  }, [data, config, map.title]);

  const chooseImage = async () => {
    const image = await pickImage(t('Choose image'));
    if (image) change((now) => withSetting(now, 'marker.image', image.url), 'marker.image');
  };

  const leftPanel = (
    <>
      <PaneHead className="pl-2">
        <Segments tabs className="flex-1" label={t('Content of the map')} value={left} onChange={setLeft} items={[{ key: 'styles', label: t('Styles') }, { key: 'places', label: t('Places') }, { key: 'functions', label: t('Functions') }]} />
      </PaneHead>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {left === 'styles' && (
          <div className="space-y-4 p-4">
            <Hint>{t('A style sets all colours. Change each of them on the right afterwards.')}</Hint>
            <div className="grid grid-cols-2 gap-3">
              {PRESETS.map((preset) => {
                const active = JSON.stringify(preset.colors) === JSON.stringify(config.colors);
                return (
                  <button key={preset.id} type="button" aria-pressed={active} onClick={() => change(preset.apply, `preset ${preset.id}`)} className="group text-left text-[13px]">
                    <MapSketch colors={preset.colors} marker={preset.apply(config).marker.color} className={cn('mb-1.5 block aspect-[4/3] w-full rounded-[var(--radius-md)] shadow-[0_0_0_1px_var(--color-border)] transition-shadow group-hover:shadow-[0_0_0_1px_var(--color-border-strong)]', active && '!shadow-[0_0_0_2px_var(--color-accent)]')} />
                    <span className={active ? 'font-medium' : ''}>{t(preset.name)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {left === 'places' && (
          <div className="space-y-4 p-4">
            {data.collections.length === 0 ? <Hint>{t('There are no places yet.')}</Hint> : <Toggle path="data.all" label={t('Show all collections')} hint={t('Collections you add later will appear too.')} />}
            {!config.data.all && data.collections.map((collection) => (
              <SwitchField
                key={collection.id} htmlFor={`collection-${collection.id}`} hint={t('{n} places', { n: data.places.filter((place) => place.collection === collection.id).length })}
                label={<span className="flex items-center gap-2 text-[13px] font-normal"><i className="size-2.5 rounded-full" style={{ background: collection.color }} />{collection.name}</span>}
              >
                <Switch id={`collection-${collection.id}`} checked={config.data.collections.includes(collection.id)} onCheckedChange={(on) => change((now) => withSetting(now, 'data.collections', on ? [...now.data.collections, collection.id] : now.data.collections.filter((other) => other !== collection.id)), `collection ${collection.id}`)} />
              </SwitchField>
            ))}
            <Button variant="outline" size="sm" asChild><a href="#/places/edit">{t('Edit places')}</a></Button>
          </div>
        )}
        {left === 'functions' && (
          <>
            <Section title={t('Find')}>
              <Toggle path="features.list" label={t('List of places')} />
              <Toggle path="features.search" label={t('Search')} hint={t('Finds places by text, and the nearest ones to an address.')} />
              <Toggle path="features.filter" label={t('Filter by collection')} hint={t('Appears with two or more collections.')} />
              <Toggle path="features.popup" label={t('Details on click')} />
            </Section>
            <Section title={t('Directions')}>
              <Choice path="features.route" label={t('Directions')} options={[['off', t('Off')], ['link', t('Link')], ['map', t('In the map')]]} />
              {config.features.route !== 'off' && <Hint>{config.features.route === 'link' ? t('Opens Google Maps with the place as destination.') : t('Draws the route by car, by bike or on foot, with distance and time.')}</Hint>}
            </Section>
            <Section title={t('Operation')}>
              <Toggle path="features.zoom" label={t('Zoom buttons')} />
              <Toggle path="features.fullscreen" label={t('Full screen')} />
              <Toggle path="features.locate" label={t('My location')} />
              <Toggle path="features.scale" label={t('Scale')} />
              <Toggle path="features.cooperative" label={t('Page scrolls past the map')} hint={t('Zooming needs Ctrl, moving on a phone two fingers.')} />
            </Section>
            <Section title={t('Privacy')}>
              <Toggle path="features.consent" label={t('Load only after consent')} hint={t('Visitors click a button before anything is loaded from the map service.')} />
            </Section>
          </>
        )}
      </div>
    </>
  );

  const { marker } = config;
  const rightPanel = (
    <>
      <PaneHead className="pl-2">
        <Segments tabs className="flex-1" label={t('Look of the map')} value={right} onChange={setRight} items={[{ key: 'map', label: t('Map') }, { key: 'marker', label: t('Markers') }, { key: 'ui', label: t('Interface') }]} />
      </PaneHead>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {right === 'map' && (
          <>
            <Section title={t('Colours')}>
              <Hint>{t('Click something in the map to find its colour.')}</Hint>
              <div>{(Object.keys(COLOR_NAMES) as ColorKey[]).map((key) => <Color key={key} path={`colors.${key}`} label={t(COLOR_NAMES[key])} highlighted={picked === key} />)}</div>
            </Section>
            <Section title={t('What is shown')}>
              <Toggle path="layers.labels" label={t('Place names')} />
              <Toggle path="layers.roadLabels" label={t('Street names')} />
              <Toggle path="layers.pois" label={t('Shops and sights')} />
              <Toggle path="layers.borders" label={t('Borders')} />
              <Toggle path="layers.rail" label={t('Railways')} />
              <Choice path="layers.buildings" label={t('Buildings')} options={[['off', t('Off')], ['flat', t('Flat')], ['3d', t('3D')]]} />
            </Section>
            <Section title={t('Section')}>
              <Toggle path="view.fit" label={t('Fit to the places')} />
              <Range path="view.pitch" label={t('Tilt')} unit="°" />
              <Range path="view.bearing" label={t('Rotation')} unit="°" />
              <Button variant="outline" size="sm" onClick={() => { const camera = view.current?.camera(); if (camera) change((now) => ({ ...now, view: { fit: false, ...camera } }), 'view'); }}><Locate />{t('Use the current view')}</Button>
            </Section>
          </>
        )}
        {right === 'marker' && (
          <>
            <Section title={t('Markers')}>
              <Choice path="marker.shape" label={t('Shape')} options={[['pin', t('Pin')], ['circle', t('Circle')], ['dot', t('Dot')], ['image', t('Image')]]} />
              {marker.shape === 'image' && (
                <div className="flex items-center gap-2">
                  {marker.image && <img src={marker.image} alt="" className="size-10 rounded-[var(--radius-md)] bg-[var(--color-bg-muted)] object-contain" />}
                  <Button variant="outline" size="sm" onClick={() => void chooseImage()}><ImagePlus />{t('Choose image')}</Button>
                  {marker.image && <IconButton icon={X} label={t('Remove image')} onClick={() => change((now) => withSetting(now, 'marker.image', ''), 'marker.image')} />}
                </div>
              )}
              <Range path="marker.size" label={t('Size')} />
              <Toggle path="marker.byCollection" label={t('Colour of the collection')} />
              <div>
                {!marker.byCollection && <Color path="marker.color" label={t('Colour')} />}
                <Color path="marker.iconColor" label={t('Icon and rim')} />
              </div>
              {(marker.shape === 'pin' || marker.shape === 'circle') && <Toggle path="marker.icon" label={t('Icon')} />}
            </Section>
            <Section title={t('Clusters')}>
              <Toggle path="marker.cluster" label={t('Combine close markers')} />
              {marker.cluster && <div><Color path="marker.clusterColor" label={t('Background')} /><Color path="marker.clusterText" label={t('Number')} /></div>}
            </Section>
          </>
        )}
        {right === 'ui' && (
          <>
            <Section title={t('List, details and buttons')}>
              <div>
                <Color path="ui.background" label={t('Background')} /><Color path="ui.text" label={t('Text')} />
                <Color path="ui.accent" label={t('Buttons and links')} /><Color path="ui.accentText" label={t('Text on buttons')} />
              </div>
              <Range path="ui.radius" label={t('Corners')} />
              <Range path="ui.fontSize" label={t('Text size')} />
              <Toggle path="ui.shadow" label={t('Shadows')} />
              <Hint>{t('The font is that of your website.')}</Hint>
            </Section>
            <Section title={t('Layout')}>
              <Range path="layout.height" label={t('Height')} />
              <Range path="layout.heightMobile" label={t('Height on phones')} />
              <Choice path="layout.panel" label={t('Side')} options={[['left', t('Left')], ['right', t('Right')]]} />
              <Range path="layout.panelWidth" label={t('Width of the list')} />
              <Range path="layout.radius" label={t('Outer corners')} />
            </Section>
          </>
        )}
      </div>
    </>
  );

  const width = WIDTHS[device];
  return (
    <ConfigContext.Provider value={{ config, set: (path: Path, next) => change((now) => withSetting(now, path, next), path) }}>
      <Editor
        back={{ href: '#/', label: t('Maps') }} dirty={value !== saved} saving={saving} onSave={() => void save()}
        title={<input value={title} onChange={(event) => { const next = event.target.value; set((now) => ({ ...now, title: next }), 'title'); }} aria-label={t('Name of the map')} className="h-8 w-56 min-w-0 rounded-[var(--radius-md)] border border-transparent bg-transparent px-1.5 font-medium hover:border-[var(--color-border)] focus-visible:border-[var(--color-accent)] focus-visible:ring-1 focus-visible:ring-[var(--color-accent)]" />}
        actions={(
          <>
            <IconButton icon={Undo2} label={t('Undo')} onClick={undo} disabled={!canUndo} />
            <IconButton icon={Redo2} label={t('Redo')} onClick={redo} disabled={!canRedo} />
            <button type="button" onClick={() => void copyShortcode(map.id)} title={t('Copy shortcode')} className="inline-flex h-8 items-center gap-2 rounded-[var(--radius-md)] bg-[var(--color-bg-muted)] px-2.5 font-mono text-[11px] hover:text-[var(--color-accent-text)] max-md:hidden">{shortcode(map.id)}<Copy className="size-3" aria-hidden /></button>
          </>
        )}
        view={<Segments label={t('Screen size')} className="w-32" value={device} onChange={setDevice} items={[{ key: 'desktop', label: t('Desktop'), icon: Monitor }, { key: 'tablet', label: t('Tablet'), icon: Tablet }, { key: 'phone', label: t('Phone'), icon: Smartphone }]} />}
        left={leftPanel} leftLabel={t('Content of the map')} right={rightPanel} rightLabel={t('Look of the map')} reveal={picked}
      >
        <div className="min-w-0 flex-1 overflow-auto p-4">
          <div className={cn(SHEET, 'mx-auto bg-white p-4 [color-scheme:light]')} style={{ maxWidth: width ?? undefined }}>
            <MapCanvas data={shown} view={view} hooks={{ onPick: (color) => { setPicked(color); setRight('map'); } }} />
          </div>
        </div>
      </Editor>
    </ConfigContext.Provider>
  );
}
