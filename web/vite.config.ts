import { defineConfig, type UserConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

/** WordPress brings React along and prints it before the interface (`Admin::app()`); a second copy is not allowed in its directory. */
const GLOBALS: Record<string, string> = { react: 'React', 'react-dom': 'ReactDOM', 'react-dom/client': 'ReactDOM', 'react/jsx-runtime': 'ReactJSXRuntime' };
const wordpressReact = {
  name: 'wordpress-react',
  enforce: 'pre' as const,
  resolveId: (id: string) => (id in GLOBALS ? `\0${id}` : undefined),
  load: (id: string) => {
    const name = GLOBALS[id.slice(1)];
    if (!id.startsWith('\0') || !name) return undefined;
    const names = Object.keys(require(id.slice(1))).filter((key) => /^[a-z]\w*$/i.test(key));
    return `const library = window.${name};\nexport default library;\nexport const { ${names.join(', ')} } = library;`;
  },
};

const shared: UserConfig = {
  // Relative, because nobody knows where WordPress keeps its plugins.
  base: './',
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
};

/** What is built, for the dialog with the version. Null without Git, for example in an archive of the sources. */
function build() {
  const git = (...args: string[]) => execFileSync('git', args, { cwd: path.resolve(import.meta.dirname, '..'), encoding: 'utf8', stdio: 'pipe' }).trim();
  try {
    const [commit, subject] = git('log', '-1', '--format=%h%n%s').split('\n');
    return {
      // Set by .github/workflows/release.yml.
      number: process.env.NMAPS_BUILD || null,
      commit,
      subject,
      date: new Date().toISOString(),
      isModified: git('status', '--porcelain', '--', 'plugin', 'web') !== '',
    };
  } catch {
    return null;
  }
}

/** Two results: the interface as a module, and `--mode map` the map as one classic script for visitors and the editor's canvas. */
export default defineConfig(({ mode }) => mode === 'map' ? {
  ...shared,
  define: { 'process.env.NODE_ENV': '"production"' },
  build: {
    outDir: '../plugin/dist',
    emptyOutDir: false,
    lib: { entry: 'src/map/index.ts', name: 'NMaps', formats: ['iife'], fileName: () => 'map.js' },
  },
} : {
  ...shared,
  define: { __NMAPS_BUILD__: JSON.stringify(build()) },
  plugins: [wordpressReact, react(), tailwindcss()],
  build: {
    outDir: '../plugin/dist',
    emptyOutDir: true,
    manifest: true,
    modulePreload: { polyfill: false },
    rollupOptions: { input: 'src/main.tsx' },
  },
});
