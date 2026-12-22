# Misal Romano 2.0.0

[Ver el Misal](https://aguillenpeche.github.io/MisalRomano/react/v2/)

En la carpeta react, ejecutar `npm ci` y `COMPROBAR_LITURGIA=1 npm test` con Node 24, Python y patch. La publicación diaria genera la aplicación en dist/v2 después de validar el libro y el calendario. Reutiliza el suplemento de aclamaciones del mismo día y consulta las lecturas del repositorio. La caché, el manifiesto y los datos de lectura tienen un ámbito propio.

El libro, el calendario y el santoral proceden de la edición litúrgica. La compilación trabaja en una copia temporal y finaliza cada paquete anterior antes de preparar la versión 2.
