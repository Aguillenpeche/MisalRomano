# Misal Romano

[Abrir la aplicación](https://aguillenpeche.github.io/MisalRomano/react/) · [Abrir la portada original](https://aguillenpeche.github.io/MisalRomano/)

[Instalar en iPhone con el icono blanco](https://aguillenpeche.github.io/MisalRomano/react/iphone.html). En Safari, pulsa **Compartir → Añadir a pantalla de inicio** y activa **Abrir como app web**. Si ya hay otro icono instalado, consérvalo mientras compruebas el nuevo. Las dos instalaciones pueden tener datos locales distintos.

El Misal funciona como aplicación web instalable en el móvil. En iPhone, abre el enlace en Safari y elige **Compartir → Añadir a pantalla de inicio**. En Android, abre el menú de Chrome y elige **Instalar aplicación** o **Añadir a pantalla de inicio**.

En **Aa → Fondo**, elige **Blanco**, **Claro** (marfil) o **Noche**. Al abrir la aplicación aparece el logotipo sobre blanco. La portada lo sustituye en cuanto está lista, sin temporizador, con el fondo elegido. Quienes usaban Azul pasan a Blanco y las demás preferencias se conservan.

## Seguir la Santa Misa

Pulsa **Seguir la Santa Misa** para entrar en la guía. **Índice** lleva a un momento de la celebración y **Respuestas** alterna entre el texto completo y las intervenciones de los fieles. **Salir** guarda la posición en el dispositivo para ese día. **Terminar la Misa** permite empezar de nuevo.

La guía intercala las lecturas disponibles en la liturgia de la Palabra. Tras el Evangelio continúa con la homilía. El Gloria y el Credo se pueden mostrar u ocultar. La elección de la plegaria es manual. En **Preparar la Misa** y **Prefacios** se puede buscar por título, celebración o palabras del texto. La preparación se guarda para hoy.

Toca la fecha para abrir el calendario. Cada marca de color indica el color litúrgico. La marca de verificación señala las lecturas guardadas en el dispositivo. **Celebraciones** abre la lista del mes. El calendario de la CEE incluido cubre del 29 de noviembre de 2026 al 31 de diciembre de 2027. Fuera de ese intervalo se muestra el calendario calculado, que puede omitir memorias y fiestas locales.

## Qué comparte con el Misal original

- Las nuevas instalaciones usan **Misa de cada día**. Puedes elegir **Ciudad Redonda** en **Aa → Lecturas**. Si falta la edición elegida para una fecha, se muestra la disponible sin cambiar tu preferencia.
- La compilación extrae los capítulos, prefacios y plegarias de `../index.html` y copia los iconos del repositorio. Los textos se actualizan en la edición original.
- La aplicación consulta `../lecturas.json`, que ya publica la tarea diaria de GitHub Pages. El primer acceso requiere conexión. Solo se puede consultar sin conexión lo que se haya descargado en ese dispositivo.
- Esta versión guarda sus propios ajustes, marcadores, última posición y preparación de la Misa. El servicio sin conexión se limita a la carpeta `react/`. La voz disponible depende del teléfono y del navegador.

## Actualizaciones

Cuando hay una versión nueva lista, al abrir la app o volver a ella puedes elegir **Actualizar ahora** o **Más tarde**. Si lo dejas para más tarde, seguirás usando la misma versión aunque cierres la app. Se te volverá a preguntar al abrirla. La primera instalación no muestra este aviso. Las lecturas del día se renuevan por separado.

## Desarrollo

Se necesitan el repositorio completo y Node.js 24. Desde la raíz del proyecto, ejecuta

```sh
cd react
npm ci --ignore-scripts
npm test
npm run dev
```

El servidor local de Vite consulta el archivo de lecturas publicado en GitHub Pages. El servicio sin conexión solo se activa en la versión compilada. Para probarlo en local, ejecuta `npm run preview` después de `npm test`.

## Publicación

GitHub Actions ejecuta `npm test`, que genera los datos del libro, comprueba los tipos de TypeScript, prepara la aplicación con Vite y ejecuta las pruebas. Después copia `dist/` a `_site/react/`. No hay que subir los archivos generados ni mantener otro servidor.

Los textos del Misal Romano y del Leccionario conservan la atribución de la edición original a la Conferencia Episcopal Española. Las licencias de Manrope y Cardo se incluyen en [licencias.txt](public/licencias.txt).

## Copias de seguridad

En **Más opciones (…) → Copias de seguridad** puedes crear una copia, descargarla o restaurarla. Elige un día de la lista o usa el calendario y pulsa **Ir**. Verás la hora, el tipo de copia y cuántos marcadores contiene. Pulsa una copia para revisarla antes de confirmar la restauración. Con **Todas las fechas** vuelves al historial.

Cada copia incluye ajustes de lectura y voz, marcadores, la preparación de la Misa con su fecha y la última posición. Las lecturas que se actualizan por internet se conservan por separado.

La copia del día se actualiza al usar la app y guardar cambios. Este dispositivo conserva 12 días de uso, 12 copias manuales, el cambio anterior y 3 copias previas a restaurar. Antes de borrar la app o cambiar de móvil, elige **Descargar copia** y guarda el archivo en un lugar privado. En la nueva instalación, pulsa **Abrir archivo** y confirma la restauración.
