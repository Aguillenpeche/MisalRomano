import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import pantallas from './scripts/pantallas.json';

// iOS elige la imagen por tamaño en puntos, escala y orientación.
// El logotipo también va en el documento para los arranques sin imagen nativa.
const imagenes = pantallas.flatMap(([ancho, alto, escala]) =>
  ['portrait', 'landscape'].map((orientacion) => {
    const [w, h] = orientacion === 'portrait' ? [ancho, alto] : [alto, ancho];
    const media = `screen and (device-width:${ancho}px) and (device-height:${alto}px) and (-webkit-device-pixel-ratio:${escala}) and (orientation:${orientacion})`;
    const imagen = `arranque-blanco-${w * escala}x${h * escala}.png`;
    return { media, imagen };
  }),
);
const inicio = readFileSync('scripts/inicio.html', 'utf8').replace(
  '<!-- logotipo -->',
  readFileSync('scripts/logotipo.svg', 'utf8').trim(),
);

export default defineConfig({
  plugins: [
    {
      name: 'arranque-ios',
      transformIndexHtml: {
        order: 'post',
        handler(html) {
          const enlaces = imagenes.map(({ media, imagen }) =>
            `<link rel="apple-touch-startup-image" media="${media}" href="${imagen}?v=logo">`,
          );
          // El navegador puede pintar el logotipo mientras descarga el CSS del lector.
          // La hoja sigue precediendo al contenido que necesita sus estilos.
          const estilos: string[] = [];
          return html
            .replace(/<link rel="stylesheet"[^>]*>/g, (link) => {
              estilos.push(link);
              return link.replace('rel="stylesheet"', 'rel="preload" as="style"');
            })
            .replace('<!-- arranque-ios -->', enlaces.join('\n'))
            .replace('<!-- inicio -->', inicio)
            .replace('<!-- estilos-lector -->', estilos.join('\n'));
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
