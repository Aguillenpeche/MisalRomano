# Misal Romano 2.0.3

[Ver el Misal](https://antonio-guillen-peche.github.io/MisalRomano/react/v2/)

El menú inferior usa el cristal de Oración mental y permite deslizar la selección entre las secciones. El Santoral presenta la información del día y conserva el enlace local de la diócesis de Pamplona. La rama `respaldo-antes-liquid-glass-2.0.2` guarda la versión anterior.

La zona de la hora y la batería conserva el color de la cabecera durante el cierre de las ventanas. Al comprobar la transición, revisar también el desplazamiento largo y los fondos Claro y Noche.

En **Ajustes → Menús emergentes → Desenfocar el fondo** se puede recuperar el oscurecimiento anterior. Esta preferencia es local de la versión 2 y respeta las opciones del sistema para reducir el movimiento y la transparencia.

Comprobar el menú Aa, la búsqueda, los ajustes, las copias y el índice de la Misa con ambos efectos. Los selectores de prefacio y plegaria y el índice se montan directamente en el cuerpo de la página. El fondo debe incluir la cabecera y la barra inferior sin desplazar la lectura. La rama `respaldo/misal-2.0.1-antes-del-ajuste-superior` conserva la versión previa.

En la carpeta react, ejecutar `npm ci` y `COMPROBAR_LITURGIA=1 npm test` con Node 24, Python y patch. La publicación diaria genera la aplicación en dist/v2 después de validar el libro y el calendario. Reutiliza el suplemento de aclamaciones del mismo día y consulta las lecturas del repositorio. La caché, el manifiesto y los datos de lectura tienen un ámbito propio.

El libro, el calendario y el santoral proceden de la edición litúrgica. La compilación trabaja en una copia temporal y finaliza cada paquete anterior antes de preparar la versión 2.
