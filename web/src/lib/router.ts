import { useSyncExternalStore } from 'react';

/** Addresses are the hash: `#/`, `#/maps/12`, `#/places`, `#/places/edit/place/7`. Links are ordinary links. */
let current = window.location.hash || '#/';
let dirty = false;
let pending: string | null = null;
const watchers = new Set<() => void>();
const publish = () => watchers.forEach((notify) => notify());

window.addEventListener('hashchange', () => {
  const next = window.location.hash || '#/';
  if (next === current) return;
  if (dirty) {
    // Stay, and ask first.
    window.history.replaceState(null, '', current);
    pending = next;
  } else {
    current = next;
  }
  publish();
});
window.addEventListener('beforeunload', (event) => { if (dirty) event.preventDefault(); });

export const setDirty = (value: boolean) => { dirty = value; };
export const go = (hash: string) => { window.location.hash = hash; };
export function answerPending(leave: boolean) {
  const next = pending;
  pending = null;
  if (leave && next) { dirty = false; go(next); }
  publish();
}

const subscribe = (notify: () => void) => { watchers.add(notify); return () => watchers.delete(notify); };
export const useRoute = () => useSyncExternalStore(subscribe, () => current);
export const usePending = () => useSyncExternalStore(subscribe, () => pending);
