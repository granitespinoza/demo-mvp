import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        nosotros: resolve(import.meta.dirname, 'nosotros.html'),
        login: resolve(import.meta.dirname, 'login.html'),
        panel: resolve(import.meta.dirname, 'panel.html'),
      },
    },
  },
});
