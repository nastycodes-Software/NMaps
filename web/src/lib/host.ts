import type { Hooks, MapData, MapView, Services } from '@/map/types';

interface WpMediaFrame {
  on(event: string, listener: () => void): void;
  open(): void;
  state(): { get(key: 'selection'): { toJSON(): Array<{ id: number; url: string }> } };
}

declare global {
  interface Window {
    /** What `NMaps\Admin::config()` hands to the interface, `system` and `update` to administrators only. */
    nmaps: { rest: string; nonce: string; lang: 'de' | 'en'; services: Services; ai: boolean; version: string; system?: { wordpress: string; php: string }; update: { url: string; plugin: string; nonce: string } | null };
    /** The map script visitors get (`src/map`), loaded before the interface. */
    NMaps: { mount(host: HTMLElement, data: MapData, hooks?: Hooks): MapView };
    /** On the WordPress screen around this document (`resources/admin.js`). */
    nmapsFrame?: { route(hash: string, focus: boolean): void; toggleTheme(): void };
  }
}

export const host = window.nmaps;

/** An image from the media library, chosen in the media window of the WordPress screen around this document. */
export function pickImage(title: string): Promise<{ id: number; url: string } | null> {
  const wp = (window.parent as unknown as { wp?: { media?: (options: object) => WpMediaFrame } }).wp;
  if (!wp?.media) return Promise.resolve(null);
  const frame = wp.media({ title, multiple: false, library: { type: 'image' } });
  return new Promise((resolve) => {
    frame.on('select', () => resolve(frame.state().get('selection').toJSON()[0] ?? null));
    // `close` comes before `select`.
    frame.on('close', () => window.setTimeout(() => resolve(null), 0));
    frame.open();
  });
}
