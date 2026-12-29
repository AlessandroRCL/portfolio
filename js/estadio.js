/* Estadio: tribunas pegadas a la cancha, fachada y túnel de Occidente, hinchada, telones,
   sombrillas, banderas, trapos, bengalas y humo. Lo llama escena.js.
   Orientación: 'arco' es Sur (donde se patea), 'derecha' es Occidente (por donde se entra),
   'izquierda' es Oriente y 'fondo' es Norte.
   Para cambiar lo que dicen los telones y trapos, edita TELONES y TRAPOS. */
const TELONES = [
  { texto: 'LA CALDERA', lado: 'arco', fondo: '#ffffff', tinta: '#0b1338' },
  { texto: 'PASIÓN PROGRAMADA', lado: 'derecha', fondo: '#0b1338', tinta: '#ffffff' },
  { texto: 'LA GRANDEZA', texto2: 'DE VN PVEBLO', lado: 'izquierda', fondo: '#ffffff', tinta: '#0b1338', franja: ['LA VICTORIA', 'CONO NORTE', 'CONO ESTE', 'CONO OESTE', 'CALLAO', 'CONO SUR'] }, // el telón gigante que recibe al entrar
  { texto: 'CÓDIGO Y TRIBUNA', lado: 'fondo', fondo: '#0b1338', tinta: '#ffffff' }
];
const TRAPOS = [
  { texto: 'MATUTE', fondo: '#0b1338', tinta: '#ffffff' },
  { texto: 'LA VICTORIA', fondo: '#ffffff', tinta: '#0b1338' },
  { texto: 'HINCHA Y DEV', fondo: '#1d3fbf', tinta: '#ffffff' },
  { texto: 'SIEMPRE ALENTANDO', fondo: '#ffffff', tinta: '#d3142c' }
];

function crearEstadio({ T, mat, instancias, plano, escena, azar, ARCO, movil, imagenTelon }) {
  const LARGO = 110, CZ = ARCO + LARGO / 2, HX = 44, HZ = 68, RC = 24;   // cancha y borde interior de la tribuna
  const FILAS = 13, FONDO = 2.05, ALTO = 1.5, BASE = 3;                  // graderío
  const a = HX - RC, b = HZ - RC, arco = Math.PI / 2 * RC, L = 4 * a + 4 * b + 4 * arco;
  const piezas = [], fino = [];

  /* Punto del borde a una distancia s (0 = detrás del arco, avanza hacia la derecha) y d hacia afuera */
  function borde(s, d) {
    s = ((s % L) + L) % L;
    const recta = (x, z, nx, nz) => [x + nx * d, CZ + z + nz * d];
    const curva = (cx, cz, ang) => [cx + Math.sin(ang) * (RC + d), CZ + cz - Math.cos(ang) * (RC + d)];
    if (s < a) return recta(s, -HZ, 0, -1); s -= a;
    if (s < arco) return curva(a, -b, s / RC); s -= arco;
    if (s < 2 * b) return recta(HX, -b + s, 1, 0); s -= 2 * b;
    if (s < arco) return curva(a, b, Math.PI / 2 + s / RC); s -= arco;
    if (s < 2 * a) return recta(a - s, HZ, 0, 1); s -= 2 * a;
    if (s < arco) return curva(-a, b, Math.PI + s / RC); s -= arco;
    if (s < 2 * b) return recta(-HX, b - s, -1, 0); s -= 2 * b;
    if (s < arco) return curva(-a, -b, Math.PI * 1.5 + s / RC); s -= arco;
    return recta(-a + s, -HZ, 0, -1);
  }
  const lugar = (s, f) => { const p = borde(s, 1 + f * FONDO); return [p[0], BASE + f * ALTO, p[1]]; };
  const suma = (m, lista) => { lista.push(m); return m; };
  const malla = (pos, material, attrs = {}) => {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
    for (const k in attrs) g.setAttribute(k, new T.BufferAttribute(new Float32Array(attrs[k]), k === 'uv' ? 2 : 1));
    g.computeVertexNormals(); const m = new T.Mesh(g, material); m.frustumCulled = false; escena.add(m); return m;
  };
  // tira que recorre el borde de s0 a s1; perfil(v) da [distancia, altura]
  function tira(s0, s1, nu, nv, perfil) {
    const pos = [], uv = [], P = (i, j) => { const [d, y] = perfil(j / nv), p = borde(s0 + (s1 - s0) * i / nu, d); return [p[0], y, p[1]]; };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++)
      for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { pos.push(...P(i + x, j + y)); uv.push((i + x) / nu, (j + y) / nv); }
    return { pos, uv };
  }

  /* ---------- Cancha ---------- */
  piezas.push(plano(HX * 2 + 2, HZ * 2 + 2, CZ, `
    float l(float d,float g){ return step(abs(d),g); }
    void main(){ vec2 p=vec2(vP.x,vP.z-(${ARCO.toFixed(1)})); float a=abs(p.x),y=min(p.y,${LARGO}.-p.y);
      vec3 c=mix(P(7),mix(P(7),P(5),.13),step(.5,fract(p.y/18.)));
      float m=l(y,.16)*step(a,38.); m+=l(a-38.,.16)*step(0.,y); m+=l(y-20.,.15)*step(a,25.); m+=l(a-25.,.15)*step(0.,y)*step(y,20.);
      m+=l(y-7.,.14)*step(a,14.); m+=l(a-14.,.14)*step(0.,y)*step(y,7.); m+=l(p.y-55.,.16)*step(a,38.); m+=l(length(p-vec2(0.,55.))-13.,.16);
      m+=step(length(vec2(p.x,y-13.)),.35);
      gl_FragColor=vec4(niebla(mix(c,P(5),min(1.,m)),vD),1.); }`));
  piezas[0].position.y = .06;

  /* ---------- Graderío ---------- */
  const techoD = 1 + FILAS * FONDO, techoY = BASE + FILAS * ALTO, perfil = [[-.6, 0], [-.6, 2.7], [.2, 2.7], [techoD, techoY], [techoD, techoY + 1.6], [techoD + 1.4, techoY + 1.6], [techoD + 1.4, 0]];
  // el graderío da toda la vuelta menos en el centro de Occidente, donde sale el túnel
  const OCC = a + arco + b, TUNEL = 5, TECHO = 6.2, DT = 1 + (TECHO + .5 - BASE) / ALTO * FONDO;
  const g0 = tira(OCC + TUNEL, OCC - TUNEL + L, 96, perfil.length - 1, v => perfil[Math.round(v * (perfil.length - 1))]);
  { const p2 = [[DT, TECHO], [DT, TECHO + .5], ...perfil.slice(3, -1), [techoD + 1.4, TECHO]], g1 = tira(OCC - TUNEL, OCC + TUNEL, 1, p2.length - 1, v => p2[Math.round(v * (p2.length - 1))]); g0.pos.push(...g1.pos); g0.uv.push(...g1.uv); }
  const VS = 'varying vec3 vN,vP; varying float vD; varying vec2 vU; void main(){ vU=uv; vP=position; vN=normal; vec4 v=viewMatrix*vec4(position,1.); vD=-v.z; gl_Position=projectionMatrix*v; }';
  malla(g0.pos, mat(VS, `varying vec3 vN,vP; varying float vD; varying vec2 vU; void main(){ vec3 c=mix(P(2),P(3),step(.4,abs(vN.x))); if(abs(vN.y)>.35) c=P(3); gl_FragColor=vec4(niebla(c,vD*.8),1.); }`, { side: T.DoubleSide }), { uv: g0.uv });

  /* ---------- Occidente: fachada, techo y túnel ---------- */
  const caja = new T.BoxGeometry(1, 1, 1), XI = HX - .6, XF = 98;
  const VI = 'varying vec3 vN,vP; varying float vD; void main(){ vec4 w=instanceMatrix*vec4(position,1.); vP=w.xyz; vN=normal; vec4 v=viewMatrix*w; vD=-v.z; gl_Position=projectionMatrix*v; }';
  const fachada = mat(VI, `varying vec3 vN,vP; varying float vD; float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
    void main(){ float z=vP.z-(${CZ.toFixed(1)}),y=vP.y,az=abs(z); vec3 b=mix(P(5),P(2),.1),c=b;
      if(vN.x>.5){ float vid=step(6.2,y)*step(y,11.)+step(13.,y)*step(y,18.2); vec2 q=vec2(z/3.4,(y-(y<12.?6.2:13.))/2.4); vec2 f=fract(q);
          if(vid>.5&&az>9.2){ c=step(.09,f.x)*step(.08,f.y)>.5?(h(floor(q)+floor(y/12.))<.3?mix(P(8),P(5),.35):mix(P(0),P(3),.25)):b; }
          if(y<5.4&&az>9.2) c=mix(b,P(3),step(.45,fract(z/2.1))*.85);
          if(az<9.2) c=(y>12.4&&y<20.)?mix(P(5),P(3),step(.5,fract(z/2.3+.25))):b; }
      else c=vN.y<-.5?mix(P(2),P(3),.55):mix(b,P(2),abs(vN.z)>.5?.5:.25);
      gl_FragColor=vec4(niebla(c,vD*.6),1.); }`);
  const cubo = (x0, x1, y0, y1, z0, z1) => [(x0 + x1) / 2, (y0 + y1) / 2, CZ + (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0];
  const fuera = 74.2;
  instancias(caja, fachada, [
    cubo(fuera, 88, 0, 20, TUNEL, 42), cubo(fuera, 88, 0, 20, -42, -TUNEL), cubo(fuera, 88, TECHO, 20, -TUNEL, TUNEL),
    cubo(88, XF, 0, 23, TUNEL, 9), cubo(88, XF, 0, 23, -9, -TUNEL), cubo(88, XF, TECHO, 23, -TUNEL, TUNEL),
    cubo(48, 93, 28, 29.4, -44, 44), ...[-40, -20, 20, 40].map(z => cubo(76, 77.4, 20, 28, z - .7, z + .7))]);
  // rampas a los lados del ingreso, como en la maqueta
  { const p = []; for (const l of [-1, 1]) { const A = [89, 6, l * 9], B = [96, 6, l * 9], C = [96, .1, l * 50], D = [89, .1, l * 50], E0 = [96, 0, l * 9]; for (const v of [A, B, C, A, C, D, B, E0, C]) p.push(v[0], v[1], CZ + v[2]); }
    malla(p, mat('varying vec3 vN; varying float vD; void main(){ vN=normal; vec4 v=viewMatrix*vec4(position,1.); vD=-v.z; gl_Position=projectionMatrix*v; }', 'varying vec3 vN; varying float vD; void main(){ gl_FragColor=vec4(niebla(abs(vN.y)>.5?mix(P(5),P(2),.3):mix(P(5),P(2),.1),vD*.6),1.); }', { side: T.DoubleSide })); }
  // interior del túnel: paredes a rayas y luces en el techo
  const dentro = mat(VI, `varying vec3 vN,vP; varying float vD; void main(){ float z=vP.z-(${CZ.toFixed(1)}),x=vP.x; vec3 c;
      if(vN.y<-.5) c=(abs(z)<.55&&fract(x/6.)<.62)?vec3(1.,.97,.88):mix(P(2),P(3),.5);
      else if(vN.y>.5) c=mix(P(2),P(5),.16+.12*step(.5,fract(x/4.))); else c=vP.y<1.?P(3):mix(mix(P(5),P(2),.25),mix(P(0),P(2),.6),mix(step(.5,fract(x/7.)),.5,smoothstep(26.,44.,vD)));
      gl_FragColor=vec4(niebla(c,vD*.4),1.); }`);
  const dsup = HX + DT;
  instancias(caja, dentro, [cubo(dsup, XF + .1, 0, TECHO, TUNEL - .12, TUNEL + .5), cubo(dsup, XF + .1, 0, TECHO, -TUNEL - .5, -TUNEL + .12), cubo(dsup, XF - .1, TECHO - .1, TECHO + .3, -TUNEL, TUNEL), cubo(XI, XF, 0, .12, -TUNEL, TUNEL)]);
  { const p = []; for (const l of [-1, 1]) { const z = CZ + l * TUNEL; for (const v of [[XI, 0], [dsup, 0], [dsup, TECHO + .5], [XI, 0], [dsup, TECHO + .5], [XI, 2.7]]) p.push(v[0], v[1], z); }
    malla(p, mat('varying float vD; varying vec3 vP; void main(){ vP=position; vec4 v=viewMatrix*vec4(position,1.); vD=-v.z; gl_Position=projectionMatrix*v; }', 'varying float vD; varying vec3 vP; void main(){ gl_FragColor=vec4(niebla(mix(P(5),P(3),step(.5,fract(vP.x/2.))),vD*.6),1.); }', { side: T.DoubleSide })); }

  /* ---------- Torres de luz en las cuatro esquinas ---------- */
  const VM = 'varying vec3 vN; varying vec2 vU; varying float vD; void main(){ vU=uv; vN=normal; vec4 v=modelViewMatrix*vec4(position,1.); vD=-v.z; gl_Position=projectionMatrix*v; }';
  const mTorre = mat(VM, 'varying vec3 vN; varying vec2 vU; varying float vD; void main(){ gl_FragColor=vec4(niebla(mix(mix(P(5),P(2),.18),P(2),step(.3,abs(vN.x))*.45),vD*.6),1.); }');
  const mFoco = mat(VM, 'varying vec3 vN; varying vec2 vU; varying float vD; void main(){ vec3 c=mix(P(3),P(2),.4); if(vN.z>.5){ vec2 f=fract(vU*vec2(7.,4.))-.5; float r=length(f*vec2(1.,.86)); c=r<.3?vec3(1.):(r<.42?mix(P(5),P(0),.45):P(3)); } gl_FragColor=vec4(niebla(c,vD*.35),1.); }');
  for (const l of [-1, 1]) for (const f of [-1, 1]) {
    const g = new T.Group(), poste = new T.Mesh(new T.CylinderGeometry(1.5, 3, 56, 4), mTorre), panel = new T.Mesh(caja, mFoco);
    poste.position.y = 28; panel.position.set(0, 60, 1.6); panel.scale.set(17, 11, 1.4); panel.rotation.x = .32; g.add(poste, panel); g.position.set(l * 82, 0, CZ + f * 92); g.rotation.y = Math.atan2(-l * 82, -f * 92); escena.add(g);
  }

  /* ---------- Telones ---------- */
  const centro = { arco: 0, derecha: a + arco + b, fondo: L / 2, izquierda: -(a + arco + b) };
  const medio = { arco: 23, derecha: 36, fondo: 17, izquierda: 46 }, F0 = 4.4, F1 = 11.8, bajo = t => t.franja ? 1.6 : F0; // desde qué fila empieza cada telón
  const cubierto = (s, f) => f < F1 + .6 && TELONES.some(t => { if (f <= bajo(t) - 1.2) return false; let d = Math.abs(s - centro[t.lado]) % L; d = Math.min(d, L - d); return d < medio[t.lado] + 1; });
  const matTela = tex => mat(`varying vec2 vU; varying float vD,vO; uniform float uT,uFiesta; void main(){ vU=uv; vec3 p=position; float f=uv.x*19.+uv.y*4.-uT*2.1; vO=cos(f);
      p.y+=sin(f)*(.38+uFiesta*.5)*smoothstep(0.,.12,uv.x)*smoothstep(1.,.88,uv.x); vec4 v=viewMatrix*vec4(p,1.); vD=-v.z; gl_Position=projectionMatrix*v; }`,
    `varying vec2 vU; varying float vD,vO; uniform sampler2D uTex; void main(){ vec3 c=texture2D(uTex,vU).rgb; c=mix(c,P(0),step(vO,-.45)*.2); gl_FragColor=vec4(niebla(c,vD*.6),1.); }`, { side: T.DoubleSide }, { uTex: { value: tex } });
  const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const tex = new T.CanvasTexture(c); tex.colorSpace = T.NoColorSpace; tex.anisotropy = 8; return { c, x: c.getContext('2d'), tex }; };
  // letra pintada a mano: se estira hasta llenar la tela
  const pinta = (x, s, cx, cy, w, h, f) => { x.save(); x.fillStyle = f; x.font = '900 200px Anybody, "Arial Black", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; const m = x.measureText(s), al = m.actualBoundingBoxAscent; x.translate(cx, cy + h / 2); x.scale(w / m.width, h / al); x.fillText(s, 0, 0); x.restore(); };
  let foto = null;
  const telones = TELONES.map(t => {
    const l = t.franja ? lienzo(2560, 620) : lienzo(1536, 640), m = malla([0, 0, 0, 0, 0, 0, 0, 0, 0], matTela(l.tex), { uv: [0, 0, 0, 0, 0, 0] }); fino.push(m);
    return { ...t, l, m, ancho: 0 };
  });
  // corazón azul al centro del telón gigante
  const corazon = (x, cx, cy, r, f) => { x.fillStyle = f; x.beginPath(); x.moveTo(cx, cy + r * .95); x.bezierCurveTo(cx - r * 1.5, cy - r * .1, cx - r * .85, cy - r * 1.15, cx, cy - r * .42); x.bezierCurveTo(cx + r * .85, cy - r * 1.15, cx + r * 1.5, cy - r * .1, cx, cy + r * .95); x.fill(); };
  function pintaGigante(t) {
    const { x, tex } = t.l, W = 2560, H = 620, A = 104, B = 74;
    x.fillStyle = t.tinta; x.fillRect(0, 0, W, H);
    const g = x.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#ffffff'); g.addColorStop(.5, '#cfdcf7'); g.addColorStop(1, '#ffffff'); x.fillStyle = g; x.fillRect(0, A, W, H - A - B);
    t.franja.forEach((s, i) => pinta(x, s, W * (i + .5) / t.franja.length, A / 2, s.length * 25, 42, '#ffffff'));
    for (let i = 0; i < 64; i++) { x.fillStyle = i % 2 ? '#1d3fbf' : '#ffffff'; x.fillRect(i * 40, H - B + 26, 40, 20); }
    const cy = A + (H - A - B) / 2; pinta(x, t.texto, W * .235, cy, W * .37, 212, t.tinta); pinta(x, t.texto2, W * .765, cy, W * .37, 212, t.tinta);
    corazon(x, W / 2, cy, 158, t.tinta); corazon(x, W / 2, cy, 132, '#1d3fbf'); corazon(x, W / 2 - 34, cy - 40, 30, '#8fa8ff');
    tex.needsUpdate = true;
  }
  function pintaTelon(t) {
    if (t.franja) return pintaGigante(t);
    const { x, tex } = t.l, W = 1536, H = 640;
    x.fillStyle = t.fondo; x.fillRect(0, 0, W, H); x.fillStyle = t.tinta; x.fillRect(0, 0, W, 46); x.fillRect(0, H - 46, W, 46);
    for (let i = 0; i < 4; i++) { x.fillRect(26 + i * 38, 46, 19, H - 92); x.fillRect(W - 45 - i * 38, 46, 19, H - 92); }
    if (t.lado === 'arco' && foto) { const k = Math.min((W - 420) / foto.width, (H - 130) / foto.height); x.drawImage(foto, W / 2 - foto.width * k / 2, H / 2 - foto.height * k / 2, foto.width * k, foto.height * k); }
    else pinta(x, t.texto, W / 2, H / 2, W - 440, H - 260, t.tinta);
    tex.needsUpdate = true;
  }
  if (imagenTelon) { const i = new Image(); i.onload = () => { foto = i; telones.forEach(pintaTelon); }; i.src = imagenTelon; }

  // letrero sobre la puerta
  const lt = lienzo(1024, 192), puerta = new T.Mesh(new T.PlaneGeometry(9.4, 1.76), mat(VM, 'varying vec3 vN; varying vec2 vU; varying float vD; uniform sampler2D uTex; void main(){ gl_FragColor=vec4(niebla(texture2D(uTex,vU).rgb,vD*.5),1.); }', {}, { uTex: { value: lt.tex } }));
  puerta.position.set(XF + .1, 8.6, CZ); puerta.rotation.y = Math.PI / 2; escena.add(puerta);
  const pintaPuerta = () => { lt.x.fillStyle = '#0b1338'; lt.x.fillRect(0, 0, 1024, 192); pinta(lt.x, 'OCCIDENTE', 512, 96, 880, 118, '#ffffff'); lt.tex.needsUpdate = true; };

  /* ---------- Trapos en la reja ---------- */
  const rj = lienzo(4096, 118), VUELTAS = 5;
  function pintaTrapos() {
    const w = 4096 / TRAPOS.length; rj.x.fillStyle = '#0b1338'; rj.x.fillRect(0, 0, 4096, 118);
    TRAPOS.forEach((t, i) => { rj.x.fillStyle = t.fondo; rj.x.fillRect(i * w + 12, 5, w - 24, 108); pinta(rj.x, t.texto, (i + .5) * w, 59, Math.min(w - 90, t.texto.length * 62), 62, t.tinta); });
    rj.tex.needsUpdate = true;
  }
  rj.tex.generateMipmaps = false; rj.tex.minFilter = T.LinearFilter;
  const gr = tira(0, L, 200, 1, v => [-.75, .25 + v * 2.35]);
  fino.push(malla(gr.pos, mat(VS, `varying vec3 vN,vP; varying float vD; varying vec2 vU; uniform sampler2D uTex; void main(){ vec3 c=texture2D(uTex,vec2(fract(vU.x*${VUELTAS}.+.375),vU.y)).rgb; float s=min(vU.x,1.-vU.x)*${L.toFixed(1)}; if(s<10.17) c=P(3); if(abs(vU.x*${L.toFixed(1)}-${OCC.toFixed(2)})<5.) discard; gl_FragColor=vec4(niebla(c,vD*.6),1.); }`, { side: T.DoubleSide }, { uTex: { value: rj.tex } }), { uv: gr.uv }));

  /* ---------- Tiras largas que bajan por la tribuna ---------- */
  const tp = [], tu = [], ts = [];
  for (const c of [-1, 1]) for (const base of [a + arco * .5, L / 2 - a - arco * .5]) for (let i = -3; i <= 3; i++) {
    const s = c * (base + i * 4.9), t = tira(s - .55, s + .55, 1, 16, v => [1 + v * (techoD - 1), BASE + 2.5 + v * (techoY - BASE)]); tp.push(...t.pos); tu.push(...t.uv); for (let k = 0; k < t.pos.length / 3; k++) ts.push(i & 1);
  }
  const libreTira = s => { for (const base of [a + arco * .5, L / 2 - a - arco * .5]) for (let i = -3; i <= 3; i++) if (Math.abs(Math.abs(s) - (base + i * 4.9)) < 1.1) return false; return true; };
  fino.push(malla(tp, mat(`attribute float az; varying float vA,vD,vO; uniform float uT; void main(){ vA=az; vec3 p=position; float f=uv.y*17.-uT*3.+p.x; vO=cos(f); p.y+=sin(f)*.35; vec4 v=viewMatrix*vec4(p,1.); vD=-v.z; gl_Position=projectionMatrix*v; }`,
    `varying float vA,vD,vO; void main(){ vec3 c=mix(P(5),P(0),vA); c=mix(c,P(3),step(vO,-.5)*.18); gl_FragColor=vec4(niebla(c,vD*.6),1.); }`, { side: T.DoubleSide }), { uv: tu, az: ts }));

  /* ---------- Bengalas: primero sus posiciones, porque iluminan a la gente ---------- */
  const cerca = [-51, -39, -29, 30, 41, 53, -46, 47], lejos = [92, 118, 150, 185, -54, -154, -166, -185];
  const bengalas = [...cerca.map((s, i) => [s, [5, 7, 3, 9, 4, 10, 8, 12][i]]), ...lejos.map((s, i) => [s, 2 + (i * 5) % 11])].map(([s, f]) => { const p = lugar(s, f); return [p[0], p[1] + 3.3, p[2]]; });
  const uBen = { value: bengalas.slice(0, 8).map(p => new T.Vector3(...p)) };

  /* ---------- Hinchada ---------- */
  const persona = (() => {
    const partes = [[new T.BoxGeometry(1.12, 1.3, .7), 0, .65, 0, 0], [new T.SphereGeometry(.38, 6, 5), 0, 1.68, 0, 1], [new T.BoxGeometry(.22, 1.1, .22), -.66, 1.6, 0, 2], [new T.BoxGeometry(.22, 1.1, .22), .66, 1.6, 0, 2]];
    const pos = [], nor = [], par = [];
    for (const [g, x, y, z, k] of partes) { const n = g.toNonIndexed(), p = n.attributes.position, q = n.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z); nor.push(q.getX(i), q.getY(i), q.getZ(i)); par.push(k); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('parte', new T.BufferAttribute(new Float32Array(par), 1)); return g;
  })();
  const SECT = 12, gente = Array.from({ length: SECT }, () => []), salto = movil ? 2.3 : 1.62;
  for (let f = 0; f < FILAS; f++) for (let s = -L / 2; s < L / 2; s += salto) {
    const q = s + (f % 2) * salto / 2 + (azar() - .5) * .35;
    if (cubierto(q, f) || !libreTira(q) || (Math.abs(q - OCC) < 5.8 && f < 3.4) || azar() < .05) continue;
    const p = lugar(q, f), k = (movil ? 1.4 : 1) * (.92 + azar() * .18); gente[Math.floor(((q / L + 2) % 1) * SECT)].push([p[0], p[1], p[2], k, k, k]);
  }
  const matGente = mat(`attribute float parte; varying vec3 vL,vN; varying float vD,vH,vG,vQ; uniform float uT,uFiesta; uniform vec3 uBen[8];
    float h1(float n){ return fract(sin(n*12.9898)*43758.5453); }
    void main(){ float i=float(gl_InstanceID); vH=h1(i); float h2=h1(i+7.3); vQ=parte; vL=position; vN=normal; vec3 q=position;
      if(parte>1.5){ float brazo=step(h2,.4+uFiesta); q.y=mix(.9,q.y+sin(uT*6.+i)*.12,brazo); q.x*=mix(.5,1.,brazo); }
      vec4 w=instanceMatrix*vec4(q,1.); float ang=atan(w.x,-(w.z-(${CZ.toFixed(1)})));
      w.y+=pow(max(0.,sin(ang*3.-uT*1.25)),9.)*1.3+abs(sin(uT*5.2+h2*6.28))*(.3+uFiesta*1.7);
      vG=0.; for(int k=0;k<8;k++){ vG=max(vG,1.-smoothstep(1.5,8.5,distance(w.xyz,uBen[k]))); }
      vec4 v=viewMatrix*w; vD=-v.z; gl_Position=projectionMatrix*v; }`,
    `varying vec3 vL,vN; varying float vD,vH,vG,vQ; void main(){ vec3 c;
      vec3 piel=vH<.33?vec3(.72,.47,.33):(vH<.7?vec3(.55,.34,.23):vec3(.36,.22,.16));
      if(vQ>.5) c=vL.y>1.82&&vQ<1.5?vec3(.07,.06,.1):piel;
      else if(vH<.62) c=mix(P(5),P(3),step(.5,fract(vL.x*2.7+.25))); else if(vH<.8) c=P(5); else if(vH<.92) c=P(3); else c=P(0);
      if(abs(vN.x)>.5) c*=.78; c=mix(c,P(3),.12); c=mix(c,vec3(.88,.09,.18),vG*.62); gl_FragColor=vec4(niebla(c,vD*.7),1.); }`, {}, { uBen });
  // la hinchada va por sectores: los que quedan fuera de cámara no se dibujan
  const publico = new T.Group(); escena.add(publico);
  for (const g of gente) { const m = instancias(persona, matGente, g); m.computeBoundingSphere(); m.boundingSphere.radius += 5; m.frustumCulled = true; publico.add(m); }

  /* ---------- Sombrillas ---------- */
  const puestos = (n, sep, fmin, fmax) => { const l = []; let k = 0; while (l.length < n && k++ < 4000) { const s = (l.length < n * .55 ? (azar() - .5) * 124 : (azar() - .5) * L), f = fmin + azar() * (fmax - fmin); if (cubierto(s, f) || !libreTira(s) || Math.abs(s - OCC) < 11) continue; const p = lugar(s, f); if (l.every(o => Math.hypot(o[0] - p[0], o[1] - p[1], o[2] - p[2]) > sep)) l.push(p); } return l; };
  const sombrillas = puestos(movil ? 50 : 84, 4.2, 0, 12).map(p => [p[0], p[1] + 3.5, p[2], 2.05, 1.05, 2.05]);
  suma(instancias(new T.CylinderGeometry(.02, 1, 1, 8, 1, true), mat(`varying vec3 vL; varying float vD; uniform float uT,uFiesta; void main(){ float i=float(gl_InstanceID); vL=position; vec3 q=position*vec3(2.05,1.05,2.05);
      float t=uT*(1.6+fract(i*.37))+i, g=uT*1.1+i, a=.42*sin(t); q=vec3(q.x*cos(g)-q.z*sin(g),q.y,q.x*sin(g)+q.z*cos(g)); q=vec3(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a),q.z); float b=.35+.12*sin(i); q=vec3(q.x,q.y*cos(b)-q.z*sin(b),q.y*sin(b)+q.z*cos(b));
      vec4 w=vec4(instanceMatrix[3].xyz+q,1.); w.y+=abs(sin(t*1.5))*(.55+uFiesta*1.6); vec4 v=viewMatrix*w; vD=-v.z; gl_Position=projectionMatrix*v; }`,
    `varying vec3 vL; varying float vD; void main(){ float s=floor(fract(atan(vL.z,vL.x)/6.28318+1.)*8.); vec3 c=mix(P(5),mix(P(3),P(0),.35),mod(s,2.)); if(!gl_FrontFacing) c=mix(c,P(3),.45); gl_FragColor=vec4(niebla(c,vD*.6),1.); }`, { side: T.DoubleSide }), sombrillas), fino);

  /* ---------- Banderas grandes ---------- */
  const banderas = [[27, 11], [-34, 3], [37, 8], [-55, 5], [57, 11], [-29, .5], [33, 1.5], [-44, 4], [49, 6], [-39, 0], ...Array.from({ length: movil ? 8 : 18 }, () => { const s = (70 + azar() * (L / 2 - 70)) * (azar() < .5 ? -1 : 1); return [Math.abs(s - OCC) < 10 ? s + 22 : s, Math.abs(s - centro.izquierda) < medio.izquierda + 6 ? 12.6 : 12 - azar() * 3]; })]
    .map(([s, f]) => { const p = lugar(s, f); return [p[0], p[1] + 1.4, p[2], 1, 1, 1]; });
  const tela = new T.PlaneGeometry(1, 1, 14, 8);
  suma(instancias(tela, mat(`varying vec2 vU; varying float vD,vI,vO; uniform float uT,uFiesta; void main(){ float i=float(gl_InstanceID); vU=uv; vI=mod(i,4.); vec2 q=uv*vec2(8.2,8.6);
      float f=uv.x*7.-uT*(5.+uFiesta*3.)+i; vO=cos(f); q.y+=sin(f)*.42*uv.x; float dir=mod(i,2.)<.5?1.:-1.; q.x*=dir; float a=sin(uT*(1.5+fract(i*.31))+i*1.9)*.5; q=vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a));
      vec4 w=vec4(instanceMatrix[3].xyz+vec3(q,sin(f)*.7*uv.x),1.); vec4 v=viewMatrix*w; vD=-v.z; gl_Position=projectionMatrix*v; }`,
    `varying vec2 vU; varying float vD,vI,vO; void main(){ vec3 c=P(5); float palo=step(vU.x,.022);
      if(palo<.5){ if(vU.y<.42) discard; float y=(vU.y-.42)/.58,x=vU.x; vec3 n=P(3);
        if(vI<.5) c=mix(P(5),n,step(.5,fract(x*3.5))); else if(vI<1.5) c=mix(n,P(5),step(.5,fract(y*2.5))); else if(vI<2.5) c=mix(P(0),P(5),step(x,y)); else c=mix(mix(P(5),P(0),step(.5,y)),n,step(abs(y-.5),.5-x*1.05));
        c=mix(c,P(0),step(vO,-.4)*.28); }
      gl_FragColor=vec4(niebla(c,vD*.6),1.); }`, { side: T.DoubleSide }), banderas), fino);

  /* ---------- Humo con trama de cómic ---------- */
  const humo = [], POR = movil ? 5 : 8;
  bengalas.forEach((p, i) => { for (let k = 0; k < POR; k++) humo.push([...p, k / POR + i * .13, 1, 1]); });
  [-60, -34, 35, 61, 110, -110, 170, -170].forEach((s, i) => { const p = borde(s, -1.5); for (let k = 0; k < POR; k++) humo.push([p[0], 1.5, p[1], k / POR + i * .21, 2, 1]); });
  suma(instancias(new T.PlaneGeometry(2, 2), mat(`varying vec2 vU; varying float vA,vR,vD; uniform float uT,uFiesta; void main(){ float i=float(gl_InstanceID); vU=position.xy; float se=instanceMatrix[0][0],ti=instanceMatrix[1][1]; float v=fract(se+uT*.085); vR=ti<1.5?1.-smoothstep(.0,.55,v):-1.;
      vec3 p=instanceMatrix[3].xyz+vec3(sin(i*2.4+uT*.25)*(1.+v*4.)+v*3.,v*(ti<1.5?13.:10.),cos(i*1.7)*(1.+v*2.)); float r=(1.1+v*4.6)*(1.+uFiesta*.35); vA=sin(3.14*min(1.,v*1.04))*(.5+uFiesta*.25);
      vec4 w=viewMatrix*vec4(p,1.); vD=-w.z; w.xy+=position.xy*r; gl_Position=projectionMatrix*w; }`,
    `varying vec2 vU; varying float vA,vR,vD; void main(){ float r=length(vU); float d=(1.-r*r)*vA; if(r>1.||puntos(gl_FragCoord.xy/uDpr,8.,d*.78)<.5) discard; vec3 c=vR<0.?vec3(.42,.5,.98):mix(vec3(.5,.62,1.),vec3(.88,.09,.18),vR); gl_FragColor=vec4(c,1.); }`), humo), fino);

  /* ---------- Bengalas y chispas ---------- */
  suma(instancias(new T.PlaneGeometry(2, 2), mat(`varying vec2 vU; varying float vI; uniform float uT,uFiesta; void main(){ float i=float(gl_InstanceID); vI=i; vU=position.xy; vec4 w=viewMatrix*instanceMatrix[3]; w.x+=sin(uT*1.3+i*2.)*.5; w.xy+=position.xy*(3.3+uFiesta*1.6+.18*sin(uT*5.+i*2.)); gl_Position=projectionMatrix*w; }`,
    `varying vec2 vU; varying float vI; void main(){ float r=length(vU),a=atan(vU.y,vU.x); float e=.2+.07*sin(a*7.+uT*2.+vI); vec3 c=vec3(1.); if(r>e){ if(r>e+.1&&puntos(gl_FragCoord.xy/uDpr,7.,(1.-r)*.95)<.5) discard; if(r>1.) discard; c=r<e+.1?vec3(1.,.72,.36):vec3(.88,.09,.18); } gl_FragColor=vec4(c,1.); }`), bengalas.map(p => [...p, 1, 1, 1])), fino);
  const chispas = []; bengalas.forEach(p => { for (let k = 0; k < 9; k++) chispas.push([...p, 1, 1, 1]); });
  suma(instancias(new T.PlaneGeometry(1, 1), mat(`varying float vK; uniform float uT; void main(){ float i=float(gl_InstanceID); vK=mod(i,2.); float v=fract(i*.618+uT*(.7+fract(i*.3)*.5)),a=i*2.4; vec3 p=instanceMatrix[3].xyz+vec3(cos(a)*v*2.8,v*2.2-v*v*5.5,sin(a)*v*1.6); vec4 w=viewMatrix*vec4(p,1.); w.xy+=position.xy*.3*(1.-v); gl_Position=projectionMatrix*w; }`,
    `varying float vK; void main(){ gl_FragColor=vec4(mix(vec3(1.,.82,.5),P(5),vK),1.); }`), chispas), fino);

  return {
    fino, publico,
    pintar() { telones.forEach(pintaTelon); pintaTrapos(); pintaPuerta(); },
    // en celular el telón de Sur se angosta para que se lea completo
    medir(visible) {
      for (const t of telones) {
        const w = t.lado === 'arco' ? Math.min(medio.arco, visible) : medio[t.lado]; if (Math.abs(w - t.ancho) < .5) continue; t.ancho = w;
        const c = centro[t.lado], g = tira(c - w, c + w, t.franja ? 64 : 44, 8, v => { const f = bajo(t) + (F1 - bajo(t)) * v; return [1 + f * FONDO, BASE + f * ALTO + 2.5]; });
        t.m.geometry.dispose(); const n = new T.BufferGeometry(); n.setAttribute('position', new T.BufferAttribute(new Float32Array(g.pos), 3)); n.setAttribute('uv', new T.BufferAttribute(new Float32Array(g.uv), 2)); t.m.geometry = n;
      }
    }
  };
}
