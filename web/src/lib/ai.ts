import { geocode, type Found } from '@/map/geocode';
import { request } from './api';
import { host } from './host';

/** Asks the AI what an address could mean and looks that up. Coordinates only ever come from the geocoder. */
export async function interpret(text: string, limit: number): Promise<Found[]> {
  const { queries } = await request<{ queries: string[] }>('POST', '/ai/address', { text });
  for (const query of queries) {
    const found = await geocode(host.services.geocoder, query, host.lang, undefined, limit);
    if (found.length) return found;
  }
  return [];
}
