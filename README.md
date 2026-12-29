# Portafolio de Alessandro Condori

Página estática en HTML, CSS y JavaScript, sin paso de compilación. Abre `index.html` o publícala con GitHub Pages.

- `index.html`: todos los textos, proyectos y habilidades.
- `css/styles.css`: tipografía, colores y diseño responsive.
- `js/escena.js`: mundo 3D (ciudad, telarañas con física, estadio). Los colores están en `PALETAS`.
- `js/caminito.js`: el Caminito Íntimo (calle peatonal, casas, toldos, hinchada, murales y fuegos artificiales).
- `js/estadio.js`: fachada y túnel de Occidente, tribunas, hinchada, telones, sombrillas, banderas, bengalas y humo.
- `js/mascara.js`: mancha roja que descubre la silueta al pasar el cursor sobre el retrato. Sus ajustes están en `MANCHA`.
- `js/paneles.js`: dibujo animado de cada panel de proyecto.
- `js/sonido.js`: sonido de la telaraña y música. Los volúmenes están en `VOLUMEN` y `PISTAS`. En qué parte suena cada canción se decide en `musicaEn`, en `js/app.js`.
- `js/app.js`: une el scroll, el puntero y los botones con la escena.
- `js/three.min.js`: Three.js (licencia MIT).

## Cómo se balancea

Dos clics pegan una telaraña por mano y el tercero lanza la cámara a la siguiente sección. La duración está en `CARGA` y `VIAJE` (segundos), en `js/app.js`. También se puede recorrer todo con scroll normal.

## Cambios frecuentes

**Agregar un proyecto:** copia una sección con `data-escena="panel"` en `index.html` y cambia los textos. La ciudad se alarga sola.

**Usar una captura real en un panel:** guarda la imagen (1024 x 640) en `media/` y agrega `data-imagen="media/mi-captura.webp"` a la sección. Las capturas en 3D necesitan un servidor (GitHub Pages o Live Server); no cargan con doble clic.

**Agregar una habilidad:** hay 12 nudos. Edita el texto y `data-uso` de cada botón en `#nudos`.

**Cambiar los murales de la calle:** edita `MURALES` al inicio de `js/caminito.js`.

**Hacer más largo o corto el recorrido al estadio:** cambia `data-viaje` en la sección `#caminito` y su altura en `css/styles.css`. El camino de la cámara está en `RUTAS`, en `js/escena.js`.

**Cambiar los telones y trapos del estadio:** edita `TELONES` y `TRAPOS` al inicio de `js/estadio.js`. Para poner una imagen en el telón de Sur, agrega `data-telon="media/mi-imagen.webp"` a la sección `#cancha`.

**Cambiar el retrato:** reemplaza `media/alessandro.webp` y `media/silueta.webp` (1392 x 1798, fondo transparente, mismo contorno).

## Rendimiento

- El 3D baja su resolución solo si el equipo no llega a unos 40 cuadros por segundo (`vigila`, en `js/escena.js`).
- Las telarañas grandes se duermen cuando casi no se mueven. Su sensibilidad está en `empuja` y `tope`.
- La ciudad y el estadio se dibujan solo cuando la cámara puede verlos.
- La hinchada del estadio va por sectores. Para aligerar, sube `salto` en `js/estadio.js` o baja la cantidad de `gente` en `js/caminito.js`.

## Entrada y sonido

Los navegadores no permiten que una página suene sin que el visitante haya hecho clic. Por eso la portada pide "Entrar": con ese clic, la música arranca sola al llegar al inventario. El texto está en `#puerta`, en `index.html`.
