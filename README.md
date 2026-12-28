# Portafolio de Alessandro Condori

Página estática en HTML, CSS y JavaScript, sin paso de compilación. Abre `index.html` o publícala con GitHub Pages.

- `index.html`: todos los textos, proyectos y habilidades.
- `css/styles.css`: tipografía, colores y diseño responsive.
- `js/escena.js`: mundo 3D (ciudad, telarañas con física, estadio). Los colores están en `PALETAS`.
- `js/estadio.js`: tribunas, hinchada, telones, sombrillas, banderas, bengalas y humo.
- `js/mascara.js`: mancha roja que descubre la silueta al pasar el cursor sobre el retrato. Sus ajustes están en `MANCHA`.
- `js/paneles.js`: dibujo animado de cada panel de proyecto.
- `js/app.js`: une el scroll, el puntero y los botones con la escena.
- `js/three.min.js`: Three.js (licencia MIT).

## Cómo se balancea

Dos clics pegan una telaraña por mano y el tercero lanza la cámara a la siguiente sección. La duración está en `CARGA` y `VIAJE` (segundos), en `js/app.js`. También se puede recorrer todo con scroll normal.

## Cambios frecuentes

**Agregar un proyecto:** copia una sección con `data-escena="panel"` en `index.html` y cambia los textos. La ciudad se alarga sola.

**Usar una captura real en un panel:** guarda la imagen (1024 x 640) en `media/` y agrega `data-imagen="media/mi-captura.webp"` a la sección. Las capturas en 3D necesitan un servidor (GitHub Pages o Live Server); no cargan con doble clic.

**Agregar una habilidad:** hay 12 nudos. Edita el texto y `data-uso` de cada botón en `#nudos`.

**Cambiar los telones y trapos del estadio:** edita `TELONES` y `TRAPOS` al inicio de `js/estadio.js`. Para poner una imagen en el telón detrás del arco, agrega `data-telon="media/mi-imagen.webp"` a la sección `#cancha`.

**Cambiar el retrato:** reemplaza `media/alessandro.webp` y `media/silueta.webp` (1392 x 1798, fondo transparente, mismo contorno).
