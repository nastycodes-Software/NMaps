import type { ExpressionSpecification, FilterSpecification, LayerSpecification, StyleSpecification } from 'maplibre-gl';
import type { ColorKey, Config, Services } from './types';

const MAJOR = ['trunk', 'primary', 'secondary', 'tertiary'];
const MINOR = ['minor', 'service', 'track'];

const isOneOf = (key: string, values: string[]): ExpressionSpecification => ['match', ['get', key], values, true, false];

/** A width that grows with the zoom, as streets on paper maps do between scales. */
const width = (...stops: number[]): ExpressionSpecification => ['interpolate', ['exponential', 1.5], ['zoom'], ...stops] as unknown as ExpressionSpecification;

/**
 * The whole look of the map as a MapLibre style on tiles in the OpenMapTiles schema. `metadata.color` names
 * the colour a layer is drawn with, so a click in the editor finds its control.
 */
export function buildStyle({ colors, layers: show, marker, ui }: Config, lang: string, services: Services, places: GeoJSON.FeatureCollection, route: GeoJSON.FeatureCollection): StyleSpecification {
  const name: ExpressionSpecification = ['coalesce', ['get', `name:${lang}`], ['get', 'name:latin'], ['get', 'name']];
  const layers: LayerSpecification[] = [];
  const add = (color: ColorKey, layer: Record<string, unknown>) => layers.push({ source: 'tiles', metadata: { color }, ...layer } as unknown as LayerSpecification);

  const fill = (id: string, color: ColorKey, sourceLayer: string, filter: ExpressionSpecification | null, opacity: unknown = 1) =>
    add(color, { id, type: 'fill', 'source-layer': sourceLayer, ...(filter && { filter }), paint: { 'fill-color': colors[color], 'fill-opacity': opacity } });
  const line = (id: string, color: ColorKey, sourceLayer: string, filter: ExpressionSpecification, lineWidth: unknown, extra: { minzoom?: number; paint?: object } = {}) =>
    add(color, {
      id, type: 'line', 'source-layer': sourceLayer, minzoom: extra.minzoom ?? 0,
      filter: ['all', ['match', ['geometry-type'], ['LineString', 'MultiLineString'], true, false], filter],
      layout: { 'line-cap': extra.paint ? 'butt' : 'round', 'line-join': 'round' },
      paint: { 'line-color': colors[color], 'line-width': lineWidth, ...extra.paint },
    });
  const label = (id: string, sourceLayer: string, filter: FilterSpecification | null, size: unknown, extra: { font?: string; minzoom?: number; maxzoom?: number; layout?: object; paint?: object } = {}) =>
    add('label', {
      id, type: 'symbol', 'source-layer': sourceLayer, minzoom: extra.minzoom ?? 0, maxzoom: extra.maxzoom ?? 24, ...(filter && { filter }),
      layout: { 'text-field': name, 'text-font': [`Noto Sans ${extra.font ?? 'Regular'}`], 'text-size': size, 'text-max-width': 8, ...extra.layout },
      paint: { 'text-color': colors.label, 'text-halo-color': colors.halo, 'text-halo-width': 1.4, ...extra.paint },
    });

  layers.push({ id: 'land', type: 'background', metadata: { color: 'land' }, paint: { 'background-color': colors.land } });
  fill('nature-cover', 'nature', 'landcover', isOneOf('class', ['wood', 'grass', 'wetland']), ['interpolate', ['linear'], ['zoom'], 5, 0.5, 12, 0.9]);
  fill('nature-park', 'nature', 'park', null, 0.6);
  fill('settlement', 'building', 'landuse', isOneOf('class', ['residential', 'commercial', 'industrial', 'retail']), 0.3);
  fill('water', 'water', 'water', ['!=', ['get', 'brunnel'], 'tunnel']);
  line('waterway', 'water', 'waterway', ['!=', ['get', 'brunnel'], 'tunnel'], width(8, 0.6, 14, 2, 18, 8));
  if (show.borders) {
    line('border-region', 'border', 'boundary', ['all', ['in', ['get', 'admin_level'], ['literal', [3, 4]]], ['!=', ['get', 'maritime'], 1]], width(4, 0.5, 12, 1.5), { minzoom: 4, paint: { 'line-dasharray': [3, 2], 'line-opacity': 0.6 } });
    line('border-country', 'border', 'boundary', ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]], width(3, 0.8, 12, 3));
  }
  line('runway', 'outline', 'aeroway', isOneOf('class', ['runway', 'taxiway']), width(11, 1, 14, 8, 17, 40), { minzoom: 11 });

  // Edges first, then the roads: so crossings stay open.
  const roads: Array<[string, ColorKey, ExpressionSpecification, number, number[]]> = [
    ['path', 'road', isOneOf('class', ['path']), 14, [14, 0.6, 18, 4]],
    ['minor', 'road', isOneOf('class', MINOR), 12, [12, 0.5, 14, 2, 18, 14]],
    ['major', 'road', isOneOf('class', MAJOR), 7, [7, 0.5, 10, 1.4, 14, 6, 18, 24]],
    ['highway', 'highway', isOneOf('class', ['motorway']), 5, [5, 0.6, 9, 2, 14, 8, 18, 30]],
  ];
  for (const [id, , filter, minzoom, stops] of roads) {
    line(`road-${id}-edge`, 'outline', 'transportation', filter, width(...stops.map((value, index) => index % 2 ? value * 1.12 + 1 : value)), { minzoom, paint: { 'line-opacity': ['match', ['get', 'brunnel'], 'tunnel', 0.4, 1] } });
  }
  if (show.rail) line('rail', 'outline', 'transportation', isOneOf('class', ['rail', 'transit']), width(10, 0.6, 14, 1.6, 18, 5), { minzoom: 10, paint: { 'line-dasharray': [4, 2] } });
  for (const [id, color, filter, minzoom, stops] of roads) line(`road-${id}`, color, 'transportation', filter, width(...stops), { minzoom });

  if (show.buildings === 'flat') {
    fill('building', 'building', 'building', null, ['interpolate', ['linear'], ['zoom'], 13, 0, 14.5, 1]);
  } else if (show.buildings === '3d') {
    add('building', {
      id: 'building', type: 'fill-extrusion', 'source-layer': 'building', minzoom: 13,
      paint: { 'fill-extrusion-color': colors.building, 'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 5], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0], 'fill-extrusion-opacity': 0.9 },
    });
  }

  layers.push(
    { id: 'route-edge', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': colors.halo, 'line-width': 9 } },
    { id: 'route', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ui.accent, 'line-width': 5 } },
  );

  if (show.roadLabels) {
    label('label-road', 'transportation_name', isOneOf('class', ['motorway', ...MAJOR, ...MINOR]), ['interpolate', ['linear'], ['zoom'], 12, 10, 18, 14], { minzoom: 12, layout: { 'symbol-placement': 'line', 'text-max-angle': 30 }, paint: { 'text-opacity': 0.8 } });
  }
  if (show.pois) {
    label('label-poi', 'poi', ['<=', ['get', 'rank'], 25], 11, { minzoom: 15, layout: { 'text-optional': true }, paint: { 'text-opacity': 0.8 } });
  }
  if (show.labels) {
    label('label-water', 'water_name', null, ['interpolate', ['linear'], ['zoom'], 2, 10, 10, 14], { font: 'Italic', paint: { 'text-opacity': 0.6 } });
    label('label-suburb', 'place', isOneOf('class', ['suburb', 'quarter', 'neighbourhood', 'hamlet']), 11, { minzoom: 12, paint: { 'text-opacity': 0.7 } });
    label('label-village', 'place', isOneOf('class', ['village']), ['interpolate', ['linear'], ['zoom'], 9, 10, 15, 16], { minzoom: 9 });
    label('label-town', 'place', isOneOf('class', ['town']), ['interpolate', ['linear'], ['zoom'], 7, 11, 15, 20], { minzoom: 7 });
    label('label-state', 'place', isOneOf('class', ['state']), 11, { font: 'Italic', minzoom: 5, maxzoom: 8, layout: { 'text-letter-spacing': 0.1 }, paint: { 'text-opacity': 0.6 } });
    label('label-city', 'place', isOneOf('class', ['city']), ['interpolate', ['linear'], ['zoom'], 4, 11, 14, 24], { font: 'Bold', minzoom: 4, layout: { 'symbol-sort-key': ['get', 'rank'] } });
    label('label-country', 'place', isOneOf('class', ['country']), ['interpolate', ['linear'], ['zoom'], 1, 10, 7, 18], { font: 'Bold', maxzoom: 8 });
  }
  // Markers are HTML. This invisible layer makes MapLibre compute the clusters.
  layers.push({ id: 'places', type: 'circle', source: 'places', paint: { 'circle-radius': 1, 'circle-opacity': 0 } });

  return {
    version: 8,
    glyphs: services.glyphs,
    sources: {
      tiles: { type: 'vector', url: services.tiles },
      route: { type: 'geojson', data: route },
      places: { type: 'geojson', data: places, cluster: marker.cluster, clusterRadius: Math.max(40, marker.size * 1.2), clusterMaxZoom: 15 },
    },
    layers,
  };
}
