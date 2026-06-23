import maplibregl from 'maplibre-gl';
import { Bike, Car, Footprints, type IconNode } from 'lucide';
import maplibreCss from 'maplibre-gl/dist/maplibre-gl.css?inline';
import css from './map.css?inline';
import { distance, geocode } from './geocode';
import { draw, icon } from './icons';
import { buildStyle } from './style';
import { translator } from './text';
import type { ColorKey, Hooks, MapData, MapView, Place } from './types';

type Point = { lat: number; lng: number };
type Attributes = Record<string, string | boolean | EventListener | undefined>;

const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };
const PIN = '<svg class="shape" viewBox="0 0 24 30" aria-hidden="true"><path d="M12 0C5.4 0 0 5.3 0 11.8 0 20.5 12 30 12 30s12-9.5 12-18.2C24 5.3 18.6 0 12 0Z"/></svg>';
const PROFILES: Array<['car' | 'bike' | 'foot', 'By car' | 'By bike' | 'On foot', IconNode]> = [['car', 'By car', Car], ['bike', 'By bike', Bike], ['foot', 'On foot', Footprints]];

/** An element. Text is always set as text, so nothing somebody typed becomes HTML. */
function h<K extends keyof HTMLElementTagNameMap>(tag: K, attributes: Attributes = {}, ...children: Array<Node | string | null | false>): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (typeof value === 'function') element.addEventListener(name, value);
    else if (value !== undefined && value !== false) element.setAttribute(name, value === true ? '' : value);
  }
  element.append(...children.filter((child): child is Node | string => child !== null && child !== false));
  return element;
}

const isDark = (hex: string) => [1, 3, 5].reduce((sum, at, i) => sum + parseInt(hex.slice(at, at + 2), 16) * [0.3, 0.59, 0.11][i]!, 0) < 128;

/** Draws a map into an element. It lives in a shadow root, so neither the theme nor the map changes the other's look. */
export function mount(host: HTMLElement, initial: MapData, hooks: Hooks = {}): MapView {
  const t = translator(initial.lang);
  const locale = initial.lang === 'de' ? 'de-DE' : 'en-GB';
  const editsPlaces = !!hooks.onSelect;
  let data = initial;

  // ── Frame ───────────────────────────────────────────────────
  const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
  const canvas = h('div', { class: 'canvas' });
  const panel = h('section', { class: 'panel', 'aria-label': t('Search place or address') });
  const frame = h('div', { class: editsPlaces ? 'frame fill' : 'frame' }, panel, canvas);
  // Places are edited on a map as large as its surroundings.
  if (editsPlaces) host.style.height = '100%';
  root.replaceChildren(h('style', {}, maplibreCss + css), h('div', { class: 'nm' }, frame));

  function paint() {
    const { ui, layout, marker } = data.config;
    for (const [name, value] of Object.entries({
      bg: ui.background, text: ui.text, accent: ui.accent, 'on-accent': ui.accentText,
      muted: `color-mix(in srgb, ${ui.text} 65%, ${ui.background})`, line: `color-mix(in srgb, ${ui.text} 12%, ${ui.background})`, fill: `color-mix(in srgb, ${ui.text} 6%, ${ui.background})`,
      radius: `${ui.radius}px`, size: `${ui.fontSize}px`, shadow: ui.shadow ? '0 1px 2px rgb(0 0 0 / .12), 0 8px 24px -8px rgb(0 0 0 / .3)' : '0 0 0 1px var(--nm-line)',
      ctrl: isDark(ui.background) ? 'invert(1)' : 'none',
      height: `${layout.height}px`, 'height-mobile': `${layout.heightMobile}px`, panel: `${layout.panelWidth}px`, outer: `${layout.radius}px`,
      icon: marker.iconColor, cluster: marker.clusterColor, 'cluster-text': marker.clusterText,
    })) host.style.setProperty(`--nm-${name}`, value);
    frame.classList.toggle('right', layout.panel === 'right');
  }
  paint();

  // ── State ───────────────────────────────────────────────────
  let query = '';
  let chosen: number | null = null;
  let origin: (Point & { label: string }) | null = null;
  let target: Place | null = null;
  let selected: number | null = null;
  let route: GeoJSON.FeatureCollection = EMPTY;

  /** In a narrow column the panel stands below the map (`map.css`), so one of them may be out of sight. */
  const stacked = () => host.offsetWidth <= 560;
  const reveal = (element: HTMLElement) => { if (stacked()) element.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };

  const collection = (place: Place) => data.collections.find(({ id }) => id === place.collection);
  const color = (place: Place) => (data.config.marker.byCollection && collection(place)?.color) || data.config.marker.color;

  function matches(): Place[] {
    const words = query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
    const found = data.places.filter((place) => {
      if (chosen !== null && place.collection !== chosen) return false;
      const text = [place.title, place.address, place.description, ...Object.values(place.values)].join(' ').toLocaleLowerCase();
      return words.every((word) => text.includes(word));
    });
    const from = origin;
    return from ? found.sort((a, b) => distance(from, a) - distance(from, b)) : found;
  }

  const features = (): GeoJSON.FeatureCollection => ({
    type: 'FeatureCollection',
    features: (target ? [target] : matches()).map(({ id, lat, lng }) => ({ type: 'Feature', properties: { id }, geometry: { type: 'Point', coordinates: [lng, lat] } })),
  });
  const style = () => buildStyle(data.config, data.lang, data.services, features(), route);

  // ── Map ─────────────────────────────────────────────────────
  const { view } = data.config;
  let map: maplibregl.Map;
  try {
    map = new maplibregl.Map({
      container: canvas,
      style: style(),
      center: [view.lng, view.lat], zoom: view.zoom, pitch: view.pitch, bearing: view.bearing,
      cooperativeGestures: data.config.features.cooperative,
      attributionControl: false,
      locale: {
        'Map.Title': data.title || t('Map'),
        'NavigationControl.ZoomIn': t('Zoom in'), 'NavigationControl.ZoomOut': t('Zoom out'), 'NavigationControl.ResetBearing': t('Reset north'),
        'FullscreenControl.Enter': t('Full screen'), 'FullscreenControl.Exit': t('Leave full screen'),
        'GeolocateControl.FindMyLocation': t('Show my location'), 'GeolocateControl.LocationNotAvailable': t('Location not available'),
        'AttributionControl.ToggleAttribution': t('Sources'), 'Popup.Close': t('Close'),
        'CooperativeGesturesHandler.WindowsHelpText': t('Use Ctrl + scroll to zoom the map'),
        'CooperativeGesturesHandler.MacHelpText': t('Use ⌘ + scroll to zoom the map'),
        'CooperativeGesturesHandler.MobileHelpText': t('Use two fingers to move the map'),
      },
    });
  } catch (error) {
    // Without WebGL the places are still useful as a list.
    console.error('NMaps', error);
    canvas.replaceChildren(h('p', { class: 'note' }, t('This browser cannot draw the map because WebGL is switched off.')));
    panel.replaceChildren(h('ul', { class: 'scroll' }, ...data.places.map((place) => h('li', { class: 'note' }, `${place.title}, ${place.address}`))));
    return { update() {}, select() {}, camera: () => view, flyTo() {}, destroy: () => root.replaceChildren() };
  }

  let ready = false;
  /** Brings the drawn map in line with the state. MapLibre compares the styles and changes only what differs. */
  const restyle = () => { if (ready) map.setStyle(style()); };
  map.once('style.load', () => { ready = true; restyle(); });
  map.on('error', ({ error }) => console.warn('NMaps', error));

  let controls: maplibregl.IControl[] = [];
  function placeControls() {
    controls.forEach((control) => map.removeControl(control));
    controls = [];
    const { features: on, layout } = data.config;
    const add = (control: maplibregl.IControl, position: maplibregl.ControlPosition) => { map.addControl(control, position); controls.push(control); };
    const side = layout.panel === 'left' ? 'right' : 'left';
    // The sources have to be named: it is the licence of the map data.
    add(new maplibregl.AttributionControl({ compact: true, customAttribution: on.route === 'map' ? 'Routing: <a href="https://routing.openstreetmap.de/about.html" target="_blank" rel="noopener">FOSSGIS</a>' : undefined }), 'bottom-right');
    if (on.zoom) add(new maplibregl.NavigationControl({ visualizePitch: true }), `top-${side}`);
    if (on.fullscreen) add(new maplibregl.FullscreenControl({ container: frame }), `top-${side}`);
    if (on.locate) {
      const locate = new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true } });
      locate.on('geolocate', ({ coords }: GeolocationPosition) => setOrigin({ lat: coords.latitude, lng: coords.longitude, label: t('your location') }));
      add(locate, `top-${side}`);
    }
    if (on.scale) add(new maplibregl.ScaleControl(), 'bottom-left');
    map.cooperativeGestures[on.cooperative ? 'enable' : 'disable']();
  }
  placeControls();

  /** All of these places, or the stored view if there are none. */
  function fit(places: Point[], animate = true) {
    const bounds = new maplibregl.LngLatBounds();
    places.forEach(({ lng, lat }) => bounds.extend([lng, lat]));
    if (bounds.isEmpty()) return;
    const floating = panel.classList.contains('float') && !panel.hidden && !stacked() ? data.config.layout.panelWidth : 0;
    const side = data.config.layout.panel;
    // On a small map generous margins would leave no room for the places.
    const margin = Math.min(64, canvas.clientWidth / 6, canvas.clientHeight / 6);
    map.fitBounds(bounds, {
      padding: { top: margin, bottom: margin, left: margin + (side === 'left' ? floating : 0), right: margin + (side === 'right' ? floating : 0) },
      maxZoom: 14, animate, pitch: data.config.view.pitch, bearing: data.config.view.bearing,
    });
  }
  function resetView(animate: boolean) {
    const { view: to } = data.config;
    if (to.fit && data.places.length) fit(data.places, animate);
    else map[animate ? 'easeTo' : 'jumpTo']({ center: [to.lng, to.lat], zoom: to.zoom, pitch: to.pitch, bearing: to.bearing });
  }

  // ── Markers ─────────────────────────────────────────────────
  const markers = new Map<string, maplibregl.Marker>();
  let dragging = false;
  const popup = new maplibregl.Popup({ maxWidth: 'none', focusAfterOpen: false });
  popup.on('close', () => { if (!editsPlaces) mark(null); });

  function clearMarkers() {
    markers.forEach((marker) => marker.remove());
    markers.clear();
  }

  function placeMarker(place: Place): maplibregl.Marker {
    const { marker } = data.config;
    const look = marker.shape === 'image' && !marker.image ? 'pin' : marker.shape;
    const inner = h('span');
    if (look === 'image') inner.append(h('img', { src: marker.image, alt: '' }));
    if (look === 'pin') inner.innerHTML = PIN;
    if ((look === 'pin' || look === 'circle') && marker.icon) {
      const symbol = icon(collection(place)?.icon ?? '');
      symbol.classList.add('icon');
      inner.append(symbol);
    }
    const element = h('button', { type: 'button', class: `marker ${look}${place.visible ? '' : ' hidden'}${place.id === selected ? ' active' : ''}`, 'aria-label': place.title, title: place.title, 'data-id': String(place.id) }, inner);
    element.style.setProperty('--s', `${look === 'dot' ? marker.size / 2 : marker.size}px`);
    element.style.setProperty('--c', color(place));
    element.addEventListener('click', (event) => { event.stopPropagation(); if (editsPlaces) hooks.onSelect!(place.id); else choose(place.id); });
    const result = new maplibregl.Marker({ element, anchor: look === 'pin' || look === 'image' ? 'bottom' : 'center', draggable: editsPlaces }).setLngLat([place.lng, place.lat]);
    result.on('dragstart', () => { dragging = true; });
    result.on('dragend', () => { dragging = false; const { lat, lng } = result.getLngLat(); hooks.onMove?.(place.id, lat, lng); });
    return result;
  }

  function clusterMarker(id: number, count: number, position: maplibregl.LngLatLike): maplibregl.Marker {
    const element = h('button', { type: 'button', class: 'cluster', 'aria-label': t('{n} places, zoom in', { n: count }) }, String(count));
    element.style.setProperty('--s', `${Math.round(30 + Math.min(count, 100) ** 0.5 * 2.5)}px`);
    element.addEventListener('click', async (event) => {
      event.stopPropagation();
      const zoom = await map.getSource<maplibregl.GeoJSONSource>('places')!.getClusterExpansionZoom(id);
      map.easeTo({ center: position, zoom });
    });
    return new maplibregl.Marker({ element }).setLngLat(position);
  }

  /** MapLibre computes which places and clusters are in view; each gets one HTML marker, for its look and for the keyboard. */
  function syncMarkers() {
    if (dragging || !map.getSource('places') || !map.isSourceLoaded('places')) return;
    const seen = new Set<string>();
    for (const feature of map.querySourceFeatures('places')) {
      const { id, cluster_id: cluster, point_count: count } = feature.properties as { id?: number; cluster_id?: number; point_count?: number };
      const key = cluster !== undefined ? `c${cluster}` : `p${id}`;
      if (seen.has(key)) continue;
      const place = data.places.find((candidate) => candidate.id === id);
      if (cluster === undefined && !place) continue;
      seen.add(key);
      if (!markers.has(key)) markers.set(key, (place ? placeMarker(place) : clusterMarker(cluster!, count!, (feature.geometry as GeoJSON.Point).coordinates as [number, number])).addTo(map));
    }
    markers.forEach((marker, key) => { if (!seen.has(key)) { marker.remove(); markers.delete(key); } });
  }
  map.on('render', syncMarkers);

  // ── Selection ───────────────────────────────────────────────
  function mark(id: number | null) {
    selected = id;
    canvas.querySelectorAll('.marker').forEach((element) => element.classList.toggle('active', element.getAttribute('data-id') === String(id)));
    panel.querySelectorAll('.item').forEach((element) => {
      const current = element.getAttribute('data-id') === String(id);
      element.setAttribute('aria-current', String(current));
      if (current) element.scrollIntoView({ block: 'nearest' });
    });
  }

  function choose(id: number, fly = false) {
    const place = data.places.find((candidate) => candidate.id === id);
    if (!place) return;
    popup.remove();
    mark(id);
    const { marker, features: on } = data.config;
    if (fly) {
      reveal(canvas);
      // Lower than the middle, so the details fit above.
      map.flyTo({ center: [place.lng, place.lat], zoom: Math.max(map.getZoom(), 14), offset: [0, on.popup ? canvas.clientHeight / 4 : 0] });
    }
    if (!on.popup) return;
    const up = marker.shape === 'pin' || marker.shape === 'image' ? marker.size : marker.size / 2;
    popup.setOffset({ center: [0, 0], top: [0, 6], 'top-left': [0, 6], 'top-right': [0, 6], bottom: [0, -up - 4], 'bottom-left': [0, -up - 4], 'bottom-right': [0, -up - 4], left: [marker.size / 2, -up / 2], right: [-marker.size / 2, -up / 2] })
      .setLngLat([place.lng, place.lat]).setDOMContent(card(place)).addTo(map);
    if (fly) return;
    // Bring details that reach over the edge into view.
    const box = popup.getElement().getBoundingClientRect();
    const edge = canvas.getBoundingClientRect();
    const beyond = (from: number, to: number, min: number, max: number) => from < min + 10 ? from - min - 10 : to > max - 10 ? to - max + 10 : 0;
    const by: [number, number] = [beyond(box.left, box.right, edge.left, edge.right), beyond(box.top, box.bottom, edge.top, edge.bottom)];
    if (by[0] || by[1]) map.panBy(by);
  }

  const external = (place: Place) => `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}`;

  function card(place: Place): HTMLElement {
    const values = (collection(place)?.fields ?? []).flatMap(({ key, label, type }) => {
      const value = place.values[key];
      if (!value) return [];
      const href = type === 'phone' ? `tel:${value.replace(/[^\d+]/g, '')}` : type === 'email' ? `mailto:${value}` : type === 'url' && /^https?:\/\//i.test(value) ? value : null;
      const shown = type === 'url' ? value.replace(/^https?:\/\/(www\.)?|\/$/gi, '') : value;
      return [h('div', {}, h('dt', {}, label), h('dd', {}, href ? h('a', { href, ...(type === 'url' && { target: '_blank', rel: 'noopener' }) }, shown) : shown))];
    });
    const mode = data.config.features.route;
    return h('div', { class: 'card', style: `max-height:${Math.min(340, canvas.clientHeight - data.config.marker.size - 40)}px` },
      place.image !== '' && h('img', { src: place.image, alt: '' }),
      h('div', {},
        h('div', { class: 'title' }, place.title),
        place.address !== '' && h('p', { class: 'muted' }, place.address),
        place.description !== '' && h('p', {}, place.description),
        values.length > 0 && h('dl', {}, ...values),
        mode === 'link' && h('a', { class: 'button', href: external(place), target: '_blank', rel: 'noopener' }, t('Directions')),
        mode === 'map' && h('button', { type: 'button', class: 'button', click: () => plan(place) }, t('Directions')),
      ));
  }

  // ── Panel ───────────────────────────────────────────────────
  const results = h('div', { class: 'scroll' });

  function refresh() {
    clearMarkers();
    if (selected !== null && !matches().some(({ id }) => id === selected)) popup.remove();
    restyle();
    drawResults();
  }

  function setOrigin(next: typeof origin) {
    origin = next;
    query = '';
    if (target) return;
    drawPanel();
    refresh();
    // The point itself and the places next to it.
    if (next) fit([next, ...matches().slice(0, 3)]);
  }

  async function near(text: string) {
    const show = (message: 'This address was not found.' | 'The search does not answer. Try again later.') => { results.classList.remove('quiet'); results.replaceChildren(h('p', { class: 'note error', role: 'alert' }, t(message))); };
    try {
      const [found] = await geocode(data.services.geocoder, text, data.lang, map.getCenter());
      if (found) setOrigin(found);
      else show('This address was not found.');
    } catch {
      show('The search does not answer. Try again later.');
    }
  }

  const kilometres = (km: number) => `${km.toLocaleString(locale, { maximumFractionDigits: km < 10 ? 1 : 0 })} km`;

  function drawResults() {
    if (target) return;
    const { list } = data.config.features;
    const found = matches();
    // Without a list only a search shows results.
    results.classList.toggle('quiet', !list && !query && !origin);
    const text = query.trim();
    results.replaceChildren(
      ...(origin ? [h('p', { class: 'note' }, `${t('Near {q}', { q: origin.label })} `, h('button', { type: 'button', class: 'link', click: () => { setOrigin(null); resetView(true); } }, t('Clear search')))]
        : [h('p', { class: 'note', role: 'status' }, found.length === 0 ? t('No places found.') : found.length === 1 ? t('1 place') : t('{n} places', { n: found.length }))]),
      ...(text ? [h('p', { class: 'note' }, h('button', { type: 'button', class: 'link', click: () => void near(text) }, t('Show places near “{q}”', { q: text })))] : []),
      h('ul', {}, ...found.map((place) => {
        const badge = h('span', { class: 'badge' }, icon(collection(place)?.icon ?? ''));
        badge.style.setProperty('--c', color(place));
        return h('li', {}, h('button', { type: 'button', class: 'item', 'data-id': String(place.id), 'aria-current': String(place.id === selected), click: () => choose(place.id, true) },
          badge,
          h('div', {}, h('b', {}, place.title), h('span', {}, place.address)),
          origin && h('em', {}, kilometres(distance(origin, place)))));
      })),
    );
  }

  function drawPanel() {
    const { list, search, filter } = data.config.features;
    const chips = filter && data.collections.length > 1;
    panel.hidden = !list && !search && !chips;
    panel.classList.toggle('float', !list);
    const input = h('input', { type: 'search', placeholder: t('Search place or address'), 'aria-label': t('Search place or address'), input: () => { query = input.value; refresh(); } });
    input.value = query;
    const form = h('form', { class: 'search', role: 'search', submit: (event) => { event.preventDefault(); if (input.value.trim()) void near(input.value.trim()); } }, input);
    const group = h('div', { class: 'chips', role: 'group' }, ...[null, ...data.collections].map((item) => {
      const chip = h('button', { type: 'button', class: 'chip', 'aria-pressed': String(chosen === (item?.id ?? null)), click: () => { chosen = item?.id ?? null; drawPanel(); refresh(); fit(matches()); } }, item && data.config.marker.byCollection ? h('i') : null, item?.name ?? t('All'));
      if (item) chip.style.setProperty('--c', item.color);
      return chip;
    }));
    panel.replaceChildren(...(search || chips ? [h('div', { class: 'head' }, search && form, chips && group)] : []), results);
    drawResults();
  }

  // ── Route ───────────────────────────────────────────────────
  let startMarker: maplibregl.Marker | null = null;

  function setRoute(coordinates: Array<[number, number]> | null) {
    startMarker?.remove();
    startMarker = null;
    route = coordinates ? { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates } }] } : EMPTY;
    if (coordinates) {
      startMarker = new maplibregl.Marker({ element: h('div', { class: 'start' }) }).setLngLat(coordinates[0]!).addTo(map);
      reveal(canvas);
      fit(coordinates.map(([lng, lat]) => ({ lng, lat })));
    }
    restyle();
  }

  function plan(place: Place) {
    popup.remove();
    target = place;
    clearMarkers();
    restyle();
    let profile: (typeof PROFILES)[number][0] = 'car';
    let from: (Point & { label: string }) | null = origin;
    let request = 0;
    const output = h('div', { role: 'status' });
    const say = (message: string, error = false) => output.replaceChildren(h('p', error ? { class: 'note error' } : { class: 'result' }, message));
    const input = h('input', { type: 'text', placeholder: t('Start address'), 'aria-label': t('Start address'), autocomplete: 'street-address', input: () => { from = null; } });
    if (from) input.value = from.label === t('your location') ? t('My location') : from.label;

    async function calculate() {
      const current = ++request;
      try {
        from ??= (await geocode(data.services.geocoder, input.value, data.lang, place))[0] ?? null;
        if (current !== request) return;
        if (!from) return say(t('This address was not found.'), true);
        // The geocoder guesses when it does not know an address: show what it took.
        if (from.label !== t('your location')) input.value = from.label;
        const url = data.services.router.replace('{profile}', profile).replace('{from}', `${from.lng},${from.lat}`).replace('{to}', `${place.lng},${place.lat}`);
        // The router answers "no route" with status 400 and the same JSON.
        const { routes: [best] = [] } = await (await fetch(url)).json() as { routes?: Array<{ distance: number; duration: number; geometry: { coordinates: Array<[number, number]> } }> };
        if (current !== request) return;
        if (!best) { setRoute(null); return say(t('No route was found.'), true); }
        const minutes = Math.max(1, Math.round(best.duration / 60));
        say(`${kilometres(best.distance / 1000)} · ${minutes < 60 ? t('{n} min', { n: minutes }) : t('{h} h {n} min', { h: Math.floor(minutes / 60), n: minutes % 60 })}`);
        setRoute(best.geometry.coordinates);
      } catch {
        if (current === request) say(t('The search does not answer. Try again later.'), true);
      }
    }
    const modes = PROFILES.map(([key, label, symbol]) => h('button', {
      type: 'button', 'aria-label': t(label), title: t(label), 'aria-pressed': String(key === profile),
      click: () => { profile = key; modes.forEach((mode, index) => mode.setAttribute('aria-pressed', String(PROFILES[index]![0] === key))); if (input.value.trim()) void calculate(); },
    }, draw(symbol)));

    panel.hidden = false;
    panel.replaceChildren(h('form', { class: 'route', submit: (event) => { event.preventDefault(); if (input.value.trim()) void calculate(); } },
      h('button', { type: 'button', class: 'link', click: () => { request++; endRoute(); choose(place.id); } }, `← ${t('Back')}`),
      h('p', {}, h('span', { class: 'muted' }, `${t('To')} `), h('span', { class: 'title' }, place.title)),
      input,
      h('button', {
        type: 'button', class: 'link', click: () => navigator.geolocation?.getCurrentPosition(({ coords }) => {
          from = { lat: coords.latitude, lng: coords.longitude, label: t('your location') };
          input.value = t('My location');
          void calculate();
        }, () => say(t('Your location is not available.'), true)),
      }, t('Use my location')),
      h('div', { class: 'modes', role: 'group' }, ...modes),
      h('button', { class: 'button' }, t('Show route')),
      output,
      h('a', { href: external(place), target: '_blank', rel: 'noopener' }, t('Open in Google Maps')),
    ));
    reveal(panel);
    if (from) void calculate(); else input.focus({ preventScroll: true });
  }

  function endRoute() {
    target = null;
    setRoute(null);
    drawPanel();
    refresh();
  }

  drawPanel();
  resetView(false);

  // ── Editors ─────────────────────────────────────────────────
  map.on('click', ({ point, lngLat }) => {
    hooks.onClick?.(lngLat.lat, lngLat.lng);
    if (hooks.onPick) {
      const top = map.queryRenderedFeatures([[point.x - 3, point.y - 3], [point.x + 3, point.y + 3]]).find(({ layer }) => layer.metadata);
      hooks.onPick((top?.layer.metadata as { color: ColorKey } | undefined)?.color ?? 'land');
    }
  });
  // The editor changes the width of the canvas without a window event.
  const watcher = new ResizeObserver(() => map.resize());
  watcher.observe(canvas);

  return {
    update(next) {
      const before = data;
      data = next;
      const changed = (pick: (from: MapData) => unknown) => JSON.stringify(pick(before)) !== JSON.stringify(pick(next));
      paint();
      if (changed(({ config }) => [config.features, config.layout])) placeControls();
      if (changed(({ config, places, collections }) => [config.features, config.marker, config.layout, places, collections])) {
        if (!editsPlaces) popup.remove();
        if (target) endRoute();
        if (chosen !== null && (!next.config.features.filter || !next.collections.some(({ id }) => id === chosen))) chosen = null;
        if (!next.config.features.search) query = '';
        drawPanel();
        clearMarkers();
      }
      restyle();
      if (changed(({ config }) => config.view)) resetView(true);
    },
    select(id, fly = false) {
      mark(id);
      const place = data.places.find((candidate) => candidate.id === id);
      // Not animated before the first drawing: a canvas resized on the way would stay distorted.
      if (place && fly) map.easeTo({ center: [place.lng, place.lat], zoom: Math.max(map.getZoom(), 13), animate: ready });
    },
    camera() {
      const { lat, lng } = map.getCenter();
      return { lat: +lat.toFixed(5), lng: +lng.toFixed(5), zoom: +map.getZoom().toFixed(2), pitch: Math.round(map.getPitch()), bearing: Math.round(map.getBearing()) };
    },
    flyTo: (lat, lng) => { map.flyTo({ center: [lng, lat], zoom: Math.max(map.getZoom(), 15) }); },
    destroy() {
      watcher.disconnect();
      map.remove();
      root.replaceChildren();
    },
  };
}
