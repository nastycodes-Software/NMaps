import { useCallback, useState } from 'react';

interface History<T> { past: T[]; now: T; future: T[]; key: string; at: number }

/** A value with undo. Changes with the same key within a second, such as dragging a slider, are one step. */
export function useHistory<T>(initial: T) {
  const [history, setHistory] = useState<History<T>>({ past: [], now: initial, future: [], key: '', at: 0 });
  return {
    value: history.now,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    set: useCallback((change: (now: T) => T, key: string) => setHistory((h) => ({
      past: h.key === key && Date.now() - h.at < 1000 ? h.past : [...h.past.slice(-99), h.now],
      now: change(h.now), future: [], key, at: Date.now(),
    })), []),
    undo: useCallback(() => setHistory((h) => h.past.length ? { past: h.past.slice(0, -1), now: h.past.at(-1)!, future: [h.now, ...h.future], key: '', at: 0 } : h), []),
    redo: useCallback(() => setHistory((h) => h.future.length ? { past: [...h.past, h.now], now: h.future[0]!, future: h.future.slice(1), key: '', at: 0 } : h), []),
  };
}
