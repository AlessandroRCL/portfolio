/* Une el scroll y los controles de la página con la escena 3D. */
(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const cuerpo = document.body, canvas = $('#escena');
  const paradas = $$('.parada');
  paradas.forEach((p, i) => p.dataset.lado = i % 2 ? 1 : -1); // lado del panel 3D

  /* Habilidades: funciona también sin 3D */
  const uso = $('#uso'), nudos = $$('#nudos button');
  let mundo = null;
  nudos.forEach((b, k) => {
    b.type = 'button'; b.setAttribute('aria-pressed', k === 0);
    b.addEventListener('click', () => {
      nudos.forEach(o => o.setAttribute('aria-pressed', o === b));
      uso.querySelector('strong').textContent = b.textContent;
      uso.querySelector('span').textContent = b.dataset.uso;
      if (mundo) mundo.pulsarNudo(k);
    });
  });

  try {
    mundo = crearEscena(canvas, paradas.map(p => ({ ...p.dataset })));
  } catch (e) {
    console.warn('Sin 3D:', e); cuerpo.classList.add('sin3d'); mundo = null;
  }

  /* Movimiento: respeta la preferencia del sistema y se puede pausar */
  const boton = $('#movimiento'), reducido = matchMedia('(prefers-reduced-motion: reduce)');
  let mueve = !reducido.matches;
  const pintaBoton = () => { boton.firstElementChild.textContent = mueve ? 'Pausar' : 'Activar'; };
  pintaBoton();
  boton.addEventListener('click', () => { mueve = !mueve; pintaBoton(); });
  reducido.addEventListener('change', e => { mueve = !e.matches; pintaBoton(); });

  /* Sonido: se despierta con el primer clic o toque, y se puede silenciar */
  const sonido = crearSonido(), botonSonido = $('#sonido');
  const pintaSonido = () => { botonSonido.setAttribute('aria-pressed', sonido.activo); botonSonido.title = sonido.activo ? 'Silenciar' : 'Activar sonido'; };
  pintaSonido(); botonSonido.addEventListener('click', () => { sonido.alternar(); pintaSonido(); if (sonido.activo) sonido.telarana(0); });
  for (const t of ['pointerup', 'keydown']) addEventListener(t, sonido.despierta, { passive: true });

  /* Puerta de entrada: el primer clic es el que da permiso para que suene la música más adelante */
  const raiz = document.documentElement, puerta = $('#puerta');
  if (mundo) {
    const resto = [$('.saltar'), $('header'), ...paradas.slice(1)], entrar = $('#entrar');
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    puerta.hidden = false; raiz.classList.add('espera'); resto.forEach(e => { e.inert = true; }); mundo.puerta(true); scrollTo(0, 0);
    const insiste = () => { entrar.classList.remove('mira'); void entrar.offsetWidth; entrar.classList.add('mira'); }; // si intenta bajar, el botón llama la atención
    const abre = conSonido => {
      if (puerta.hidden) return; puerta.hidden = true; raiz.classList.remove('espera'); resto.forEach(e => { e.inert = false; }); mundo.puerta(false);
      removeEventListener('wheel', insiste); removeEventListener('touchmove', insiste);
      sonido.poner(conSonido); pintaSonido(); if (conSonido) sonido.telarana(.4);
      medir(); const destino = location.hash.length > 1 && document.getElementById(location.hash.slice(1)); if (destino && destino.id !== 'inicio') requestAnimationFrame(() => destino.scrollIntoView({ behavior: 'instant' }));
    };
    addEventListener('wheel', insiste, { passive: true }); addEventListener('touchmove', insiste, { passive: true });
    entrar.addEventListener('click', () => abre(true)); $('#entrar-mudo').addEventListener('click', () => abre(false));
    const enfoca = () => { if (!puerta.hidden) entrar.focus({ preventScroll: true, focusVisible: false }); };
    enfoca(); addEventListener('load', () => setTimeout(enfoca, 60)); // con un enlace directo (#cancha) el navegador le quita el foco
  }

  /* Medidas de cada sección */
  let tops = [], altos = [], V = 1;
  const anchos = nudos.map(() => 60); // ancho de cada etiqueta, medido una sola vez
  const viajes = paradas.map(p => +p.dataset.viaje || 1); // pantallas de scroll que dura el recorrido a la siguiente
  const medir = () => {
    V = innerHeight; tops = paradas.map(p => p.offsetTop); altos = paradas.map(p => p.offsetHeight);
    nudos.forEach((b, k) => { anchos[k] = b.offsetWidth; });
    if (mundo) mundo.medir();
  };
  let espera; const remedir = () => { clearTimeout(espera); espera = setTimeout(medir, 80); };
  addEventListener('resize', remedir); medir();
  document.fonts.ready.then(() => { medir(); if (mundo) mundo.redibujar(); });

  /* Dónde estamos: parada actual y avance (0 a 1) hacia la siguiente */
  const situar = y => {
    let i = 0; while (i < tops.length - 1 && y >= tops[i + 1]) i++;
    const tramo = Math.min(V * viajes[i], altos[i]), quieto = Math.max(0, altos[i] - tramo), dentro = y - tops[i];
    const u = i === tops.length - 1 ? 0 : Math.min(1, Math.max(0, (dentro - quieto) / tramo));
    return { parada: i, u, hold: quieto ? Math.min(1, Math.max(0, dentro / quieto)) : 0 };
  };

  const h1 = $$('h1 span'), retrato = $('#retrato .foto'), enlaces = $$('nav a');
  const lista = $$('#nudos li'), habilidades = $('#habilidades');
  const vistas = paradas.map(p => p.firstElementChild);
  // en celular el menú se esconde al bajar y vuelve al subir
  let previo = scrollY; addEventListener('scroll', () => { const y = scrollY; if (Math.abs(y - previo) > 8) { cuerpo.classList.toggle('bajando', y > previo && y > 80); previo = y; } }, { passive: true });
  let suaveY = scrollY, px = 0, py = 0, ax = 0;

  let msNombre = 0;
  const dom = (y, ms) => {
    // el texto que sale se desvanece antes de chocar con el menú
    if (mundo) { const s = situar(y); vistas.forEach((v, i) => { const o = i === s.parada ? Math.min(1, Math.max(0, 1 - (s.u - .1) / .28)) : i === s.parada + 1 && viajes[s.parada] > 1 ? Math.min(1, Math.max(0, (s.u - .88) / .1)) : 1; if (v.o !== o) { v.o = o; v.style.opacity = o; } }); }
    // color del encabezado según la sección que tiene detrás
    let arriba = 0; while (arriba < tops.length - 1 && tops[arriba + 1] - y < 40) arriba++;
    const ink = paradas[arriba].dataset.paleta === 'blanco' ? 'oscuro' : 'claro';
    if (cuerpo.dataset.ink !== ink) cuerpo.dataset.ink = ink;
    let id = ''; for (let i = arriba; i >= 0; i--) if (paradas[i].id) { id = paradas[i].id; break; }
    enlaces.forEach(a => a.hash === '#' + id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    // el nombre se estira y encoge, un renglón contra el otro
    if (y < V && ms - msNombre > 40) {
      msNombre = ms;
      const s = mueve ? Math.sin(ms / 1900) * 7 + ax * 14 : 0;
      h1[0].style.setProperty('--ancho', (82 + s).toFixed(1) + '%'); h1[1].style.setProperty('--ancho', (94 - s).toFixed(1) + '%');
    }
  };

  let vuelo = null, msAnt = 0, paradaAntes = 0, avanceAntes = 0;
  const CARGA = .5, VIAJE = 1.75;
  const avanzar = dt => {
    const v = vuelo; v.t += dt; let y, tension = 0;
    if (v.t < CARGA) { const k = v.t / CARGA; tension = k * k * (3 - 2 * k); y = v.y0 + (v.yq - v.y0) * tension; }
    else { const k = Math.min(1, (v.t - CARGA) / v.dura); y = v.yq + (v.y1 - v.yq) * (1 - Math.pow(1 - k, v.curva)); if (k === 1) vuelo = null; }
    scrollTo({ top: y, behavior: 'instant' }); suaveY = y; return { y, tension };
  };

  /* Música según el recorrido: [volumen, brillo] de cada pista. u va de 0 a 1 hacia la siguiente sección */
  let avisado = 0;
  const rampa = (x, a, b) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const musicaEn = ({ parada, u }) => {
    const cam = mundo.iHab + 1, inventario = mundo.iHab - 1, bajito = .3;
    if (parada === inventario - 1) return { josimar: [bajito * rampa(u, .6, 1)] };       // aparece al llegar al inventario
    if (parada === inventario) return { josimar: [bajito + .1 * rampa(u, 0, 1)] };       // de fondo, bajito
    if (parada === mundo.iHab) return { josimar: [bajito + .1 + (.9 - bajito) * rampa(u, .22, .7)] }; // sube al doblar hacia el Caminito
    if (parada === cam) return {
      josimar: [1 - .78 * rampa(u, .36, .5) - .22 * rampa(u, .55, .68), 1 - .45 * rampa(u, .48, .56)], // baja al llegar a Occidente
      cantico: [rampa(u, .42, .66), .25 + .75 * rampa(u, .56, .67)]                     // se oye apagado en el túnel y estalla al salir
    };
    if (parada === cam + 1) return { cantico: [1 - rampa(u, .3, .95)] };                // se queda atrás al salir del estadio
    return {};
  };

  const ciclo = ms => {
    requestAnimationFrame(ciclo); if (document.hidden) return;
    const dt = Math.min(.05, (ms - msAnt) / 1000); msAnt = ms;
    const viaje = vuelo && mundo ? avanzar(dt) : null;
    const y = viaje ? viaje.y : Math.max(0, scrollY); ax += (px - ax) * .06; dom(y, ms); if (!mundo) return;
    // si el salto es enorme (enlace del menú) la cámara no recorre toda la ciudad
    if (Math.abs(y - suaveY) > V * 3) suaveY = y - Math.sign(y - suaveY) * V * 1.2;
    suaveY += (y - suaveY) * (mueve ? .13 : 1);
    // borde entre dos colores de sección visible en pantalla
    let borde = null, a = 0; while (a < tops.length - 1 && tops[a + 1] <= y - 110) a++;
    let palA = paradas[a].dataset.paleta, palB = palA;
    if (a < tops.length - 1) { const t = tops[a + 1] - y; if (t < V + 110) { borde = t; palB = paradas[a + 1].dataset.paleta; } }
    const s = situar(suaveY); mundo.cuadro(ms, { ...s, borde, palA, palB, mueve, tension: viaje ? viaje.tension : 0 });
    // al bajar con scroll también sale una telaraña: suena más suave y solo hacia adelante
    if (mueve && !vuelo && s.parada < mundo.iHab && s.parada === paradaAntes && avanceAntes < .04 && s.u >= .04) sonido.telarana(s.parada % 2 ? -1 : 1, true);
    paradaAntes = s.parada; avanceAntes = s.u;
    sonido.mezcla(musicaEn(s), dt);
    // si nadie ha tocado la página, el navegador no deja sonar: se avisa al empezar la música y otra vez en el Caminito
    const momento = s.parada === mundo.iHab - 1 ? 1 : s.parada === mundo.iHab + 1 ? 2 : 0;
    if (momento > avisado && sonido.falta) { avisado = momento; avisar('Haz clic para escuchar la música', innerWidth / 2 - 150, innerHeight * (innerWidth < 761 ? .45 : .84)); }
    // etiquetas pegadas a los nudos de la telaraña
    const listos = (s.parada === mundo.iHab && s.u < .3) || (s.parada === mundo.iHab - 1 && s.u > .86);
    lista[0].parentNode.classList.toggle('listos', listos);
    if (listos) {
      const v = habilidades.firstElementChild.getBoundingClientRect();
      lista.forEach((li, k) => { const [x, yy] = mundo.nudoEnPantalla(k), m = anchos[k] / 2 + 6; li.style.transform = `translate(${Math.min(innerWidth - m, Math.max(m, x)).toFixed(1)}px,${(yy - v.top).toFixed(1)}px)`; });
    }
  };

  /* Puntero */
  addEventListener('pointermove', e => {
    px = e.clientX / innerWidth * 2 - 1; py = e.clientY / innerHeight * 2 - 1;
    if (mundo) mundo.mover(e.clientX, e.clientY, e.pointerType === 'mouse');
    if (mueve && e.pointerType === 'mouse') retrato.style.setProperty('--ry', (px * 9).toFixed(1) + 'deg');
  }, { passive: true });
  canvas.addEventListener('mousedown', e => e.preventDefault()); // tres clics seguidos no seleccionan texto
  const aviso = $('#aviso'); let quitaAviso;
  const avisar = (texto, x, y) => {
    clearTimeout(quitaAviso); aviso.classList.toggle('ver', !!texto); if (!texto) return;
    aviso.textContent = texto; const w = aviso.offsetWidth, h = aviso.offsetHeight;
    aviso.style.transform = `translate(${Math.min(innerWidth - w - 12, Math.max(12, x + 22))}px,${Math.min(innerHeight - h - 12, Math.max(76, y + 22))}px)`;
    quitaAviso = setTimeout(() => aviso.classList.remove('ver'), 4000);
  };
  const disparar = e => {
    if (!mundo || vuelo) return;
    if (!puerta.hidden) { $('#entrar').click(); return; } // tocar la ciudad también es entrar
    const r = mundo.tocar(e.clientX, e.clientY);
    if (r === 'una' || r === 'dos') { sonido.despierta(); sonido.telarana(e.clientX / innerWidth * 2 - 1); }
    if (r === 'una') avisar('Ahora lanza la otra', e.clientX, e.clientY);
    if (r === 'dos') avisar('Toca otra vez para balancearte', e.clientX, e.clientY);
    if (r === 'impulso') { avisar(''); impulso(); }
  };
  canvas.addEventListener('click', disparar);

  /* Retrato: la máscara aparece donde apunta el cursor o el dedo */
  const mascara = crearMascara(retrato, () => mueve);
  retrato.addEventListener('mousedown', e => e.preventDefault());
  retrato.addEventListener('click', e => { if (e.pointerType !== 'touch') disparar(e); });
  new IntersectionObserver((v, o) => { if (v[0].isIntersecting) { o.disconnect(); setTimeout(mascara.presentar, 500); } }, { threshold: .5 }).observe(retrato);

  /* Impulso: tensa las dos telarañas y sale disparado a la siguiente sección */
  function impulso() {
    const i = situar(scrollY).parada;
    if (i === tops.length - 1) { mundo.frenar(); scrollTo({ top: 0, behavior: mueve ? 'smooth' : 'instant' }); return; }
    viajar(i);
  }
  function viajar(i) {
    const y1 = Math.min(document.documentElement.scrollHeight - V, tops[i + 1] - parseFloat(getComputedStyle(paradas[i + 1]).scrollMarginTop));
    if (!mueve) { mundo.frenar(); scrollTo({ top: y1, behavior: 'instant' }); return; }
    vuelo = { t: 0, y0: scrollY, yq: Math.max(scrollY, tops[i] + altos[i] - V * viajes[i]), y1, dura: VIAJE * (1 + (viajes[i] - 1) * 1.25), curva: viajes[i] > 1 ? 1.25 : 1.9 }; mundo.despegar();
  }
  const frenar = () => { if (vuelo) { vuelo = null; mundo.frenar(); } };
  addEventListener('wheel', frenar, { passive: true }); addEventListener('touchmove', frenar, { passive: true });
  addEventListener('keydown', e => { if (/^(Arrow|Page|Home|End| )/.test(e.key)) frenar(); });
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', frenar));

  /* Penales */
  if (mundo) {
    const META = 3, grito = $('#grito'), marcador = $('#marcador');
    $('#patear').addEventListener('click', () => mundo.patear(Math.random() * 2 - 1));
    mundo.alPatear((fase, goles, tiros) => {
      const que = { red: '¡Gol!', rebote: 'La tapó.', fuera: 'Afuera.' }[fase];
      marcador.textContent = `${que} Goles: ${goles} de ${META}`;
      if (fase === 'red') sonido.gol();
      if (fase === 'red') { grito.textContent = goles >= META ? '¡Triplete!' : '¡Gooool!'; grito.classList.remove('va'); void grito.offsetWidth; grito.classList.add('va'); }
      // con el tercer gol se celebra un momento y se pasa solo a la última sección
      if (goles >= META) {
        const i = paradas.findIndex(p => p.id === 'cancha'), y = scrollY;
        setTimeout(() => { mundo.reiniciar(); marcador.textContent = `Goles: 0 de ${META}`; if (!vuelo && Math.abs(scrollY - y) < V * .25) viajar(i); }, 2600);
      }
    });
  }
  requestAnimationFrame(ciclo);
})();
