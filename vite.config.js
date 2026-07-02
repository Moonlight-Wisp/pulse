import { defineConfig } from 'vite';

export default defineConfig({
  server: { port: 3200, open: false },
  build: { outDir: 'dist' }
});
