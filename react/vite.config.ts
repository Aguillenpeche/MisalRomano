import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  // En local, Vite sirve solo la carpeta react. La edición publicada usa el archivo de la carpeta superior.
  server: {
    proxy: {
      '^/lecturas\\.json$': {
        target: 'https://aguillenpeche.github.io',
        changeOrigin: true,
        rewrite: () => '/MisalRomano/lecturas.json',
      },
    },
  },
  build: {
    target: ['es2022', 'safari16'],
    assetsInlineLimit: 0,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/generado/libro.json')) return 'liturgia';
          if (id.includes('/node_modules/')) return 'react';
        },
      },
    },
  },
});
