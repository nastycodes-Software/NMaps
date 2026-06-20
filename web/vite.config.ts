import { defineConfig, type UserConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

const shared: UserConfig = {
  // Relative, because nobody knows where WordPress keeps its plugins.
  base: './',
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
};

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
  plugins: [react(), tailwindcss()],
  build: {
    outDir: '../plugin/dist',
    emptyOutDir: true,
    manifest: true,
    modulePreload: { polyfill: false },
    rollupOptions: { input: 'src/main.tsx' },
  },
});
