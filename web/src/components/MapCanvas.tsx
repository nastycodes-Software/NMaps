import { useEffect, useRef, type MutableRefObject } from 'react';
import type { Hooks, MapData, MapView } from '@/map/types';

/** The map visitors see, kept in line with what is being edited. */
export function MapCanvas({ data, hooks, view, className }: { data: MapData; hooks: Hooks; view: MutableRefObject<MapView | null>; className?: string }) {
  const element = useRef<HTMLDivElement>(null);
  const latest = useRef(hooks);
  latest.current = hooks;
  const first = useRef(data);
  first.current = data;

  useEffect(() => {
    // A new element each time: a shadow root cannot be removed from one.
    const host = document.createElement('div');
    element.current!.append(host);
    view.current = window.NMaps.mount(host, first.current, {
      ...(latest.current.onPick && { onPick: (color) => latest.current.onPick?.(color) }),
      ...(latest.current.onSelect && { onSelect: (id) => latest.current.onSelect?.(id) }),
      onMove: (id, lat, lng) => latest.current.onMove?.(id, lat, lng),
      onClick: (lat, lng) => latest.current.onClick?.(lat, lng),
    });
    return () => { view.current?.destroy(); view.current = null; host.remove(); };
  }, [view]);
  useEffect(() => { view.current?.update(data); }, [data, view]);

  return <div ref={element} className={className} />;
}
