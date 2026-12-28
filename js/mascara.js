/* Retrato: una mancha roja sigue al cursor y deja ver la silueta de Alessandro.
   La silueta es media/silueta.webp (mismo tamaño y contorno que media/alessandro.webp).
   Para ajustar la mancha cambia estos valores: */
const MANCHA = {
  tamano: 1,      // 1 = normal, 1.5 = más grande
  velocidad: 1,   // qué tan rápido ondula
  ondas: 1,       // 0 = bordes lisos, 2 = muy irregular
  arrastre: 1     // cuánto se estira al mover el cursor
};

function crearMascara(caja, seMueve) {
  const W = 960, H = 1240, lienzo = caja.querySelector('canvas'), c = lienzo.getContext('2d'); lienzo.width = W; lienzo.height = H;
  const silueta = new Image(); silueta.src = 'media/silueta.webp';

  // la mancha son varias gotas que se juntan: la principal y otras que la persiguen con retraso
  const gotas = [
    { r: 172, sigue: 18, orbita: 0, giro: 0 },
    { r: 112, sigue: 10, orbita: 132, giro: .9 },
    { r: 98, sigue: 7.5, orbita: 150, giro: -.7 },
    { r: 84, sigue: 6, orbita: 166, giro: .55 },
    { r: 70, sigue: 5, orbita: 178, giro: -1.05 }
  ].map((g, i) => ({ ...g, x: W / 2, y: 470, fase: i * 2.1 }));

  // contorno de la mancha: se mide en una cuadrícula y se unen los puntos del borde
  const Q = 12, NX = Math.ceil(W / Q) + 1, NY = Math.ceil(H / Q) + 1, campo = new Float32Array(NX * NY);
  function contorno(t, escala) {
    const o = 18 * MANCHA.ondas, puntos = gotas.map(g => [g.x + Math.cos(t * g.giro + g.fase) * g.orbita * escala, g.y + Math.sin(t * g.giro * 1.15 + g.fase) * g.orbita * .9 * escala, (g.r * escala * (1 + .1 * Math.sin(t * 1.7 + g.fase))) ** 2]);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const x0 = i * Q, y0 = j * Q;
      const x = x0 + o * Math.sin(y0 * .021 + t * 1.5) + o * .6 * Math.sin((x0 + y0) * .043 - t * 2.1), y = y0 + o * Math.sin(x0 * .024 - t * 1.3) + o * .6 * Math.sin((x0 - y0) * .039 + t * 1.8);
      let s = 0; for (const [a, b, r] of puntos) s += r / ((x - a) * (x - a) + (y - b) * (y - b) + 1); campo[j * NX + i] = s - 1;
    }
    const p = new Path2D();
    for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) {
      const v = [campo[j * NX + i], campo[j * NX + i + 1], campo[(j + 1) * NX + i + 1], campo[(j + 1) * NX + i]];
      if (v[0] <= 0 && v[1] <= 0 && v[2] <= 0 && v[3] <= 0) continue;
      const e = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]; let primero = true;
      const pon = (x, y) => { primero ? p.moveTo(x * Q, y * Q) : p.lineTo(x * Q, y * Q); primero = false; };
      for (let k = 0; k < 4; k++) { const n = (k + 1) % 4, a = v[k], b = v[n]; if (a > 0) pon(...e[k]); if (a > 0 !== b > 0) { const u = a / (a - b); pon(e[k][0] + (e[n][0] - e[k][0]) * u, e[k][1] + (e[n][1] - e[k][1]) * u); } }
      p.closePath();
    }
    return p;
  }

  const p = { mx: W / 2, my: 470, r: 0, meta: 0 };
  let corre = false, antes = 0, reloj = 0, muestra = -1, espera;
  const junta = () => gotas.forEach(g => { g.x = p.mx; g.y = p.my; });
  function cuadro(ms) {
    const dt = Math.min(.05, (ms - antes) / 1000 || .016); antes = ms; const vivo = seMueve(); if (vivo) reloj += dt * MANCHA.velocidad;
    if (muestra >= 0) { // presentación: la mancha cruza la cara una vez
      muestra += dt / 2.8; const k = Math.min(1, muestra); p.mx = 230 + 520 * k; p.my = 450 - Math.sin(k * 6.283) * 130; p.meta = k < .86 ? 1 : 0; if (k === 1) muestra = -1;
    }
    p.r += (p.meta - p.r) * (vivo ? 1 - Math.exp(-dt * 7) : 1);
    for (const g of gotas) { const f = vivo ? 1 - Math.exp(-dt * g.sigue / Math.max(.1, MANCHA.arrastre)) : 1; g.x += (p.mx - g.x) * f; g.y += (p.my - g.y) * f; }
    c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, W, H);
    if (p.r < .02 && p.meta === 0) { corre = false; p.r = 0; return; }
    if (silueta.complete && silueta.naturalWidth) { c.fillStyle = '#000'; c.fill(contorno(reloj, p.r * MANCHA.tamano)); c.globalCompositeOperation = 'source-in'; c.drawImage(silueta, 0, 0, W, H); }
    requestAnimationFrame(cuadro);
  }
  const arranca = () => { if (!corre) { corre = true; antes = performance.now(); requestAnimationFrame(cuadro); } };
  const sigue = e => { clearTimeout(espera); muestra = -1; const k = W / caja.offsetWidth; p.mx = e.offsetX * k; p.my = e.offsetY * k; if (p.r < .02) junta(); p.meta = 1; arranca(); };
  const quita = () => { p.meta = 0; };
  caja.addEventListener('pointermove', sigue); caja.addEventListener('pointerdown', sigue);
  caja.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') quita(); else espera = setTimeout(quita, 900); });
  caja.addEventListener('pointercancel', quita);
  return { presentar() { if (seMueve() && !corre) { muestra = 0; p.mx = 230; p.my = 450; junta(); arranca(); } } };
}
