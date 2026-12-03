import { defineConfig } from 'vite';
import solidPlugin from 'vite-plugin-solid';
import devtools from 'solid-devtools/vite';

export default defineConfig(({ command }) => ({
  plugins: [devtools(), solidPlugin()],
  // The Rust backend serves built assets under /static/* (from backend/www) and
  // returns index.html for every other path. The dev server stays at the root so
  // client routes like /form/:id look the same in dev and prod.
  base: command === 'build' ? '/static/' : '/',
  server: {
    port: 3000,
    // In dev, forward API calls to the Rust backend so there is no CORS to deal with.
    proxy: { '/api': 'http://localhost:3005' },
  },
  build: {
    target: 'esnext',
    outDir: '../backend/www',
    emptyOutDir: true,
  },
}));
