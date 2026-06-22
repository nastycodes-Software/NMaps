export interface Found { label: string; lat: number; lng: number }

/** Addresses from Photon, the best match first. `near` prefers results around the visible map. */
export async function geocode(geocoder: string, query: string, lang: string, near?: { lat: number; lng: number }, limit = 1): Promise<Found[]> {
  const url = new URL(geocoder);
  url.searchParams.set('q', query);
  url.searchParams.set('limit', String(limit));
  if (['de', 'en', 'fr'].includes(lang)) url.searchParams.set('lang', lang);
  if (near) {
    url.searchParams.set('lat', near.lat.toFixed(3));
    url.searchParams.set('lon', near.lng.toFixed(3));
  }
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Geocoder: ${response.status}`);
  const { features } = await response.json() as { features: Array<{ properties: Record<string, string | undefined>; geometry: { coordinates: [number, number] } }> };
  return features.map(({ properties: p, geometry }) => ({
    label: [...new Set([p.name, [p.street, p.housenumber].filter(Boolean).join(' '), [p.postcode, p.city].filter(Boolean).join(' '), p.country])].filter(Boolean).join(', '),
    lat: geometry.coordinates[1],
    lng: geometry.coordinates[0],
  }));
}

/** Kilometres between two points, as the crow flies. */
export function distance(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = Math.PI / 180;
  const h = Math.sin((b.lat - a.lat) * rad / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lng - a.lng) * rad / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
