import type { Collection, Config, Place } from '@/map/types';
import { host } from './host';
import { t } from './i18n';

export interface SavedMap { id: number; title: string; config: Config }
export interface Everything { maps: SavedMap[]; collections: Collection[]; places: Place[] }

export async function request<T>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown): Promise<T> {
  const url = new URL(host.rest);
  // Without readable permalinks the route itself is a query parameter.
  const plain = url.searchParams.get('rest_route');
  if (plain !== null) url.searchParams.set('rest_route', plain.replace(/\/$/, '') + path);
  else url.pathname = url.pathname.replace(/\/$/, '') + path;
  let response: Response;
  try {
    response = await fetch(url, { method, headers: { 'X-WP-Nonce': host.nonce, 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new Error(t('The server did not answer. Check your connection.'));
  }
  const answer = await response.json().catch(() => null) as T & { message?: string } | null;
  if (!response.ok || answer === null) throw new Error(answer?.message || t('Something went wrong.'));
  return answer;
}

export const message = (error: unknown): string => error instanceof Error ? error.message : t('Something went wrong.');
