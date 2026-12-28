/* Mundo 3D: ciudad, telarañas, paneles y estadio.
   Expone crearEscena(canvas, secciones) y devuelve los controles que usa app.js. */
function crearEscena(canvas, secciones) {
  const T = THREE, V3 = T.Vector3;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = 'srgb-linear';
  const escena = new T.Scene();
  const cam = new T.PerspectiveCamera(55, 1, .1, 900);
  cam.rotation.order = 'YXZ';

  let semilla = 7;
  const azar = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; };
  const mezcla = (a, b, u) => a + (b - a) * u;
  const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const suave = x => { x = lim(x); return x * x * x * (x * (x * 6 - 15) + 10); };

  /* ---------- Paletas ----------
     cielo, puntos, cara clara, cara oscura, ventana, hilo, acento */
  const hex = l => l.map(h => new T.Color().setStyle(h, T.NoColorSpace));
  const PALETAS = {
    rojo: hex(['#d3142c', '#b30d22', '#16235f', '#0b1338', '#2b3d8f', '#ffffff', '#1d3fbf']),
    blanco: hex(['#eef1fa', '#d3dcf5', '#ced8f3', '#b4c2ea', '#dfe6f8', '#1d3fbf', '#d3142c']),
    caldera: hex(['#16339f', '#102679', '#132874', '#0b1338', '#1f3796', '#ffffff', '#e0162f']),
    azul: hex(['#1d3fbf', '#1836a8', '#132874', '#0b1338', '#1f3796', '#ffffff', '#d3142c'])
  };
  const U = {
    uA: { value: PALETAS.rojo }, uC: { value: PALETAS.rojo },
    uB: { value: -9999 }, uDpr: { value: 1 }, uT: { value: 0 },
    uRes: { value: new T.Vector2(1, 1) }, uHor: { value: 0 }, uFiesta: { value: 0 }, uVel: { value: 0 }
  };
  // Dos paletas a la vez: la de arriba y la de abajo del borde entre secciones,
  // unidas por una franja de puntos de cómic. Así el texto siempre cae en su color.
  const COMUN = `
    precision highp float;
    uniform vec3 uA[7]; uniform vec3 uC[7]; uniform float uB,uDpr,uT,uHor,uFiesta; uniform vec2 uRes;
    float puntos(vec2 f,float c,float r){ vec2 q=mat2(.7071,-.7071,.7071,.7071)*f/c; return step(length(fract(q)-.5),r); }
    float franja(){ float d=(uB-gl_FragCoord.y)/uDpr; return puntos(gl_FragCoord.xy/uDpr,22.,clamp(d/190.+.5,0.,1.)*.75); }
    vec3 P(int i){ return mix(uA[i],uC[i],franja()); }
    vec3 niebla(vec3 c,float d){ return mix(c,P(0),smoothstep(70.,430.,d)*.93); }
  `;
  const mat = (vertexShader, fragmentShader, extra = {}, uniforms = {}) =>
    new T.ShaderMaterial({ vertexShader, fragmentShader: COMUN + fragmentShader, uniforms: { ...U, ...uniforms }, ...extra });

  /* ---------- Cielo ---------- */
  const geoCielo = new T.BufferGeometry();
  geoCielo.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const cielo = new T.Mesh(geoCielo, mat(
    `void main(){ gl_Position=vec4(position.xy,.9999,1.); }`,
    `void main(){ float y=(gl_FragCoord.y/uRes.y-uHor)*1.5; vec2 f=gl_FragCoord.xy/uDpr;
      gl_FragColor=vec4(mix(P(0),P(1),puntos(f,16.,clamp(.62-y,0.,.75))),1.); }`, { depthWrite: false }));
  cielo.frustumCulled = false; cielo.renderOrder = -10; escena.add(cielo);

  // líneas de velocidad de cómic, solo durante el impulso
  const rafaga = new T.Mesh(geoCielo, mat(`void main(){ gl_Position=vec4(position.xy,0.,1.); }`,
    `uniform float uVel; void main(){ vec2 p=(gl_FragCoord.xy-uRes*.5)/uRes.y; float a=(atan(p.y,p.x)/6.2832+.5)*110.,i=floor(a);
      float h=fract(sin(i*91.7+floor(uT*16.)*13.1)*4375.5), r=length(p*vec2(uRes.y/uRes.x*1.5,1.));
      float ini=mix(.95,.3,uVel)+h*.34; if(h<.45||r<ini||abs(fract(a)-.5)>.34*clamp((r-ini)*2.5,0.,1.)) discard; gl_FragColor=vec4(P(5),1.); }`,
    { depthTest: false, depthWrite: false }));
  rafaga.frustumCulled = false; rafaga.renderOrder = 10; rafaga.visible = false; escena.add(rafaga);

  /* ---------- Material sólido de tres tonos ---------- */
  const VS_SOLIDO = `
    varying vec3 vN,vP; varying float vD;
    void main(){ mat4 m=modelMatrix;
      #ifdef USE_INSTANCING
        m=modelMatrix*instanceMatrix;
      #endif
      vec4 w=m*vec4(position,1.); vP=w.xyz; vN=normalize(mat3(m)*normal);
      vec4 v=viewMatrix*w; vD=-v.z; gl_Position=projectionMatrix*v; }`;
  const solido = (clara, oscura) => mat(VS_SOLIDO, `varying vec3 vN,vP; varying float vD;
    void main(){ vec3 c=mix(P(${clara}),P(${oscura}),step(.5,abs(vN.x))); if(vN.y>.5) c=mix(P(${clara}),P(4),.35); gl_FragColor=vec4(niebla(c,vD),1.); }`);
  const matEdificio = mat(VS_SOLIDO, `varying vec3 vN,vP; varying float vD;
    float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
    void main(){ float lado=step(.5,abs(vN.x)); vec3 c=mix(P(2),P(3),lado);
      if(vN.y>.5) c=mix(P(2),P(4),.5);
      else { vec2 q=vec2(lado>.5?vP.z:vP.x,vP.y)/vec2(3.4,4.2); vec2 f=fract(q),i=floor(q);
        float v=step(.24,f.x)*step(f.x,.76)*step(.25,f.y)*step(f.y,.8)*step(h(i+floor(vP.z/40.)),.42);
        c=mix(c,P(4),v*(1.-smoothstep(60.,260.,vD))); }
      gl_FragColor=vec4(niebla(c,vD),1.); }`);

  /* ---------- Recorrido ---------- */
  const PASO = 95;
  const paradas = secciones.map((s, i) => ({
    tipo: s.escena, lado: i % 2 ? 1 : -1, pos: new V3(0, 38 + (i % 3) * 7, -i * PASO), yaw: 0, pitch: -.03
  }));
  const iHab = paradas.findIndex(p => p.tipo === 'habilidades'), iCan = paradas.findIndex(p => p.tipo === 'cancha'), iCon = paradas.findIndex(p => p.tipo === 'contacto');
  paradas[0].pos.y = 50; paradas[0].pitch = -.1; paradas[0].yaw = .2;
  paradas[1].yaw = -.3; // la avenida queda detrás del retrato, no del texto
  paradas[iHab].pos.y = 128; paradas[iHab].pitch = .1;
  const FIN = paradas[iHab].pos.z - 60;          // aquí termina la avenida
  const ARCO = FIN - 190;                        // línea de gol
  paradas[iCan].pos.set(0, 4.6, ARCO + 25); paradas[iCan].pitch = .13;
  paradas[iCon].pos.set(0, 92, ARCO + 70); paradas[iCon].yaw = Math.PI; paradas[iCon].pitch = -.04;

  /* ---------- Ciudad ---------- */
  const obj = new T.Object3D();
  const instancias = (geo, material, lista) => {
    const m = new T.InstancedMesh(geo, material, lista.length);
    lista.forEach((l, i) => { obj.position.set(l[0], l[1], l[2]); obj.scale.set(l[3], l[4], l[5]); obj.rotation.set(0, 0, 0); obj.updateMatrix(); m.setMatrixAt(i, obj.matrix); });
    m.frustumCulled = false; escena.add(m); return m;
  };
  const edif = [], tanques = [], fierros = [];
  const CALLE = 31;
  for (const lado of [-1, 1]) for (let fila = 0; fila < 4; fila++) {
    let z = 90;
    while (z > FIN) {
      const largo = 16 + azar() * 18, ancho = 20 + azar() * 8;
      const alto = (fila ? 26 : 20) + Math.pow(azar(), 1.7) * (fila ? 82 : 66);
      const x = lado * (CALLE + fila * 34 + ancho / 2 + azar() * 3);
      edif.push([x, alto / 2, z - largo / 2, ancho, alto, largo]);
      // techos de Lima: tanques de agua y fierros esperando el siguiente piso
      if (azar() < .7) tanques.push([x + (azar() - .5) * ancho * .6, alto + 1.6, z - largo * (.2 + azar() * .6), 1.7, 3.2, 1.7]);
      if (azar() < .45) for (let k = 0; k < 4; k++) fierros.push([x + (k % 2 - .5) * ancho * .8, alto + 1.7, z - largo * (.15 + (k >> 1) * .7), .22, 3.4, .22]);
      z -= largo + 2 + azar() * 7;
    }
  }
  const ciudad = instancias(new T.BoxGeometry(1, 1, 1), matEdificio, edif);
  const matNormal = solido(2, 3);
  instancias(new T.CylinderGeometry(1, 1, 1, 14), matNormal, tanques);
  instancias(new T.BoxGeometry(1, 1, 1), matNormal, fierros);

  const plano = (w, l, z, fs) => { const m = new T.Mesh(new T.PlaneGeometry(w, l).rotateX(-Math.PI / 2), mat(VS_SOLIDO, 'varying vec3 vN,vP; varying float vD;' + fs)); m.position.set(0, 0, z); escena.add(m); return m; };
  plano(700, 1900, -500, `void main(){ vec3 c=P(3); float a=abs(vP.x);
    if(a<30.) c=mix(P(3),P(2),.45);
    if(a<.35&&fract(vP.z/9.)<.5) c=P(5);
    gl_FragColor=vec4(niebla(c,vD),1.); }`);

  // tráfico
  const carros = [];
  for (let i = 0; i < 46; i++) carros.push([(i % 2 ? 1 : -1) * (6 + (i % 3) * 7), 1.3, 0, 2.6, 2.6, 5.4 + (i % 4)]);
  const largoVia = 90 - FIN;
  const matCarro = mat(`varying vec3 vN,vP; varying float vD,vI;
    uniform float uT; void main(){ float i=float(gl_InstanceID); vec4 w=instanceMatrix*vec4(position,1.); float s=w.x>0.?1.:-1.;
      w.z+=90.-mod(i*137.3+s*uT*(13.+mod(i,5.)*3.),${largoVia.toFixed(1)}); vI=mod(i,3.); vP=w.xyz; vN=normal; vec4 v=viewMatrix*w; vD=-v.z; gl_Position=projectionMatrix*v; }`,
    `varying vec3 vN,vP; varying float vD,vI; void main(){ vec3 c=vI<.5?P(6):P(4); if(abs(vN.x)>.5) c*=.82; gl_FragColor=vec4(niebla(c,vD),1.); }`);
  instancias(new T.BoxGeometry(1, 1, 1), matCarro, carros);

  /* ---------- Hilos: segmentos con grosor en píxeles ---------- */
  class Hilos {
    constructor(max, grosor = 2, slot = 5, borde = false) {
      const g = new T.InstancedBufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      this.a = new Float32Array(max * 3); this.b = new Float32Array(max * 3); this.o = new Float32Array(max);
      this.ga = new T.InstancedBufferAttribute(this.a, 3).setUsage(T.DynamicDrawUsage);
      this.gb = new T.InstancedBufferAttribute(this.b, 3).setUsage(T.DynamicDrawUsage);
      this.go = new T.InstancedBufferAttribute(this.o, 1);
      g.setAttribute('a', this.ga); g.setAttribute('b', this.gb); g.setAttribute('o', this.go);
      g.instanceCount = max; this.g = g;
      this.crece = { value: 1 }; this.px = { value: grosor };
      this.malla = new T.Mesh(g, mat(`attribute vec3 a,b; attribute float o; uniform vec2 uRes; uniform float uDpr,uCrece,uPx; varying float vD,vY;
        void main(){ vec3 fin=mix(a,b,clamp((uCrece-o)/.06,0.,1.));
          mat4 M=projectionMatrix*modelViewMatrix; vec4 A=M*vec4(a,1.),B=M*vec4(fin,1.);
          if((A.w<.12&&B.w<.12)||uCrece<=o){ gl_Position=vec4(2.,2.,2.,1.); return; }
          if(A.w<.12) A=mix(A,B,(.12-A.w)/(B.w-A.w)); if(B.w<.12) B=mix(B,A,(.12-B.w)/(A.w-B.w));
          vec2 d=(B.xy/B.w-A.xy/A.w)*uRes; float l=length(d); d=l>.001?d/l:vec2(1.,0.);
          vec4 p=mix(A,B,position.x); vD=p.w; vY=position.y;
          float gr=uPx*uDpr*clamp(34./p.w,.45,2.2);
          p.xy+=vec2(-d.y,d.x)*position.y*gr/uRes*p.w; gl_Position=p; }`,
        `varying float vD,vY; void main(){ vec3 c=P(${slot}); ${borde ? 'if(abs(vY)>.56) c=P(3);' : ''} gl_FragColor=vec4(niebla(c,vD*.7),1.); }`,
        { side: T.DoubleSide }, { uCrece: this.crece, uPx: this.px }));
      this.malla.frustumCulled = false; escena.add(this.malla);
    }
    pon(i, ax, ay, az, bx, by, bz) { const a = this.a, b = this.b, k = i * 3; a[k] = ax; a[k + 1] = ay; a[k + 2] = az; b[k] = bx; b[k + 1] = by; b[k + 2] = bz; }
    listo() { this.ga.needsUpdate = this.gb.needsUpdate = true; }
  }

  /* ---------- Telaraña con física de resortes ----------
     borde(k) da el punto de anclaje de cada radio. La misma clase hace
     la telaraña del inicio, la de habilidades y la red del arco. */
  class Telarana {
    constructor(radios, anillos, borde, grosor = 2) {
      this.S = radios; this.R = anillos;
      const n = 1 + radios * anillos * 2; this.n = n;
      this.r = new Float32Array(n * 3); this.d = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.fijo = new Uint8Array(n);
      this.aristas = []; const orden = [];
      const id = (s, a) => 1 + (a * radios + ((s + radios) % radios)) * 2;
      for (let a = 0; a < anillos; a++) for (let s = 0; s < radios; s++) {
        const i = id(s, a);
        if (a === anillos - 1) this.fijo[i] = 1;
        this.aristas.push([a ? id(s, a - 1) : 0, i]); orden.push(a / anillos * .4);
        this.aristas.push([i, i + 1], [i + 1, id(s + 1, a)]);
        const o = .42 + (a * radios + s) / (anillos * radios) * .5; orden.push(o, o + .01);
      }
      this.id = id;
      this.vec = Array.from({ length: n }, () => []);
      for (const [a, b] of this.aristas) { this.vec[a].push(b); this.vec[b].push(a); }
      this.h = new Hilos(this.aristas.length, grosor); orden.forEach((o, i) => this.h.o[i] = o);
      this.grupo = this.h.malla; this.forma(borde);
    }
    forma(borde, comba = .86) {
      const { S, R, r, id } = this;
      for (let s = 0; s < S; s++) {
        const p = borde(s);
        for (let a = 0; a < R; a++) { const f = Math.pow((a + 1) / R, 1.12), i = id(s, a) * 3; r[i] = p[0] * f; r[i + 1] = p[1] * f; r[i + 2] = 0; }
      }
      for (let s = 0; s < S; s++) for (let a = 0; a < R; a++) {
        const i = id(s, a) * 3, j = id(s + 1, a) * 3, m = i + 3, q = a === R - 1 ? .93 : comba;
        r[m] = (r[i] + r[j]) / 2 * q; r[m + 1] = (r[i + 1] + r[j + 1]) / 2 * q;
      }
      this.dibuja();
    }
    empuja(x, y, radio, fx, fy, fz) {
      const { r, d, v } = this, q = radio * radio;
      for (let i = 0; i < this.n; i++) { if (this.fijo[i]) continue; const k = i * 3, dx = r[k] + d[k] - x, dy = r[k + 1] + d[k + 1] - y, g = Math.exp(-(dx * dx + dy * dy) / q); if (g > .02) { v[k] += fx * g; v[k + 1] += fy * g; v[k + 2] += fz * g; } }
    }
    paso(dt, k = 46, c = 2.6, acople = 420) {
      const { d, v, vec, fijo } = this, h = Math.min(dt, .033) / 3;
      for (let s = 0; s < 3; s++) {
        for (let i = 0; i < this.n; i++) {
          if (fijo[i]) continue; const e = vec[i], j = i * 3;
          for (let x = 0; x < 3; x++) { let m = 0; for (const o of e) m += d[o * 3 + x]; m /= e.length; v[j + x] += ((m - d[j + x]) * acople - d[j + x] * k - v[j + x] * c) * h; }
        }
        for (let j = 0; j < d.length; j++) d[j] = lim(d[j] + v[j] * h, -9, 9);
      }
      this.dibuja();
    }
    dibuja() {
      const { r, d, h } = this;
      this.aristas.forEach(([a, b], i) => { a *= 3; b *= 3; h.pon(i, r[a] + d[a], r[a + 1] + d[a + 1], r[a + 2] + d[a + 2], r[b] + d[b], r[b + 1] + d[b + 1], r[b + 2] + d[b + 2]); });
      h.listo();
    }
    punto(i, out) { i *= 3; return out.set(this.r[i] + this.d[i], this.r[i + 1] + this.d[i + 1], this.r[i + 2] + this.d[i + 2]).applyMatrix4(this.grupo.matrixWorld); }
  }

  const telaInicio = new Telarana(15, 11, k => [Math.cos(k / 15 * 6.283), Math.sin(k / 15 * 6.283)], 1.9);
  const telaHab = new Telarana(12, 7, k => [Math.cos(k / 12 * 6.283), Math.sin(k / 12 * 6.283)], 2);
  const AW = 9, AH = 5.6; // medio ancho y alto del arco
  const telaArco = new Telarana(20, 9, k => { const a = k / 20 * 6.283, c = Math.cos(a), s = Math.sin(a), m = Math.min(AW / Math.max(.001, Math.abs(c)), AH / 2 / Math.max(.001, Math.abs(s))); return [c * m, s * m]; }, 1.9);
  telaArco.grupo.position.set(0, AH / 2, ARCO - 5);

  /* ---------- Paneles ---------- */
  const geoPanel = new T.PlaneGeometry(1, 1), geoCaja = new T.BoxGeometry(1, 1, 1);
  const paneles = [];
  secciones.forEach((s, i) => {
    if (s.escena !== 'panel') return;
    const c = document.createElement('canvas'); c.width = 1024; c.height = 640;
    let tex = new T.CanvasTexture(c); tex.colorSpace = T.NoColorSpace; tex.anisotropy = 8;
    const p = { i, ctx: c.getContext('2d'), tex, dibujo: PANELES[s.panel] };
    const material = mat('varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      'varying vec2 vU; uniform sampler2D uTex; void main(){ gl_FragColor=vec4(texture2D(uTex,vU).rgb,1.); }', {}, { uTex: { value: tex } });
    if (s.imagen) new T.TextureLoader().load(s.imagen, t => { t.colorSpace = T.NoColorSpace; material.uniforms.uTex.value = t; p.dibujo = null; });
    const g = new T.Group(), cara = new T.Mesh(geoPanel, material), marco = new T.Mesh(geoCaja, solido(5, 6)), poste = new T.Mesh(geoCaja, matNormal);
    g.add(cara, marco, poste); escena.add(g); Object.assign(p, { g, cara, marco, poste }); paneles.push(p);
    if (p.dibujo) p.dibujo(p.ctx, 3);
  });

  /* ---------- Estadio (js/estadio.js) ---------- */
  const movil = matchMedia('(max-width:760px)').matches;
  const estadio = crearEstadio({ T, mat, instancias, plano, escena, azar, ARCO, movil, imagenTelon: secciones[iCan].telon });
  estadio.pintar();
  instancias(new T.BoxGeometry(1, 1, 1), matNormal, [-1, 1].flatMap(l => [[l * 74, 30, ARCO - 34, 1.6, 60, 1.6], [l * 74, 60, ARCO - 34, 15, 9, 1.4]]));
  instancias(new T.SphereGeometry(1, 10, 8), solido(5, 5), [-1, 1].flatMap(l => Array.from({ length: 10 }, (_, i) => [l * 74 - 5.6 + (i % 5) * 2.8, 58.2 + (i > 4 ? 3.6 : 0), ARCO - 33, 1, 1, .6])));
  // arco
  instancias(new T.BoxGeometry(1, 1, 1), solido(5, 5), [ARCO, ARCO + 110].flatMap(z => [[-AW, AH / 2, z, .36, AH, .36], [AW, AH / 2, z, .36, AH, .36], [0, AH, z, AW * 2 + .36, .36, .36]]));
  const lados = new Hilos(60, 1.3); { let i = 0;
    for (let k = 0; k <= 9; k++) for (const l of [-1, 1]) { const y = AH * k / 9; lados.pon(i++, l * AW, y, ARCO, l * AW, y, ARCO - 5); }
    for (let k = 1; k < 20; k++) { const x = -AW + AW * 2 * k / 20; lados.pon(i++, x, AH, ARCO, x, AH, ARCO - 5); }
    for (let k = 1; k < 5; k++) { const z = ARCO - k; for (const l of [-1, 1]) lados.pon(i++, l * AW, 0, z, l * AW, AH, z); lados.pon(i++, -AW, AH, z, AW, AH, z); }
    while (i < 60) lados.pon(i++, 0, -9, ARCO, 0, -9, ARCO); lados.listo(); }
  // arquero de entrenamiento
  const arquero = new T.Group(), matArq = solido(6, 6); {
    const pza = (g, x, y, sx, sy, sz, rz = 0) => { const m = new T.Mesh(g, matArq); m.position.set(x, y, 0); m.scale.set(sx, sy, sz); m.rotation.z = rz; arquero.add(m); };
    pza(geoCaja, 0, 1.75, 1.15, 1.5, .4); pza(new T.SphereGeometry(1, 20, 14), 0, 3, .46, .46, .3);
    pza(geoCaja, -.98, 2.45, 1.3, .34, .34, -.5); pza(geoCaja, .98, 2.45, 1.3, .34, .34, .5); pza(geoCaja, -.32, .5, .38, 1, .36); pza(geoCaja, .32, .5, .38, 1, .36);
  }
  arquero.position.z = ARCO + .8; escena.add(arquero);
  // pelota
  const ico = []; { const g = (1 + Math.sqrt(5)) / 2; for (const a of [-1, 1]) for (const b of [-g, g]) ico.push([0, a, b], [a, b, 0], [b, 0, a]); }
  const RP = .62;
  const pelota = new T.Mesh(new T.SphereGeometry(RP, 36, 24), mat(
    'varying vec3 vO,vN; varying float vD; void main(){ vO=normalize(position); vN=normalize(mat3(modelMatrix)*normal); vec4 v=modelViewMatrix*vec4(position,1.); vD=-v.z; gl_Position=projectionMatrix*v; }',
    `varying vec3 vO,vN; varying float vD; void main(){ float m=0.; vec3 n=normalize(vO); ${ico.map(p => `m=max(m,dot(n,normalize(vec3(${p.map(x => x.toFixed(4)).join(',')}))));`).join('')}
      vec3 c=m>.925?P(3):P(5); c=mix(c,P(0),step(.25,-vN.y)*.35); gl_FragColor=vec4(c,1.); }`));
  escena.add(pelota);
  const sombra = new T.Mesh(new T.CylinderGeometry(1, 1, .01, 24), solido(3, 3)); escena.add(sombra);
  const PUNTO = new V3(0, RP, ARCO + 13);
  // papelitos
  const papel = instancias(new T.BoxGeometry(1, 1, 1), mat(`varying float vK,vD; uniform float uT,uFiesta;
    void main(){ float i=float(gl_InstanceID); vec4 o=instanceMatrix*vec4(0.,0.,0.,1.); float s=fract(i*.618)*2.+2.;
      vec3 p=o.xyz; p.y=mod(p.y-uT*s,46.); p.x+=sin(uT*.9+i)*1.6; float a=uT*(1.+fract(i*.37)*3.)+i; float k=step(fract(i*.7548),.3+uFiesta);
      vec3 q=position*vec3(.42,.3,.02)*k; q=vec3(q.x,q.y*cos(a),q.y*sin(a)); q=vec3(q.x*cos(a*.7)-q.z*sin(a*.7),q.y,q.x*sin(a*.7)+q.z*cos(a*.7));
      vK=mod(i,3.); vec4 v=viewMatrix*vec4(p+q,1.); vD=-v.z; gl_Position=projectionMatrix*v; }`,
    `varying float vK,vD; void main(){ gl_FragColor=vec4(vK<1.5?P(5):P(6),1.); }`),
    Array.from({ length: movil ? 260 : 520 }, () => [(azar() - .5) * 74, azar() * 46, ARCO + 14 - azar() * 46, 1, 1, 1]));

  /* ---------- Hilos lanzados ---------- */
  const N_HILO = 26, N_NUDO = 32;
  const nuevoTiro = () => ({ h: new Hilos(N_HILO + N_NUDO, 4.4, 5, true), t: 99, fin: new V3(), ini: new V3(), u: new V3(), w: new V3(), mano: 1, sag: .02, cae: -1 });
  const balanceo = nuevoTiro(), tiros = Array.from({ length: 6 }, nuevoTiro); let sig = 0;
  // manos: telarañas que siguen agarradas (máximo dos)
  let manos = [], paradaManos = 0;
  const vuelo = { activo: false, de: -1, lado: 1, mezcla: 0, tension: 0, meta: 0, tierra: 9, golpe: 0 };
  const soltar = t => { if (t.cae < 0) t.cae = 0; manos = manos.filter(m => m !== t); };
  const _a = new V3(), _b = new V3(), _p = new V3(), _q = new V3();
  // largo: 0 a 1 cuánto salió; onda: serpenteo; suelta: 0 a 1 cae
  function pintaHilo(t, largo, onda, suelta, nudo) {
    _a.copy(t.fin).sub(t.ini); const L = _a.length(); _b.set(-_a.z, 0, _a.x).normalize();
    for (let i = 0; i < N_HILO; i++) {
      const pt = (f, o) => { const g = f * largo, w = Math.sin(f * 22 + t.t * 30) * onda * Math.sin(f * 3.14); return o.copy(t.ini).addScaledVector(_a, mezcla(g, 1, suelta)).addScaledVector(_b, w).setY(mezcla(t.ini.y + _a.y * g, t.fin.y - (1 - f) * L * .7, suelta) - Math.sin(f * 3.14) * L * t.sag + w * .6); };
      pt(i / N_HILO, _p); pt((i + 1) / N_HILO, _q); t.h.pon(i, _p.x, _p.y, _p.z, _q.x, _q.y, _q.z);
    }
    for (let i = 0; i < N_NUDO; i++) {
      const s = i % 8, a = s / 8 * 6.283, b = (s + 1) / 8 * 6.283, an = i >> 3, r = nudo * (2.2 + (s % 3) * .7), r2 = nudo * (2.2 + ((s + 1) % 8 % 3) * .7), f = an ? an / 4 : 0;
      const en = (ang, rr, o) => o.copy(t.fin).addScaledVector(t.u, Math.cos(ang) * rr).addScaledVector(t.w, Math.sin(ang) * rr);
      if (!an) { en(a, 0, _p); en(a, r, _q); } else { en(a, r * f, _p); en(b, r2 * f, _q); }
      t.h.pon(N_HILO + i, _p.x, _p.y, _p.z, _q.x, _q.y, _q.z);
    }
    t.h.listo();
  }
  // ancla de cada balanceo: la fachada más cercana a mitad de camino
  const anclas = paradas.slice(0, -1).map((p, i) => {
    const q = paradas[i + 1], lado = i % 2 ? -1 : 1, z = mezcla(p.pos.z, q.pos.z, .72); let mejor = null, d = 1e9;
    for (let n = 0; n < edif.length; n++) { const e = edif[n]; if (Math.abs(e[0]) < CALLE + 18 && Math.sign(e[0]) === lado) { const k = Math.abs(e[2] - z); if (k < d) { d = k; mejor = n; } } }
    const e = edif[mejor], alto = Math.max(e[4], Math.min(p.pos.y, 60) + 34);
    e[4] = alto; obj.position.set(e[0], alto / 2, e[2]); obj.scale.set(e[3], alto, e[5]); obj.updateMatrix(); ciudad.setMatrixAt(mejor, obj.matrix);
    return { p: new V3(e[0] - lado * e[3] / 2, alto - 4, e[2]), lado, vale: i < iHab };
  });

  /* ---------- Encuadre según pantalla ---------- */
  let W = 1, H = 1, base = 55, vertical = false;
  const DIST = 27;
  function medir() {
    W = canvas.clientWidth; H = canvas.clientHeight; const dpr = Math.min(devicePixelRatio || 1, movil ? 1.6 : 1.75);
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); U.uDpr.value = dpr; U.uRes.value.set(W * dpr, H * dpr);
    vertical = W < 761 || W / H < 1; base = vertical ? 62 : 55; cam.aspect = W / H;
    const vh = 2 * DIST * Math.tan(base * Math.PI / 360), vw = vh * W / H;
    for (const p of paneles) {
      const s = paradas[p.i], lado = p.i % 2 ? 1 : -1; s.lado = lado;
      const w = vertical ? Math.min(vw * .88, vh * .62) : Math.min(vw * .41, vh * 1.05), h = w * .625;
      p.g.position.set(vertical ? 0 : lado * vw * .225, s.pos.y + (vertical ? vh * .2 : 0), s.pos.z - DIST); p.g.rotation.y = vertical ? 0 : -lado * .3;
      p.cara.scale.set(w, h, 1); p.cara.position.z = .52; p.marco.scale.set(w + .7, h + .7, 1);
      const suelo = p.g.position.y - h / 2; p.poste.scale.set(1.6, suelo, 1.6); p.poste.position.set(0, -h / 2 - suelo / 2, -.6);
    }
    // telaraña del inicio: anclada fuera de cuadro, lejos del nombre
    const s0 = paradas[0], r0 = vertical ? vw * .62 : vh * .56;
    s0.yaw = vertical ? .34 : .2;
    const tx = vertical ? vw * .2 : vw * .3, cy = Math.cos(s0.yaw), sy = Math.sin(s0.yaw);
    telaInicio.grupo.position.set(tx * cy - DIST * sy, s0.pos.y - 2.6 + (vertical ? vh * .25 : vh * .03), s0.pos.z - tx * sy - DIST * cy);
    telaInicio.grupo.rotation.set(-.12, s0.yaw - (vertical ? .2 : .42), .1);
    telaInicio.forma(k => { const a = k / 15 * 6.283, m = r0 * (.85 + ((k * 7) % 5) * .09); return [Math.cos(a) * m, Math.sin(a) * m]; });
    const s1 = paradas[iHab], r1 = vertical ? Math.min(vw * .46, vh * .29) : Math.min(vh * .42, vw * .25);
    telaHab.grupo.position.set(vertical ? 0 : vw * .22, s1.pos.y + Math.tan(s1.pitch) * DIST - (vertical ? vh * .19 : vh * .02), s1.pos.z - DIST);
    telaHab.forma(k => { const a = k / 12 * 6.283 + .26; return [Math.cos(a) * r1, Math.sin(a) * r1 * (vertical ? 1.05 : 1)]; });
    paradas[iCan].pos.z = ARCO + (vertical ? 38 : 25); paradas[iCan].pitch = vertical ? .075 : .1; paradas[iCan].pos.z += vertical ? 0 : 3;
    estadio.medir(vertical ? Math.tan(base * Math.PI / 360) * W / H * 66 * .93 : 99);
    escena.updateMatrixWorld(true);
  }

  /* ---------- Puntero ---------- */
  const raton = { x: 0, y: 0, sx: 0, sy: 0, vx: 0, vy: 0 }, rayo = new T.Raycaster(), ndc = new T.Vector2();
  const local = new V3(), inv = new T.Matrix4();
  function sobreTela(t) {
    inv.copy(t.grupo.matrixWorld).invert(); rayo.setFromCamera(ndc.set(raton.x, raton.y), cam);
    const o = _a.copy(rayo.ray.origin).applyMatrix4(inv), d = _b.copy(rayo.ray.direction).transformDirection(inv);
    if (Math.abs(d.z) < .01) return null; const k = -o.z / d.z; return k > 0 ? local.copy(o).addScaledVector(d, k) : null;
  }

  /* ---------- Puntería: a qué se pega la telaraña ---------- */
  const blanco = { p: new V3(), n: new V3() };
  function apunta(cx) {
    for (const [t, i] of [[telaInicio, 0], [telaHab, iHab]]) if (actual === i) {
      const l = sobreTela(t); if (!l) continue; t.empuja(l.x, l.y, 3, 0, 0, -45);
      if (i === iHab && Math.hypot(l.x, l.y) < Math.hypot(t.r[t.id(0, t.R - 1) * 3], t.r[t.id(0, t.R - 1) * 3 + 1])) { blanco.p.copy(l).applyMatrix4(t.grupo.matrixWorld); blanco.n.set(0, 0, 1); return true; }
    }
    if (actual === iHab) { blanco.p.set((cx > W / 2 ? 1 : -1) * 74, 57, ARCO - 32.9); blanco.n.set(0, 0, 1); return true; } // torres de luz
    const p = paneles.find(p => p.i === actual), g = p && rayo.intersectObject(p.cara)[0];
    if (g) { blanco.p.copy(g.point); blanco.n.set(0, 0, 1).applyQuaternion(p.g.quaternion); return true; }
    const e = rayo.intersectObject(ciudad)[0];
    if (e && e.distance < 420) { blanco.p.copy(e.point); blanco.n.copy(e.face.normal); return true; }
    // cielo o pista: busca la fachada más cómoda de ese lado
    const mira = Math.cos(cam.rotation.y) > 0 ? -1 : 1, lado = (cx > W / 2 ? 1 : -1) * -mira; let mejor = null, nota = 1e9;
    for (const b of edif) { if (Math.sign(b[0]) !== lado || Math.abs(b[0]) > CALLE + 18) continue; const d = (b[2] - cam.position.z) * mira; if (d < 35) continue; const k = Math.abs(d - 75) + Math.max(0, cam.position.y + 6 - b[4]) * 2; if (k < nota) { nota = k; mejor = b; } }
    if (!mejor) return false;
    blanco.p.set(mejor[0] - lado * mejor[3] / 2, mejor[4] - 4, mejor[2]); blanco.n.set(-lado, 0, 0); return true;
  }
  // la mano del lado del texto se corre al centro para no tapar la lectura
  const zonaMano = s => { const texto = vertical ? 0 : actual === 0 || actual === iCon || actual === iHab ? -1 : actual === 1 ? 1 : -paradas[actual].lado; return s === texto ? s * -.28 : s * .82; };

  /* ---------- Penales ---------- */
  const juego = { fase: 'listo', t: 0, meta: new V3(), v: new V3(), tiros: 0, goles: 0, aviso: null };
  function patear(x, y) {
    if (juego.fase !== 'listo') return false;
    juego.meta.set(x, Math.max(RP, y), ARCO + .8); juego.fase = 'vuelo'; juego.t = 0; juego.tiros++; return true;
  }
  function pasoPelota(dt, t, mueve) {
    const p = pelota.position; juego.t += dt;
    if (juego.fase !== 'red') arquero.position.x = mueve ? Math.sin(t * 1.55) * 4.6 : 0;
    if (juego.fase === 'listo') { p.copy(PUNTO); }
    else if (juego.fase === 'vuelo') {
      const u = Math.min(1, juego.t / .62); p.lerpVectors(PUNTO, juego.meta, u); p.y += Math.sin(u * 3.14) * 1.5; pelota.rotation.x -= dt * 16; pelota.rotation.z += dt * 5;
      if (u >= 1) {
        const m = juego.meta, dentro = Math.abs(m.x) < AW - .3 && m.y < AH - .3, tapa = Math.abs(m.x - arquero.position.x) < 1.75 && m.y < 3.7;
        juego.t = 0;
        if (dentro && tapa) { juego.fase = 'rebote'; juego.v.set((m.x - arquero.position.x) * 4, 6, 15); }
        else if (dentro) { juego.fase = 'red'; juego.v.set(m.x * .25, 0, -30); juego.goles++; U.uFiesta.value = 1; }
        else { juego.fase = 'fuera'; juego.v.set(m.x * .8, 2, -26); }
        if (juego.aviso) juego.aviso(juego.fase, juego.goles, juego.tiros);
      }
    } else {
      p.addScaledVector(juego.v, dt);
      if (juego.fase === 'red') {
        const fondo = ARCO - 5;
        if (p.z < fondo + RP && juego.v.z < 0) { // la red frena la pelota y se estira con ella
          telaArco.empuja(p.x, p.y - AH / 2, 2.1, 0, 0, juego.v.z * dt * 26); juego.v.multiplyScalar(Math.exp(-dt * 13)); if (juego.v.z > -2) juego.v.z = 5;
        }
        juego.v.y -= 16 * dt;
      } else juego.v.y -= 18 * dt;
      if (p.y < RP) { p.y = RP; juego.v.y *= -.5; juego.v.x *= .8; juego.v.z *= .8; }
      pelota.rotation.x += juego.v.z * dt; if (juego.t > 1.7) juego.fase = 'listo';
    }
    sombra.position.set(p.x, .1, p.z); const e = RP * lim(1 - p.y / 14, .3, 1); sombra.scale.set(e, 1, e);
  }

  // mira que sigue al cursor dentro del arco
  const mira = new Hilos(28, 2.6, 6); mira.malla.visible = false;
  function apuntar(si) {
    si = si && raton.mouse; let x = 0, y = 0;
    if (si) { rayo.setFromCamera(ndc.set(raton.x, raton.y), cam); const o = rayo.ray.origin, d = rayo.ray.direction, k = (ARCO + 1.6 - o.z) / d.z; x = o.x + d.x * k; y = o.y + d.y * k; si = k > 0 && Math.abs(x) < AW + .5 && y > 0 && y < AH + .5; }
    mira.malla.visible = si; if (!si) return; const z = ARCO + 1.6, r = .85;
    for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283, b = (i + 1) / 24 * 6.283; mira.pon(i, x + Math.cos(a) * r, y + Math.sin(a) * r, z, x + Math.cos(b) * r, y + Math.sin(b) * r, z); }
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([p, q], i) => mira.pon(24 + i, x + p * r * .55, y + q * r * .55, z, x + p * r * 1.45, y + q * r * 1.45, z)); mira.listo();
  }

  /* ---------- Cuadro ---------- */
  let tAnt = 0, reloj = 0, intro = 0, actual = 0, tPanel = 0;
  function cuadro(ms, { parada, u, hold, borde, palA, palB, mueve, tension = 0 }) {
    const dt = Math.min(.05, (ms - tAnt) / 1000 || .016); tAnt = ms; if (mueve) reloj += dt; U.uT.value = reloj;
    U.uA.value = PALETAS[palA]; U.uC.value = PALETAS[palB]; U.uB.value = borde == null ? -9999 : (H - borde) * U.uDpr.value;
    U.uFiesta.value *= Math.exp(-dt * .7);
    actual = parada; const A = paradas[parada], B = paradas[Math.min(parada + 1, paradas.length - 1)];
    const an = anclas[Math.min(parada, anclas.length - 1)];
    if (vuelo.activo && parada !== vuelo.de) { vuelo.activo = false; vuelo.tierra = 0; }
    if (!vuelo.activo && (parada !== vuelo.de || u === 0)) vuelo.de = -1;
    const propio = vuelo.de === parada, lado = propio ? vuelo.lado : an.lado;
    vuelo.mezcla = vuelo.activo ? 1 : propio ? vuelo.mezcla * Math.exp(-dt * 6) : 0;
    vuelo.tierra += dt; vuelo.golpe *= Math.exp(-dt * 7);
    vuelo.tension = tension > 0 ? tension : vuelo.tension * Math.exp(-dt * 12);
    // con impulso la cámara sale disparada; al bajar con scroll arranca suave
    const e = mueve ? mezcla(suave(u), 1 - Math.pow(1 - u, 1.7), vuelo.mezcla) : (u < .5 ? 0 : 1), arco = mueve ? Math.sin(Math.PI * e) : 0;
    const f = 1 - Math.exp(-dt * 5); raton.sx += (raton.x - raton.sx) * f; raton.sy += (raton.y - raton.sy) * f;

    // cámara: péndulo entre paradas
    cam.position.lerpVectors(A.pos, B.pos, e);
    const caida = an.vale ? Math.min(24, A.pos.y * .45) : 0;
    cam.position.y -= arco * caida; cam.position.x += lado * arco * (an.vale ? 9 : 0);
    if (mueve) { cam.position.z -= hold * 1.6; cam.position.y += Math.sin(reloj * .7) * .25; cam.position.x += raton.sx * .8; }
    cam.rotation.y = mezcla(A.yaw, B.yaw, e) - (mueve ? raton.sx * .035 : 0) + lado * arco * -.1;
    cam.rotation.x = mezcla(A.pitch, B.pitch, e) + (mueve ? raton.sy * .025 - Math.sin(Math.PI * 2 * e) * .24 * (an.vale ? 1 : .2) : 0);
    cam.rotation.z = mueve ? -lado * Math.sin(Math.PI * 2 * e) * .2 * (an.vale ? 1 : .3) + Math.sin(reloj * .5) * .006 : 0;
    if (mueve) {
      const T1 = vuelo.tension, b = vuelo.tierra;
      _a.set(0, -.25 * T1, T1 * 4.5 - vuelo.golpe * .7).applyEuler(cam.rotation); cam.position.add(_a);
      cam.rotation.x += T1 * .05 + vuelo.golpe * .008; cam.rotation.z += Math.sin(reloj * 46) * (T1 * .003 + vuelo.golpe * .006);
      if (b < 1.6) { cam.position.y -= Math.exp(-b * 3.6) * Math.sin(b * 8) * 2.2; cam.rotation.x -= Math.exp(-b * 4) * Math.sin(b * 8) * .03; }
    }
    U.uVel.value = arco * vuelo.mezcla; rafaga.visible = U.uVel.value > .12;
    cam.fov = base + arco * mezcla(15, 27, vuelo.mezcla) - vuelo.tension * 8; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    U.uHor.value = .5 - Math.tan(cam.rotation.x) / Math.tan(cam.fov * Math.PI / 360) / 2;

    // solo existe el panel de esta parada; el siguiente se despliega al llegar
    for (const p of paneles) {
      const k = p.i === parada ? 1 - suave((u - .55) / .3) : p.i === parada + 1 ? suave((u - .22) / .5) : 0;
      p.g.visible = k > .01; const s = mueve ? k : Math.round(k); p.g.scale.set(1, Math.max(.01, s), 1);
      p.g.rotation.z = mueve ? (1 - k) * .12 * (p.i % 2 ? -1 : 1) : 0;
    }

    // hilo del balanceo
    const hay = mueve && !propio && an.vale && e > .015 && e < .985; balanceo.h.malla.visible = hay;
    if (hay) {
      balanceo.t += dt; balanceo.fin.copy(an.p); balanceo.u.set(0, 0, 1); balanceo.w.set(0, 1, 0);
      balanceo.ini.set(an.lado * .75, -.95, -1.3).applyMatrix4(cam.matrixWorld);
      const sale = lim(u / .24), suelta = lim((u - .8) / .2); pintaHilo(balanceo, 1 - Math.pow(1 - sale, 3), (1 - sale) * 5, suelta * suelta, lim(sale * 5 - 4) * 1.2);
    }
    // si se va con scroll normal, las telarañas agarradas se sueltan
    if (manos.length && !vuelo.activo && (parada !== paradaManos || u > .06)) manos.slice().forEach(soltar);
    for (const t of tiros) {
      t.t += dt; const vivo = t.t < 90 && t.cae < 1.2; t.h.malla.visible = vivo; if (!vivo) continue;
      if (t.cae >= 0) t.cae += dt;
      else { // sigue en la mano: el origen acompaña a la cámara
        const alto = Math.tan(cam.fov * Math.PI / 360) * 1.4;
        t.ini.set(t.mano * alto * cam.aspect, -alto * 1.12, -1.4).applyMatrix4(cam.matrixWorld);
        t.sag = .02 * (1 - vuelo.tension);
        if (!t.pego && t.t > .24) { t.pego = true; vuelo.golpe = 1; }
        if (vuelo.activo && u > 0 && (u > .6 || _p.copy(t.fin).sub(cam.position).dot(_q.set(0, 0, -1).applyEuler(cam.rotation)) < 9)) soltar(t);
      }
      const s = mueve ? 1 - Math.pow(1 - lim(t.t / .28), 3) : 1, c = Math.max(0, t.cae);
      pintaHilo(t, s, mueve ? Math.exp(-t.t * 5) * 4 + vuelo.tension * .05 : 0, suave(c / 1.1), mueve ? suave((t.t - .24) / .22) : 1);
      t.h.px.value = 4.4 * lim((1.2 - c) / .5);
    }

    // telarañas
    const cerca = i => parada === i || parada + 1 === i;
    intro = mueve ? Math.min(1.1, intro + dt / 2) : 1.1; telaInicio.h.crece.value = intro;
    for (const [t, i] of [[telaInicio, 0], [telaHab, iHab]]) {
      t.grupo.visible = cerca(i); if (!t.grupo.visible || !mueve) continue;
      const fuerza = Math.hypot(raton.vx, raton.vy);
      if (fuerza > .0005) { const l = sobreTela(t); if (l) t.empuja(l.x, l.y, 3.2, raton.vx * 230, raton.vy * 150, -fuerza * 260); }
      if (Math.random() < dt * .8) t.empuja((Math.random() - .5) * 18, (Math.random() - .5) * 18, 5, 0, 0, (Math.random() - .5) * 9);
      t.paso(dt);
    }
    raton.vx *= .6; raton.vy *= .6;
    for (const m of estadio.fino) m.visible = parada >= iHab - 1;
    apuntar(parada === iCan && u < .08 && juego.fase === 'listo');
    const enCancha = cerca(iCan) || parada === iCon; papel.visible = enCancha && mueve;
    if (enCancha) { pasoPelota(dt, reloj, mueve); telaArco.paso(dt, 60, 4.5, 300); }

    // solo se redibuja el panel que está a la vista
    tPanel += dt; if (tPanel > .045 && mueve) { tPanel = 0; const n = u > .45 ? parada + 1 : parada; const p = paneles.find(p => p.i === n); if (p && p.dibujo) { p.dibujo(p.ctx, reloj); p.tex.needsUpdate = true; } }
    renderer.render(escena, cam);
  }

  const nudos = Array.from({ length: 12 }, (_, k) => telaHab.id(k, k % 2 ? (k === 1 || k === 7 ? 2 : 3) : 5));
  medir();
  return {
    medir, cuadro, paradas,
    redibujar() { estadio.pintar(); paneles.forEach(p => { if (p.dibujo) { p.dibujo(p.ctx, 3); p.tex.needsUpdate = true; } }); },
    mover(cx, cy, mouse) { raton.mouse = mouse; const x = cx / W * 2 - 1, y = 1 - cy / H * 2; raton.vx = lim(raton.vx + x - raton.x, -.2, .2); raton.vy = lim(raton.vy + y - raton.y, -.2, .2); raton.x = x; raton.y = y; },
    tocar(cx, cy) {
      rayo.setFromCamera(ndc.set(cx / W * 2 - 1, 1 - cy / H * 2), cam);
      if (actual === iCan) { const o = rayo.ray.origin, d = rayo.ray.direction, k = (ARCO + .8 - o.z) / d.z; if (k > 0) patear(o.x + d.x * k, o.y + d.y * k); return null; }
      if (vuelo.activo) return null;
      if (manos.length === 2) return 'impulso';
      if (!apunta(cx)) return null;
      const t = tiros[sig++ % tiros.length], libre = manos.length ? -manos[0].signo : cx > W / 2 ? 1 : -1;
      t.t = 0; t.cae = -1; t.pego = false; t.signo = libre; t.fin.copy(blanco.p).addScaledVector(blanco.n, .15);
      t.mano = zonaMano(libre);
      t.u.set(blanco.n.z || blanco.n.y, 0, -blanco.n.x).normalize(); t.w.crossVectors(blanco.n, t.u).normalize();
      manos.push(t); paradaManos = actual;
      return manos.length === 1 ? 'una' : 'dos';
    },
    despegar() {
      const x = manos.reduce((s, t) => s + t.fin.x, 0) / (manos.length || 1);
      vuelo.activo = true; vuelo.de = actual; vuelo.lado = Math.abs(x) > 4 ? Math.sign(x) : anclas[Math.min(actual, anclas.length - 1)].lado;
    },
    frenar() { vuelo.activo = false; manos.slice().forEach(soltar); },
    patear(l) { return patear(l * 6.6, 1.2 + Math.random() * 2.8); },
    alPatear(fn) { juego.aviso = fn; },
    pulsarNudo(k) { const i = nudos[k] * 3; telaHab.empuja(telaHab.r[i], telaHab.r[i + 1], 2.4, 0, 0, 60); },
    nudoEnPantalla(k) { telaHab.punto(nudos[k], _p).project(cam); return [(_p.x + 1) / 2 * W, (1 - _p.y) / 2 * H]; },
    iHab
  };
}
