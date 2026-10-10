/** Controls bound to one setting of a map. Limits and choices come from the schema the server checks against. */
import { createContext, useContext, useEffect, useId, useState, type ReactNode } from 'react';
import type { Config } from '@/map/types';
import { Segments } from '@/components/Chrome';
import { SwitchField } from '@/components/ui/field';
import { inputClassName } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import schema from '../../../plugin/resources/schema.json';

type Group = keyof Config;
type Name<G extends Group> = Extract<keyof Config[G], string>;
/** `marker.size` */
export type Path = { [G in Group]: `${G}.${Name<G>}` }[Group];

interface Editing { config: Config; set: (path: Path, value: unknown) => void }
export const ConfigContext = createContext<Editing>(null!);

export function withSetting(config: Config, path: Path, value: unknown): Config {
  const [group, name] = path.split('.') as [Group, string];
  return { ...config, [group]: { ...config[group], [name]: value } };
}

function useSetting<T>(path: Path) {
  const { config, set } = useContext(ConfigContext);
  const [group, name] = path.split('.') as [Group, string];
  return { value: (config[group] as unknown as Record<string, T>)[name]!, set: (value: T) => set(path, value) };
}

export function Toggle({ path, label, hint }: { path: Path; label: string; hint?: string }) {
  const { value, set } = useSetting<boolean>(path);
  const id = useId();
  return <SwitchField label={<span className="text-[13px] font-normal">{label}</span>} hint={hint} htmlFor={id}><Switch id={id} checked={value} onCheckedChange={set} /></SwitchField>;
}

export function Choice<K extends string>({ path, label, options }: { path: Path; label: string; options: Array<[K, string]> }) {
  const { value, set } = useSetting<K>(path);
  return (
    <div className="space-y-1.5">
      <span className="block text-[13px]">{label}</span>
      <Segments label={label} value={value} items={options.map(([key, name]) => ({ key, label: name }))} onChange={set} />
    </div>
  );
}

export function Range({ path, label, unit = 'px' }: { path: Path; label: string; unit?: string }) {
  const { value, set } = useSetting<number>(path);
  const id = useId();
  const [group, name] = path.split('.') as [string, string];
  const { minimum, maximum } = (schema.properties as unknown as Record<string, { properties: Record<string, { minimum: number; maximum: number }> }>)[group]!.properties[name]!;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[13px]">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id} className="font-mono text-[11px] text-[var(--color-fg-muted)]">{Math.round(value)}{unit}</output>
      </div>
      <input id={id} type="range" min={minimum} max={maximum} value={value} onChange={(event) => set(Number(event.target.value))} className="range" />
    </div>
  );
}

export function ColorField({ label, value, onChange, highlighted = false }: { label: ReactNode; value: string; onChange: (value: string) => void; highlighted?: boolean }) {
  const [typed, setTyped] = useState(value);
  useEffect(() => setTyped(value), [value]);
  const id = useId();
  const commit = (text: string) => {
    setTyped(text);
    const hex = text.trim().replace(/^#?/, '#');
    if (/^#[\da-f]{6}$/i.test(hex)) onChange(hex.toLowerCase());
  };
  return (
    <div data-highlighted={highlighted || undefined} className={cn('-mx-2 flex h-9 items-center gap-2 rounded-[var(--radius-md)] px-2 transition-colors', highlighted && 'bg-[var(--color-accent-subtle)] shadow-[inset_0_0_0_1px_var(--color-accent)]')}>
      <label htmlFor={id} className="min-w-0 flex-1 truncate text-[13px]">{label}</label>
      <input value={typed} onChange={(event) => commit(event.target.value)} onBlur={() => setTyped(value)} aria-label={`${label} (Hex)`} spellCheck={false} maxLength={7} className={cn(inputClassName, 'h-7 w-20 px-2 font-mono text-[11px]')} />
      <input id={id} type="color" value={value} onChange={(event) => onChange(event.target.value)} className="size-7 shrink-0 cursor-pointer appearance-none overflow-hidden rounded-full border border-[var(--color-border-strong)] bg-transparent p-0 [&::-moz-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:border-0" />
    </div>
  );
}

export function Color({ path, label, highlighted }: { path: Path; label: string; highlighted?: boolean }) {
  const { value, set } = useSetting<string>(path);
  return <ColorField label={label} value={value} onChange={set} highlighted={highlighted} />;
}
