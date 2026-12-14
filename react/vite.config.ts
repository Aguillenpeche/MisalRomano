import { defineConfig } from 'vite';
import pantallas from './scripts/pantallas.json';

// iOS elige la imagen por tamaño en puntos, escala y orientación.
// El fondo usa el mismo archivo hasta el primer render de React.
const imagenes = pantallas.flatMap(([ancho, alto, escala]) =>
  ['portrait', 'landscape'].map((orientacion) => {
    const [w, h] = orientacion === 'portrait' ? [ancho, alto] : [alto, ancho];
    const media = `screen and (device-width:${ancho}px) and (device-height:${alto}px) and (-webkit-device-pixel-ratio:${escala}) and (orientation:${orientacion})`;
    const imagen = `arranque-blanco-${w * escala}x${h * escala}.png`;
    return { media, imagen };
  }),
);
export default defineConfig({
  plugins: [
    {
      name: 'arranque-ios',
      transformIndexHtml(html) {
        const enlaces = imagenes.map(({ media, imagen }) =>
          `<link rel="apple-touch-startup-image" media="${media}" href="${imagen}">`,
        );
        const fondos = imagenes.map(({ media, imagen }) =>
          `@media ${media}{body:has(> #root:empty){background:#fff url("${imagen}") center/cover no-repeat}}`,
        );
        return html.replace('<!-- arranque-ios -->',
          enlaces.join('\n') + '\n<style>html.blanco{background:#fff}' + fondos.join('\n') + '</style>',
        );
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
