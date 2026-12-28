/* Dibujos animados de cada panel publicitario (1024 x 640).
   Son ilustraciones, no capturas. Cada función recibe el contexto y el tiempo en segundos. */
const PANELES = (() => {
  const R = '#d3142c', A = '#1d3fbf', M = '#0b1338', B = '#ffffff', N = '#dfe5f8';
  const W = 1024, H = 640;
  const fondo = (c, f) => { c.fillStyle = f; c.fillRect(0, 0, W, H); };
  const caja = (c, f, x, y, w, h) => { c.fillStyle = f; c.fillRect(x, y, w, h); };
  const txt = (c, s, x, y, px, f, ancho = 100, al = 'left') => {
    c.fillStyle = f; c.textAlign = al; c.textBaseline = 'middle';
    c.font = `800 ${px}px Anybody, sans-serif`;
    if ('fontStretch' in c) c.fontStretch = ancho > 120 ? 'expanded' : ancho < 90 ? 'condensed' : 'normal';
    c.fillText(s, x, y);
  };
  const suave = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  // 0 a 1 y vuelta, con pausa en cada extremo
  const pulso = (t, dur, fase = 0) => suave(Math.sin((t / dur + fase) * Math.PI * 2) * 1.4 + .5);

  return {
    kalex(c, t) {
      fondo(c, R);
      // facetas que giran alrededor del nombre
      for (let i = 0; i < 9; i++) {
        const a = i / 9 * Math.PI * 2 + t * .25, b = a + Math.PI * 2 / 9, r = 720;
        c.fillStyle = [M, R, A][i % 3];
        c.beginPath(); c.moveTo(512, 320); c.lineTo(512 + Math.cos(a) * r, 320 + Math.sin(a) * r); c.lineTo(512 + Math.cos(b) * r, 320 + Math.sin(b) * r); c.fill();
      }
      caja(c, B, 132, 190, 760, 260);
      txt(c, 'KALEX', 512, 326, 220, M, 110, 'center');
    },
    // ejemplo de landing: una ventana de navegador que recorre tres pantallas
    nutby(c, t) {
      const CAFE = '#5d5451', ORO = '#c5a059', ROSA = '#d4a5a5', CREMA = '#f9f6f1', BARRA = 76, V = H - BARRA;
      const paso = Math.floor(t / 3.4) % 3, sig = (paso + 1) % 3, y = -V * (paso + (sig - paso) * suave((t / 3.4 % 1 - .74) / .26));
      const boton = (s, x, yy, w, on) => { caja(c, on ? CAFE : ORO, x, yy, w, 70); txt(c, s, x + w / 2, yy + 37, 28, B, 80, 'center'); };
      fondo(c, CREMA);
      c.save(); c.translate(0, BARRA + y);
      // portada
      caja(c, ROSA, 600, 0, 424, V);
      c.save(); c.translate(602, -20);
      c.fillStyle = '#b8443f'; c.beginPath(); c.moveTo(210, 226); c.bezierCurveTo(130, 160, 40, 220, 58, 350); c.bezierCurveTo(74, 470, 150, 520, 210, 488); c.bezierCurveTo(270, 520, 346, 470, 362, 350); c.bezierCurveTo(380, 220, 290, 160, 210, 226); c.fill();
      c.fillStyle = '#6d8a4f'; c.beginPath(); c.moveTo(236, 172); c.quadraticCurveTo(262, 96, 340, 108); c.quadraticCurveTo(322, 180, 236, 172); c.fill();
      c.strokeStyle = CAFE; c.lineWidth = 12; c.lineCap = 'round'; c.beginPath(); c.moveTo(210, 232); c.quadraticCurveTo(214, 190, 246, 168); c.stroke();
      c.translate(210, 340); c.rotate(-.12); c.translate(-210, -322); caja(c, '#f1d9a0', 30, 300, 360, 40);
      c.fillStyle = CAFE; for (let i = 0; i < 18; i++) { const x = 32 + ((i * 20 + t * 26) % 355); c.fillRect(x, 300, 3, i % 5 ? 14 : 26); }
      c.restore();
      ['Ciencia y', 'Empatía para tu', 'Mejor Versión'].forEach((s, i) => txt(c, s, 48, 130 + i * 74, 60, CAFE, 80));
      caja(c, '#e3dad3', 48, 344, 440, 14); caja(c, '#e3dad3', 48, 374, 350, 14);
      boton('Agenda tu cita', 48, 426, 270, t / 3.4 % 1 > .45);
      // planes
      txt(c, 'Planes', 48, V + 74, 60, CAFE, 80);
      ['Presencial', 'Parejas', 'Referidos'].forEach((s, i) => {
        const x = 48 + i * 316, on = paso === 1 && Math.floor(t / 3.4 % 1 * 4) === i, yy = V + (on ? 124 : 140);
        caja(c, on ? ROSA : B, x, yy, 296, 370); txt(c, s, x + 26, yy + 54, 38, CAFE, 80);
        for (let k = 0; k < 4; k++) { caja(c, ORO, x + 26, yy + 112 + k * 42, 16, 16); caja(c, on ? CREMA : '#e3dad3', x + 58, yy + 113 + k * 42, 190 - k * 22, 14); }
        boton('Elegir', x + 26, yy + 282, 244, on);
      });
      // contacto: el formulario se llena solo
      caja(c, ROSA, 0, V * 2, W, V); txt(c, 'Contacto', 48, V * 2 + 74, 60, CAFE, 80);
      ['Nombre', 'Correo', 'Mensaje'].forEach((s, i) => {
        const yy = V * 2 + 132 + i * 96, k = paso === 2 ? suave((t / 3.4 % 1) * 5 - i * .9) : 0;
        caja(c, B, 48, yy, 928, 76); if (k < .02) txt(c, s, 74, yy + 40, 28, '#a89f9a', 80); else caja(c, CAFE, 74, yy + 31, (260 + i * 170) * k, 14);
      });
      boton('Enviar', 48, V * 2 + 440, 250, paso === 2 && t / 3.4 % 1 > .62);
      c.restore();
      // ventana
      caja(c, CAFE, 0, 0, W, BARRA);
      [ROSA, ORO, CREMA].forEach((f, i) => { c.fillStyle = f; c.beginPath(); c.arc(44 + i * 40, BARRA / 2, 12, 0, 7); c.fill(); });
      caja(c, CREMA, 190, 16, 786, 44); txt(c, 'Nutby Arantxa', 212, 39, 26, CAFE, 80);
    },
    erp(c, t) {
      fondo(c, B);
      caja(c, M, 0, 0, 210, H);
      ['Ventas', 'Compras', 'Almacén', 'Finanzas'].forEach((s, i) => {
        const on = Math.floor(t / 1.6) % 4 === i;
        if (on) caja(c, R, 0, 120 + i * 96, 210, 72);
        txt(c, s, 28, 157 + i * 96, 32, B, 80);
      });
      txt(c, 'ERP', 28, 60, 52, B);
      // barras isométricas que se construyen
      for (let i = 0; i < 6; i++) {
        const h = 90 + 300 * suave(((t * .5 + 6 - i * .35) % 5) / 1.6) * (.45 + ((i * 37) % 10) / 18);
        const x = 290 + i * 112, y = 540;
        c.fillStyle = A; c.fillRect(x, y - h, 56, h);
        c.fillStyle = M; c.beginPath(); c.moveTo(x + 56, y - h); c.lineTo(x + 80, y - h - 20); c.lineTo(x + 80, y - 20); c.lineTo(x + 56, y); c.fill();
        c.fillStyle = R; c.beginPath(); c.moveTo(x, y - h); c.lineTo(x + 24, y - h - 20); c.lineTo(x + 80, y - h - 20); c.lineTo(x + 56, y - h); c.fill();
      }
      caja(c, M, 270, 540, 700, 6);
    },
    salas(c, t) {
      fondo(c, N);
      const bloques = [[0, 0, 3], [0, 3.4, 2], [0, 5.8, 2.2], [1, .6, 2], [1, 3, 4], [2, 0, 1.6], [2, 2, 2.8], [2, 5.2, 2.8]];
      const cols = [A, R, M];
      for (let i = 0; i < 3; i++) {
        const x = 40 + i * 320;
        caja(c, B, x, 40, 304, 560); caja(c, M, x, 40, 304, 72);
        txt(c, 'Sala ' + (i + 1), x + 24, 78, 36, B);
      }
      bloques.forEach(([s, ini, dur], i) => {
        const p = suave((t % 9) / .5 - i * .55), x = 40 + s * 320, y = 126 + ini * 58;
        if (p > 0) { caja(c, cols[(i * 2 + s) % 3], x + 14, y, 276, dur * 58 * p); if (p > .9) { caja(c, 'rgba(255,255,255,.9)', x + 32, y + 22, 150, 12); caja(c, 'rgba(255,255,255,.55)', x + 32, y + 44, 96, 10); } }
      });
      const y = 126 + (t * 34 % 460); caja(c, R, 30, y, 964, 5);
    },
    asistencia(c, t) {
      fondo(c, M);
      c.fillStyle = B; c.beginPath(); c.arc(300, 320, 230, 0, 7); c.fill();
      const mano = (a, l, w, f) => { c.strokeStyle = f; c.lineWidth = w; c.lineCap = 'butt'; c.beginPath(); c.moveTo(300, 320); c.lineTo(300 + Math.sin(a) * l, 320 - Math.cos(a) * l); c.stroke(); };
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; c.save(); c.translate(300, 320); c.rotate(a); caja(c, M, -6, -212, 12, i % 3 ? 22 : 42); c.restore(); }
      mano(t * .05 + 4.2, 120, 22, M); mano(t * .6, 175, 14, A); mano(Math.floor(t * 2) * Math.PI / 30, 195, 6, R);
      c.fillStyle = M; c.beginPath(); c.arc(300, 320, 16, 0, 7); c.fill();
      for (let i = 0; i < 5; i++) {
        const k = i + Math.floor(t / 1.2), tarde = k % 4 === 2, p = i ? 1 : suave((t % 1.2) / .4), y = 70 + i * 106;
        caja(c, tarde ? R : A, 600 + (1 - p) * 424, y, 384, 82);
        txt(c, tarde ? 'Tardanza' : 'A tiempo', 628 + (1 - p) * 424, y + 43, 36, B, 80);
      }
    },
    inventario(c, t) {
      fondo(c, A);
      const p = [[512, 320], [180, 150], [850, 130], [170, 510], [860, 500]];
      c.lineWidth = 8; c.strokeStyle = B;
      for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) if (i === 0 || j - i === 1 || j - i === 2) { c.beginPath(); c.moveTo(...p[i]); c.lineTo(...p[j]); c.stroke(); }
      for (let i = 1; i < 5; i++) { const u = (t * .45 + i * .27) % 1; caja(c, R, p[i][0] + (p[0][0] - p[i][0]) * u - 14, p[i][1] + (p[0][1] - p[i][1]) * u - 14, 28, 28); }
      p.forEach(([x, y], i) => {
        const s = i ? 74 : 104 + 10 * pulso(t, 2.4);
        caja(c, B, x - s, y - s * .72, s * 2, s * 1.3); caja(c, i ? M : R, x - s + 12, y - s * .72 + 12, s * 2 - 24, s * 1.3 - 24);
        caja(c, B, x - s * .4, y + s * .58, s * .8, 14);
      });
      txt(c, '5 sedes', 512, 320, 42, B, 80, 'center');
    }
  };
})();
