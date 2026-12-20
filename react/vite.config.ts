import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

const inicio = readFileSync('scripts/inicio.html', 'utf8');
const telefono = readFileSync('scripts/telefono.html', 'utf8');

export default defineConfig({
  plugins: [
    {
      name: 'apertura',
      transformIndexHtml: {
        order: 'post',
        handler(html) {
          // El navegador puede pintar el logotipo mientras descarga el CSS del lector.
          // La hoja sigue precediendo al contenido que necesita sus estilos.
          const estilos: string[] = [];
          return html
            .replace(/<link rel="stylesheet"[^>]*>/g, (link) => {
              estilos.push(link);
              return link.replace('rel="stylesheet"', 'rel="preload" as="style"');
            })
            .replace('<!-- inicio -->', inicio)
            .replace('<!-- estilos-lector -->', estilos.join('\n'))
            .replace('</body>', telefono + '</body>');
        },
      },
    },
  ],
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
