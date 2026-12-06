import { defineConfig } from 'vite';

export default defineConfig({
  // Relative paths, so the built site also works from a sub-folder (e.g. GitHub Pages).
  base: './',
  build: {
    // three.js is large; this only silences the size warning.
    chunkSizeWarningLimit: 1000,
  },
});
