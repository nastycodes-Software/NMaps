import type { ColorKey, Config } from '@/map/types';
import type { Key } from './i18n';

/** land, nature, water, building, road, highway, outline, border, label, halo; then background, text, accent, text on it. */
const COLORS: Record<string, { name: Key; values: string }> = {
  paper: { name: 'Paper', values: 'f4f2ec dfe5d3 b9ced6 e4dfd3 ffffff ffd9a8 d8d2c4 a39c8c 3b382f faf9f5 ffffff 14130f c2370f ffffff' },
  clear: { name: 'Clear', values: 'f7f8fa dcefd9 a9d3f2 e8eaee ffffff ffe08a d5d9e0 9aa3b2 38414f ffffff ffffff 1c2430 1f6feb ffffff' },
  night: { name: 'Night', values: '141b2b 1a2a30 0b1220 1f2940 2c3852 4a5a82 0f1626 5a6a8c b8c4dc 141b2b 182134 e6ebf5 7aa2ff 0b1220' },
  graphite: { name: 'Graphite', values: 'ececec dfe0df c8cbcd dedede ffffff f6f6f6 cfcfcf 9a9a9a 3d3d3d f7f7f7 ffffff 1a1a1a 1a1a1a ffffff' },
  forest: { name: 'Forest', values: 'eef0e4 bfd3aa 9cc3bd dcdcc8 fffef8 f2cf7c c9ccb2 8a9172 2f3d2a f8f9f1 fbfcf6 223020 3b6b35 ffffff' },
  coast: { name: 'Coast', values: 'f6efe1 d9dfbf 7dbdc9 e9ddc6 ffffff f7b98a dccfb4 a8977a 24505a fbf7ee fffdf8 1d3f47 0f7285 ffffff' },
  rose: { name: 'Rosé', values: 'fbf1ef e6e3d3 d5c5d6 f1dfdc ffffff f3b7ad e4cfcb b79a9b 5a3540 fffaf9 fffafa 43232d b03a5b ffffff' },
  contrast: { name: 'Contrast', values: 'ffffff e6f2dc 6db3e8 d0d0d0 ffffff ffd400 000000 000000 000000 ffffff ffffff 000000 0000c8 ffffff' },
};
const KEYS: ColorKey[] = ['land', 'nature', 'water', 'building', 'road', 'highway', 'outline', 'border', 'label', 'halo'];

export interface Preset { id: string; name: Key; colors: Config['colors']; apply: (config: Config) => Config }

export const PRESETS: Preset[] = Object.entries(COLORS).map(([id, { name, values }]) => {
  const list = values.split(' ').map((hex) => `#${hex}`);
  const colors = Object.fromEntries(KEYS.map((key, index) => [key, list[index]])) as Config['colors'];
  const [background, text, accent, accentText] = list.slice(10) as [string, string, string, string];
  return {
    id, name, colors,
    apply: (config) => ({
      ...config,
      colors,
      ui: { ...config.ui, background, text, accent, accentText },
      marker: { ...config.marker, color: accent, clusterColor: text, clusterText: background },
    }),
  };
});
