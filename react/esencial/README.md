# Misal Esencial

Esta prueba se publica en [Misal Esencial](https://aguillenpeche.github.io/MisalRomano/react/pruebas/esencial/). Comparte el libro, el calendario y las fuentes de lecturas con el Misal. La ruta de instalación separa el manifiesto, el servicio sin conexión, los ajustes, los marcadores y las copias.

La portada abre las lecturas como consulta. «Seguir la Misa desde aquí» incorpora la lectura a la guía. «Continuar la Misa» recupera la posición de la guía aunque se haya consultado otra lectura.

La cabecera y el índice siguen el texto visible. Las flechas pasan entre momentos de la Misa y, con el audio activo, entre párrafos. Al terminar la Misa se borra el punto de reanudación. Los marcadores se conservan.

## Comprobación local

En la carpeta react, ejecutar `npm ci` y `COMPROBAR_ESENCIAL=1 npm test`. La prueba se compila después de cerrar las listas de caché de las otras instalaciones. Un fallo de Esencial se notifica en la publicación diaria y queda aislado de la edición habitual. La variable anterior permite tratarlo como un error en las comprobaciones locales.

Para probar las lecturas hay que servir la web con la misma estructura que la publicación, con `lecturas.json` junto a la carpeta `react` y el contenido de `dist` dentro de ella. Los textos del Propio y del Leccionario que se consultan en sus fuentes requieren conexión.
