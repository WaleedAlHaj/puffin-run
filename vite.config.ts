import { defineConfig } from 'vite';

export default defineConfig({
  // Relative paths so the build works when hosted at /puffin-run/ on GitHub Pages.
  base: './',
  // Phaser is one large library; that's expected for a game.
  build: { chunkSizeWarningLimit: 2000 },
});
