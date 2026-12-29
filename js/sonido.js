/* Sonido de la telaraña (generado con código) y música de fondo (archivos en media/).
   El navegador solo deja sonar después del primer clic o toque del visitante. */
const VOLUMEN = {
  general: .55,
  telarana: .75,   // al lanzarla con un clic
  balanceo: .4     // la que sale sola al bajar con scroll
};
// música: el volumen de cada momento lo decide musicaEn(), en js/app.js
const PISTAS = {
  josimar: { archivo: 'media/josimar.mp3', volumen: .6 },   // Caminito Íntimo
  cantico: { archivo: 'media/cantico.mp3', volumen: .62 }   // estadio
};

function crearSonido() {
  let ctx = null, salida = null, ruido = null, maestro = null, activo = true, tocado = false, euforia = 0;
  try { activo = localStorage.getItem('sonido') !== 'no'; } catch { /* sin almacenamiento: queda encendido */ }

  function prepara(c, destino) {
    salida = c.createDynamicsCompressor(); salida.threshold.value = -10; salida.ratio.value = 6; salida.attack.value = .002; salida.release.value = .12;
    const g = c.createGain(); g.gain.value = VOLUMEN.general; salida.connect(g).connect(destino); maestro = destino;
    ruido = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  // se llama en cada clic o toque: crea el audio la primera vez y lo despierta si se durmió
  function despierta() {
    const A = window.AudioContext || window.webkitAudioContext; if (!A || !activo) return;
    const primera = !tocado; tocado = true;
    if (!ctx) { ctx = new A(); prepara(ctx, ctx.destination); }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    // Safari exige que cada audio arranque una vez dentro de un toque
    if (primera && /Apple/.test(navigator.vendor)) for (const p of pistas) { monta(p); if (p.el) p.el.play().then(() => { if (p.meta < .01) p.el.pause(); }).catch(() => {}); }
  }

  /* ---------- Música ---------- */
  const web = location.protocol.startsWith('http');
  const pistas = Object.entries(PISTAS).map(([nombre, p]) => ({ nombre, ...p, el: null, hay: web ? null : true, nivel: 0, meta: 0, brillo: 1, gana: null, filtro: null, espera: false }));
  if (web) for (const p of pistas) fetch(p.archivo, { method: 'HEAD' }).then(r => { p.hay = r.ok; }).catch(() => {});
  function monta(p) {
    if (p.el || p.hay === false) return; p.el = new Audio(p.archivo); p.el.loop = true; p.el.preload = 'auto'; p.el.volume = web ? 1 : 0;
    p.el.addEventListener('error', () => { p.hay = false; });
  }
  // en internet pasa por filtros (dentro del túnel se oye apagada); con doble clic en el archivo solo cambia el volumen
  function conecta(p) {
    if (!web || p.gana || !ctx) return; p.filtro = ctx.createBiquadFilter(); p.filtro.type = 'lowpass'; p.filtro.frequency.value = 18000; p.gana = ctx.createGain(); p.gana.gain.value = 0;
    ctx.createMediaElementSource(p.el).connect(p.filtro).connect(p.gana).connect(maestro);
  }
  // se llama en cada cuadro con el nivel (0 a 1) que le toca a cada pista
  function mezcla(metas, dt) {
    euforia *= Math.exp(-dt * .55);
    for (const p of pistas) {
      const [meta, brillo = 1] = metas[p.nombre] || [0]; p.meta = activo && !document.hidden ? meta : 0;
      if (p.meta > 0 && !p.el) monta(p); // empieza a descargar recién cuando hace falta
      if (!p.el || !tocado || p.hay === false) continue;
      if (p.meta > .01 && p.el.paused && !p.espera) {
        if (p.nivel < .02) p.el.currentTime = 0; p.espera = true; conecta(p);
        p.el.play().catch(e => { if (e.name === 'NotAllowedError') tocado = false; }).finally(() => { p.espera = false; });
      }
      p.nivel += (p.meta - p.nivel) * (1 - Math.exp(-dt * 3.2)); p.brillo += (brillo - p.brillo) * (1 - Math.exp(-dt * 4));
      const v = Math.min(1, p.volumen * p.nivel * (p.nombre === 'cantico' ? 1 + euforia * .5 : 1));
      if (p.gana) { p.gana.gain.setTargetAtTime(v, ctx.currentTime, .04); p.filtro.frequency.setTargetAtTime(420 * Math.pow(42, p.brillo), ctx.currentTime, .05); } else if (!web) p.el.volume = v;
      if (p.meta < .01 && p.nivel < .01 && !p.el.paused && !p.espera) p.el.pause();
    }
  }
  const calla = () => { for (const p of pistas) if (p.el) p.el.pause(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) calla(); });

  // curva de volumen: sube rápido y se apaga
  const golpe = (p, t, sube, dura, nivel) => { p.setValueAtTime(.0001, t); p.exponentialRampToValueAtTime(nivel, t + sube); p.exponentialRampToValueAtTime(.0001, t + sube + dura); };
  // crece parejo y corta de golpe: es lo que da el «zuip»
  const latigo = (p, t, sube, corta, nivel) => { p.setValueAtTime(nivel * .06, t); p.linearRampToValueAtTime(nivel, t + sube); p.exponentialRampToValueAtTime(nivel * .05, t + sube + corta); p.linearRampToValueAtTime(0, t + sube + corta + .05); };
  function soplo(c, a, t, dura, tipo, q, tonos, nivel, sube = .004, forma = golpe) {
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = ruido; f.type = tipo; f.Q.value = q;
    f.frequency.setValueAtTime(tonos[0][1], t); for (const [dt, hz] of tonos.slice(1)) f.frequency.exponentialRampToValueAtTime(hz, t + dt);
    forma(g.gain, t, sube, dura, nivel); s.connect(f).connect(g).connect(a); s.start(t, Math.random() * .5, sube + dura + .08);
  }
  function tono(c, a, t, dura, tipo, de, hasta, en, nivel, sube = .004) {
    const o = c.createOscillator(), g = c.createGain(); o.type = tipo; o.frequency.setValueAtTime(de, t); o.frequency.exponentialRampToValueAtTime(hasta, t + en);
    golpe(g.gain, t, sube, dura, nivel); o.connect(g).connect(a); o.start(t); o.stop(t + sube + dura + .05);
  }

  /* Telaraña: chasquido, silbido que sube, hilo que vibra y golpe seco al pegarse */
  function telarana(c, lado, nivel) {
    const t = c.currentTime + .005, k = .92 + Math.random() * .18, bus = c.createGain(); bus.gain.value = nivel;
    if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.setValueAtTime(lado * .15, t); p.pan.linearRampToValueAtTime(lado * .45, t + .22); bus.connect(p).connect(salida); } else bus.connect(salida);
    soplo(c, bus, t, .02, 'highpass', .7, [[0, 2400]], .7, .001);
    soplo(c, bus, t + .004, .03, 'bandpass', 1.6, [[0, 620 * k], [.085, 5200 * k], [.12, 3400 * k]], 3.4, .082, latigo);
    soplo(c, bus, t + .004, .024, 'bandpass', 8, [[0, 800 * k], [.09, 7000 * k]], 3, .086, latigo);
    tono(c, bus, t + .01, .06, 'triangle', 260 * k, 1500 * k, .085, .22, .05);
    soplo(c, bus, t + .11, .15, 'highpass', .6, [[0, 4200 * k], [.14, 6500 * k]], .3, .006); // el hilo cortando el aire
    const p = t + .235; // la telaraña tarda esto en llegar al edificio
    tono(c, bus, p, .13, 'sine', 220 * k, 70, .08, .8); soplo(c, bus, p, .06, 'lowpass', .8, [[0, 2400], [.05, 500]], 1.3, .001);
  }

  return {
    despierta, mezcla,
    gol() { euforia = 1; }, // la barra canta más fuerte
    get falta() { return activo && !tocado && pistas.some(p => p.hay); }, // hay música, pero nadie ha tocado la página
    get activo() { return activo; },
    telarana(lado, suave) { if (activo && ctx && ctx.state !== 'closed' && !document.hidden) telarana(ctx, lado, suave ? VOLUMEN.balanceo : VOLUMEN.telarana); },
    poner(si) { if (si !== activo) this.alternar(); else if (si) despierta(); },
    alternar() { activo = !activo; try { localStorage.setItem('sonido', activo ? 'si' : 'no'); } catch { /* no se recuerda */ } if (activo) despierta(); else { calla(); if (ctx) ctx.suspend().catch(() => {}); } return activo; },
    // para pruebas: dibuja el sonido en memoria sin reproducirlo
    async muestra(lado = 1) { const c = new OfflineAudioContext(2, 44100 * .6, 44100), s = salida, r = ruido, m = maestro; prepara(c, c.destination); telarana(c, lado, VOLUMEN.telarana); salida = s; ruido = r; maestro = m; return c.startRendering(); }
  };
}
