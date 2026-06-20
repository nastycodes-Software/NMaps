/** What the server hands over. The settings and their limits are defined in `plugin/resources/schema.json`. */
export interface Config {
  data: { all: boolean; collections: number[] };
  view: { fit: boolean; lat: number; lng: number; zoom: number; pitch: number; bearing: number };
  colors: Record<ColorKey, string>;
  layers: { labels: boolean; roadLabels: boolean; pois: boolean; borders: boolean; rail: boolean; buildings: 'off' | 'flat' | '3d' };
  marker: {
    shape: 'pin' | 'circle' | 'dot' | 'image'; size: number; byCollection: boolean; color: string; icon: boolean; iconColor: string; image: string;
    cluster: boolean; clusterColor: string; clusterText: string;
  };
  ui: { background: string; text: string; accent: string; accentText: string; radius: number; fontSize: number; shadow: boolean };
  layout: { height: number; heightMobile: number; panel: 'left' | 'right'; panelWidth: number; radius: number };
  features: {
    list: boolean; search: boolean; filter: boolean; popup: boolean; route: 'off' | 'link' | 'map';
    locate: boolean; zoom: boolean; fullscreen: boolean; scale: boolean; cooperative: boolean; consent: boolean;
  };
}

export type ColorKey = 'land' | 'nature' | 'water' | 'building' | 'road' | 'highway' | 'outline' | 'border' | 'label' | 'halo';

export interface Field { key: string; label: string; type: 'text' | 'textarea' | 'phone' | 'email' | 'url' }

export interface Collection { id: number; name: string; color: string; icon: string; fields: Field[] }

export interface Place {
  id: number; title: string; description: string; visible: boolean; collection: number;
  lat: number; lng: number; address: string; values: Record<string, string>; imageId: number; image: string;
}

export interface Services { tiles: string; glyphs: string; geocoder: string; router: string }

export interface MapData { title: string; config: Config; places: Place[]; collections: Collection[]; lang: string; services: Services }

/** What the editors want to hear from their canvas. Visitors' maps have none of it. */
export interface Hooks {
  /** A click on the map itself: which colour draws what is there. */
  onPick?: (color: ColorKey) => void;
  /** Places are edited: a click selects instead of opening a popup, and markers can be dragged. */
  onSelect?: (id: number) => void;
  onMove?: (id: number, lat: number, lng: number) => void;
  onClick?: (lat: number, lng: number) => void;
}

export interface MapView {
  update(data: MapData): void;
  select(id: number | null, fly?: boolean): void;
  camera(): Pick<Config['view'], 'lat' | 'lng' | 'zoom' | 'pitch' | 'bearing'>;
  flyTo(lat: number, lng: number): void;
  destroy(): void;
}
