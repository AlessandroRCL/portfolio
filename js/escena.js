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
     cielo, puntos, cara clara, cara oscura, ventana, hilo, acento, césped, luz cálida */
  const hex = l => l.map(h => new T.Color().setStyle(h, T.NoColorSpace));
  const PALETAS = {
    rojo: hex(['#d3142c', '#b30d22', '#16235f', '#0b1338', '#2b3d8f', '#ffffff', '#1d3fbf', '#1c2c70', '#2b3d8f']),
    blanco: hex(['#eef1fa', '#d3dcf5', '#ced8f3', '#b4c2ea', '#dfe6f8', '#1d3fbf', '#d3142c', '#c3cff0', '#eef2fd']),
    noche: hex(['#0f1a45', '#1b2c6c', '#24347c', '#0a1030', '#33469a', '#ffffff', '#e0162f', '#2a7a43', '#ffae3b']),
    azul: hex(['#1d3fbf', '#1836a8', '#132874', '#0b1338', '#1f3796', '#ffffff', '#d3142c', '#132874', '#2b4fd0'])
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
    uniform vec3 uA[9]; uniform vec3 uC[9]; uniform float uB,uDpr,uT,uHor,uFiesta; uniform vec2 uRes;
    float puntos(vec2 f,float c,float r){ vec2 q=mat2(.7071,-.7071,.7071,.7071)*f/c; return step(length(fract(q)-.5),r); }
    float franja(){ float d=(uB-gl_FragCoord.y)/uDpr; if(d<-96.) return 0.; if(d>96.) return 1.; return puntos(gl_FragCoord.xy/uDpr,22.,clamp(d/190.+.5,0.,1.)*.75); }
    float _f; // mezcla entre las dos paletas, calculada una vez por píxel
    vec3 P(int i){ return mix(uA[i],uC[i],_f); }
    vec3 niebla(vec3 c,float d){ return mix(c,P(0),smoothstep(70.,430.,d)*.93); }
  `;
  const mat = (vertexShader, fragmentShader, extra = {}, uniforms = {}) =>
    new T.ShaderMaterial({ vertexShader, fragmentShader: COMUN + fragmentShader.replace('void main(){', 'void main(){ _f=franja();'), uniforms: { ...U, ...uniforms }, ...extra });

  /* ---------- Cielo ---------- */
  const geoCielo = new T.BufferGeometry();
  geoCielo.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const cielo = new T.Mesh(geoCielo, mat(
    `void main(){ gl_Position=vec4(position.xy,.9999,1.); }`,
    `void main(){ float y=(gl_FragCoord.y/uRes.y-uHor)*1.5; vec2 f=gl_FragCoord.xy/uDpr;
      gl_FragColor=vec4(mix(P(0),P(1),puntos(f,16.,clamp(.62-y,0.,.75))),1.); }`, { depthWrite: false }));
  cielo.frustumCulled = false; cielo.renderOrder = 6; // al final: solo pinta lo que quedó libre
  escena.add(cielo);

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
        c=mix(c,h(i+7.)<.45?P(8):P(4),v*(1.-smoothstep(60.,260.,vD))); }
      gl_FragColor=vec4(niebla(c,vD),1.); }`);

  /* ---------- Recorrido ---------- */
  const PASO = 95, OX = 330; // OX: la avenida corre a un costado; el Caminito la une con el estadio, que está en x = 0
  const paradas = secciones.map((s, i) => ({
    tipo: s.escena, lado: i % 2 ? 1 : -1, pos: new V3(OX, 38 + (i % 3) * 7, -i * PASO), yaw: 0, pitch: -.03
  }));
  const indice = t => paradas.findIndex(p => p.tipo === t), iHab = indice('habilidades'), iCam = indice('caminito'), iCan = indice('cancha'), iCon = indice('contacto');
  paradas[0].pos.y = 50; paradas[0].pitch = -.1; paradas[0].yaw = .2;
  paradas[1].yaw = -.3; // la avenida queda detrás del retrato, no del texto
  paradas[iHab].pos.y = 128; paradas[iHab].pitch = .1;
  const FIN = paradas[iHab].pos.z - 60;          // aquí empieza el Caminito, a la izquierda
  const CZ = FIN - 45, ARCO = CZ - 55;           // centro de la cancha y línea de gol de Sur
  const OESTE = Math.PI / 2;                     // giro para mirar el estadio desde Occidente
  paradas[iCam].pos.set(246, 5.3, CZ); paradas[iCam].yaw = OESTE; paradas[iCam].pitch = .17;
  paradas[iCan].pos.set(0, 4.6, ARCO + 25); paradas[iCan].pitch = .13;
  paradas[iCon].pos.set(112, 80, CZ + 58); paradas[iCon].yaw = -2.35; paradas[iCon].pitch = -.02;
  // caminos con curva entre dos paradas: [avance, x, y, z, giro, inclinación]
  const RUTAS = {
    // de la telaraña baja por la avenida y dobla a la izquierda, hacia el Caminito
    [iHab]: [[.32, OX, 84, FIN + 30, 0, -.46], [.56, OX - 1, 42, CZ + 32, .28, -.44], [.76, OX - 10, 19, CZ + 9, 1.1, -.2], [.9, 284, 9, CZ + 1, 1.5, .04]],
    // avanza entre la gente, entra por el túnel de Occidente, sale a la cancha y gira a la derecha, hacia Sur
    [iCam]: [[.24, 178, 5.8, CZ, OESTE, .12], [.42, 126, 5.2, CZ, OESTE, .08], [.55, 97, 4.3, CZ, OESTE, .02], [.72, 50, 4.2, CZ, OESTE, .03], [.82, 27, 6.6, CZ - 2, 1.42, .07], [.915, 8, 7.6, CZ - 12, .7, .06]],
    // sube por encima de las torres antes de girar hacia la ciudad
    [iCan]: [[.36, 2, 50, ARCO + 44, -.35, -.16], [.68, 58, 84, CZ + 22, -1.5, -.12]]
  };
  function sigueRuta(i, t, o) {
    const A = paradas[i], B = paradas[i + 1], k = [[0, A.pos.x, A.pos.y, A.pos.z, A.yaw, A.pitch], ...RUTAS[i], [1, B.pos.x, B.pos.y, B.pos.z, B.yaw, B.pitch]];
    let n = 0; while (n < k.length - 2 && t > k[n + 1][0]) n++;
    const p = k[n], q = k[n + 1], h = q[0] - p[0], u = (t - p[0]) / h, u2 = u * u, u3 = u2 * u;
    const tan = (m, c) => m <= 0 || m >= k.length - 1 ? 0 : (k[m + 1][c] - k[m - 1][c]) / (k[m + 1][0] - k[m - 1][0]);
    for (let c = 1; c < 6; c++) o[c] = (2 * u3 - 3 * u2 + 1) * p[c] + (u3 - 2 * u2 + u) * h * tan(n, c) + (3 * u2 - 2 * u3) * q[c] + (u3 - u2) * h * tan(n + 1, c);
    return o;
  }

  /* ---------- Ciudad ---------- */
  // dos zonas: cada una se dibuja solo cuando la cámara puede verla
  const zonaCiudad = new T.Group(), zonaEstadio = new T.Group(); escena.add(zonaCiudad, zonaEstadio); let zona = zonaCiudad;
  const obj = new T.Object3D();
  const instancias = (geo, material, lista) => {
    const m = new T.InstancedMesh(geo, material, lista.length);
    lista.forEach((l, i) => { obj.position.set(l[0], l[1], l[2]); obj.scale.set(l[3], l[4], l[5]); obj.rotation.set(0, 0, 0); obj.updateMatrix(); m.setMatrixAt(i, obj.matrix); });
    m.frustumCulled = false; zona.add(m); return m;
  };
  const edif = [], tanques = [], fierros = [];
  const CALLE = 31;
  for (const lado of [-1, 1]) for (let fila = 0; fila < 4; fila++) {
    let z = 90;
    while (z > FIN - 280) {
      const largo = 16 + azar() * 18, ancho = 20 + azar() * 8;
      let alto = (fila ? 26 : 20) + Math.pow(azar(), 1.7) * (fila ? 82 : 66);
      const x = OX + lado * (CALLE + fila * 34 + ancho / 2 + azar() * 3), lejos = Math.abs(z - largo / 2 - CZ) - largo / 2;
      if (lado < 0 && lejos < 34) { z -= 8; continue; }              // boca del Caminito
      if (lado < 0 && lejos < 120) alto = Math.min(alto, 9 + azar() * 9); // el barrio es bajo
      edif.push([x, alto / 2, z - largo / 2, ancho, alto, largo]);
      // techos de Lima: tanques de agua y fierros esperando el siguiente piso
      if (azar() < .7) tanques.push([x + (azar() - .5) * ancho * .6, alto + 1.6, z - largo * (.2 + azar() * .6), 1.7, 3.2, 1.7]);
      if (azar() < .45) for (let k = 0; k < 4; k++) fierros.push([x + (k % 2 - .5) * ancho * .8, alto + 1.7, z - largo * (.15 + (k >> 1) * .7), .22, 3.4, .22]);
      z -= largo + 2 + azar() * 7;
    }
  }
  edif.sort((a, b) => b[2] - a[2]); // de cerca a lejos: lo tapado no se pinta
  const ciudad = instancias(new T.BoxGeometry(1, 1, 1), matEdificio, edif);
  const matNormal = solido(2, 3);
  instancias(new T.CylinderGeometry(1, 1, 1, 14), matNormal, tanques);
  instancias(new T.BoxGeometry(1, 1, 1), matNormal, fierros);

  const plano = (w, l, z, fs, uniforms = {}) => { const m = new T.Mesh(new T.PlaneGeometry(w, l).rotateX(-Math.PI / 2), mat(VS_SOLIDO, 'varying vec3 vN,vP; varying float vD;' + fs, {}, uniforms)); m.position.set(0, 0, z); (zona === zonaCiudad ? escena : zona).add(m); return m; };
  const suelo = plano(1800, 2300, -700, `void main(){ vec3 c=P(3); float a=abs(vP.x-${OX}.);
    if(a<30.) c=mix(P(3),P(2),.45);
    if(a<.35&&fract(vP.z/9.)<.5) c=P(5);
    gl_FragColor=vec4(niebla(c,vD),1.); }`);

  // tráfico: solo en la avenida, el Caminito es peatonal
  const carros = [];
  for (let i = 0; i < 46; i++) carros.push([OX + (i % 2 ? 1 : -1) * (6 + (i % 3) * 7), 1.3, 0, 2.6, 2.6, 5.4 + (i % 4)]);
  const largoVia = 90 - FIN + 270;
  const matCarro = mat(`varying vec3 vN,vP; varying float vD,vI;
    uniform float uT; void main(){ float i=float(gl_InstanceID); vec4 w=instanceMatrix*vec4(position,1.); float s=w.x>${OX}.?1.:-1.;
      w.z+=90.-mod(i*137.3+s*uT*(13.+mod(i,5.)*3.),${largoVia.toFixed(1)}); vI=mod(i,3.); vP=w.xyz; vN=normal; vec4 v=viewMatrix*w; vD=-v.z; gl_Position=projectionMatrix*v; }`,
    `varying vec3 vN,vP; varying float vD,vI; void main(){ vec3 c=vI<.5?P(6):P(4); if(abs(vN.x)>.5) c*=.82; gl_FragColor=vec4(niebla(c,vD),1.); }`);
  instancias(new T.BoxGeometry(1, 1, 1), matCarro, carros);

  suelo.renderOrder = 4;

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
      this.malla.frustumCulled = false; (zona === zonaCiudad ? escena : zona).add(this.malla);
    }
    pon(i, ax, ay, az, bx, by, bz) { const a = this.a, b = this.b, k = i * 3; a[k] = ax; a[k + 1] = ay; a[k + 2] = az; b[k] = bx; b[k + 1] = by; b[k + 2] = bz; }
    listo() { this.ga.needsUpdate = this.gb.needsUpdate = true; }
  }

  /* ---------- Telaraña con física de resortes ----------
     borde(k) da el punto de anclaje de cada radio. La misma clase hace
     la telaraña del inicio y la de habilidades.
     Cuando ya casi no se mueve se duerme y deja de gastar procesador. */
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
      this.grupo = this.h.malla; this.tope = 9; this.quieta = true; this.forma(borde);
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
      this.quieta = false;
      const { r, d, v } = this, q = radio * radio;
      for (let i = 0; i < this.n; i++) { if (this.fijo[i]) continue; const k = i * 3, dx = r[k] + d[k] - x, dy = r[k + 1] + d[k + 1] - y, g = Math.exp(-(dx * dx + dy * dy) / q); if (g > .02) { v[k] += fx * g; v[k + 1] += fy * g; v[k + 2] += fz * g; } }
    }
    paso(dt, k = 46, c = 2.6, acople = 420) {
      if (this.quieta) return; const tope = this.tope; let energia = 0;
      const { d, v, vec, fijo } = this, h = Math.min(dt, .033) / 3;
      for (let s = 0; s < 3; s++) {
        for (let i = 0; i < this.n; i++) {
          if (fijo[i]) continue; const e = vec[i], j = i * 3;
          for (let x = 0; x < 3; x++) { let m = 0; for (const o of e) m += d[o * 3 + x]; m /= e.length; v[j + x] += ((m - d[j + x]) * acople - d[j + x] * k - v[j + x] * c) * h; }
        }
        for (let j = 0; j < d.length; j++) d[j] = lim(d[j] + v[j] * h, -tope, tope);
      }
      for (let j = 0; j < d.length; j++) energia = Math.max(energia, Math.abs(d[j]), Math.abs(v[j]) * .12);
      if (energia < .012) { this.quieta = true; d.fill(0); v.fill(0); }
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
  telaInicio.tope = telaHab.tope = .8; // las grandes apenas ceden
  const AW = 9, AH = 5.6; // medio ancho y alto del arco
  // red del arco: malla cuadrada normal, sujeta por los bordes; usa los mismos resortes para inflarse con el gol
  const telaArco = (() => {
    const t = Object.create(Telarana.prototype), C = 24, F = 8, n = (C + 1) * (F + 1), id = (c, f) => f * (C + 1) + c;
    Object.assign(t, { n, r: new Float32Array(n * 3), d: new Float32Array(n * 3), v: new Float32Array(n * 3), fijo: new Uint8Array(n), aristas: [], tope: 9, quieta: true });
    for (let f = 0; f <= F; f++) for (let c = 0; c <= C; c++) {
      const k = id(c, f); t.r[k * 3] = -AW + AW * 2 * c / C; t.r[k * 3 + 1] = -AH / 2 + AH * f / F; if (!c || c === C || !f || f === F) t.fijo[k] = 1;
      if (c < C) t.aristas.push([k, id(c + 1, f)]); if (f < F) t.aristas.push([k, id(c, f + 1)]);
    }
    t.vec = Array.from({ length: n }, () => []); for (const [a, b] of t.aristas) { t.vec[a].push(b); t.vec[b].push(a); }
    t.h = new Hilos(t.aristas.length, 1.25); t.grupo = t.h.malla; t.dibuja(); return t;
  })();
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
  zona = zonaEstadio; zonaEstadio.add(telaArco.grupo);
  const movil = matchMedia('(max-width:760px)').matches;
  const estadio = crearEstadio({ T, mat, instancias, plano, escena: zonaEstadio, azar, ARCO, movil, imagenTelon: secciones[iCan].telon });
  const caminito = crearCaminito({ T, mat, instancias, plano, escena: zonaEstadio, azar, Hilos, OX, CALLE, CZ, movil });
  estadio.pintar(); caminito.pintar();
  // arco
  instancias(new T.BoxGeometry(1, 1, 1), solido(5, 5), [ARCO, ARCO + 110].flatMap(z => [[-AW, AH / 2, z, .36, AH, .36], [AW, AH / 2, z, .36, AH, .36], [0, AH, z, AW * 2 + .36, .36, .36]]));
  { const l = [], P = 5; // costados y techo de la red, con el mismo cuadro
    for (const x of [-AW, AW]) { for (let k = 0; k <= 8; k++) l.push([x, AH * k / 8, ARCO, x, AH * k / 8, ARCO - P]); for (let k = 1; k < 7; k++) l.push([x, 0, ARCO - P * k / 7, x, AH, ARCO - P * k / 7]); }
    for (let k = 1; k < 24; k++) l.push([-AW + AW * 2 * k / 24, AH, ARCO, -AW + AW * 2 * k / 24, AH, ARCO - P]);
    for (let k = 1; k < 7; k++) l.push([-AW, AH, ARCO - P * k / 7, AW, AH, ARCO - P * k / 7]);
    const lados = new Hilos(l.length, 1.1); l.forEach((q, i) => lados.pon(i, ...q)); lados.listo(); }
  // arquero de entrenamiento
  const arquero = new T.Group(), matArq = solido(6, 6); {
    const pza = (g, x, y, sx, sy, sz, rz = 0) => { const m = new T.Mesh(g, matArq); m.position.set(x, y, 0); m.scale.set(sx, sy, sz); m.rotation.z = rz; arquero.add(m); };
    pza(geoCaja, 0, 1.75, 1.15, 1.5, .4); pza(new T.SphereGeometry(1, 20, 14), 0, 3, .46, .46, .3);
    pza(geoCaja, -.98, 2.45, 1.3, .34, .34, -.5); pza(geoCaja, .98, 2.45, 1.3, .34, .34, .5); pza(geoCaja, -.32, .5, .38, 1, .36); pza(geoCaja, .32, .5, .38, 1, .36);
  }
  arquero.position.z = ARCO + .8; zona.add(arquero);
  // pelota
  const ico = []; { const g = (1 + Math.sqrt(5)) / 2; for (const a of [-1, 1]) for (const b of [-g, g]) ico.push([0, a, b], [a, b, 0], [b, 0, a]); }
  const RP = .62;
  const pelota = new T.Mesh(new T.SphereGeometry(RP, 36, 24), mat(
    'varying vec3 vO,vN; varying float vD; void main(){ vO=normalize(position); vN=normalize(mat3(modelMatrix)*normal); vec4 v=modelViewMatrix*vec4(position,1.); vD=-v.z; gl_Position=projectionMatrix*v; }',
    `varying vec3 vO,vN; varying float vD; void main(){ float m=0.; vec3 n=normalize(vO); ${ico.map(p => `m=max(m,dot(n,normalize(vec3(${p.map(x => x.toFixed(4)).join(',')}))));`).join('')}
      vec3 c=m>.925?P(3):P(5); c=mix(c,P(0),step(.25,-vN.y)*.35); gl_FragColor=vec4(c,1.); }`));
  zona.add(pelota);
  const sombra = new T.Mesh(new T.CylinderGeometry(1, 1, .01, 24), solido(3, 3)); zona.add(sombra);
  const PUNTO = new V3(0, RP, ARCO + 13);
  // papelitos
  const papel = instancias(new T.BoxGeometry(1, 1, 1), mat(`varying float vK,vD; uniform float uT,uFiesta;
    void main(){ float i=float(gl_InstanceID); vec4 o=instanceMatrix*vec4(0.,0.,0.,1.); float s=fract(i*.618)*2.+2.;
      vec3 p=o.xyz; p.y=mod(p.y-uT*s,46.); p.x+=sin(uT*.9+i)*1.6; float a=uT*(1.+fract(i*.37)*3.)+i; float k=step(fract(i*.7548),.3+uFiesta);
      vec3 q=position*vec3(.42,.3,.02)*k; q=vec3(q.x,q.y*cos(a),q.y*sin(a)); q=vec3(q.x*cos(a*.7)-q.z*sin(a*.7),q.y,q.x*sin(a*.7)+q.z*cos(a*.7));
      vK=mod(i,3.); vec4 v=viewMatrix*vec4(p+q,1.); vD=-v.z; gl_Position=projectionMatrix*v; }`,
    `varying float vK,vD; void main(){ gl_FragColor=vec4(vK<1.5?P(5):P(6),1.); }`),
    Array.from({ length: movil ? 260 : 520 }, () => [(azar() - .5) * 74, azar() * 46, ARCO + 14 - azar() * 46, 1, 1, 1]));

  zona = zonaCiudad;

  /* ---------- Hilos lanzados ---------- */
  const N_HILO = 26, N_NUDO = 32;
  const nuevoTiro = () => ({ h: new Hilos(N_HILO + N_NUDO, 4.4, 5, true), t: 99, fin: new V3(), ini: new V3(), u: new V3(), w: new V3(), mano: 1, sag: .02, cae: -1 });
  const balanceo = nuevoTiro(), tiros = Array.from({ length: 6 }, nuevoTiro); let sig = 0;
  // manos: telarañas que siguen agarradas (máximo dos)
  let manos = [], paradaManos = 0;
  const vuelo = { activo: false, de: -1, lado: 1, mezcla: 0, tension: 0, meta: 0, tierra: 9, golpe: 0 };
  const soltar = t => { if (t.cae < 0) t.cae = 0; manos = manos.filter(m => m !== t); };
  const _a = new V3(), _b = new V3(), _p = new V3(), _q = new V3(), _r = [0, 0, 0, 0, 0, 0];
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
    for (let n = 0; n < edif.length; n++) { const e = edif[n]; if (Math.abs(e[0] - OX) < CALLE + 18 && Math.sign(e[0] - OX) === lado) { const k = Math.abs(e[2] - z); if (k < d) { d = k; mejor = n; } } }
    const e = edif[mejor], alto = Math.max(e[4], Math.min(p.pos.y, 60) + 34);
    e[4] = alto; obj.position.set(e[0], alto / 2, e[2]); obj.scale.set(e[3], alto, e[5]); obj.updateMatrix(); ciudad.setMatrixAt(mejor, obj.matrix);
    return { p: new V3(e[0] - lado * e[3] / 2, alto - 4, e[2]), lado, vale: i < iHab };
  });

  /* ---------- Encuadre según pantalla ---------- */
  let W = 1, H = 1, base = 55, vertical = false;
  const DIST = 27;
  let calidad = 1, msAntes = 0, lentos = 0, cuenta = 0;
  const resolucion = () => { const dpr = Math.min(devicePixelRatio || 1, 1.5) * calidad; renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); U.uDpr.value = dpr; U.uRes.value.set(W * dpr, H * dpr); };
  function medir() {
    W = canvas.clientWidth; H = canvas.clientHeight; resolucion();
    vertical = W < 761 || W / H < 1; base = vertical ? 62 : 55; cam.aspect = W / H;
    const vh = 2 * DIST * Math.tan(base * Math.PI / 360), vw = vh * W / H;
    for (const p of paneles) {
      const s = paradas[p.i], lado = p.i % 2 ? 1 : -1; s.lado = lado;
      const w = vertical ? Math.min(vw * .88, vh * .62) : Math.min(vw * .41, vh * 1.05), h = w * .625;
      p.g.position.set(OX + (vertical ? 0 : lado * vw * .225), s.pos.y + (vertical ? vh * .2 : 0), s.pos.z - DIST); p.g.rotation.y = vertical ? 0 : -lado * .3;
      p.cara.scale.set(w, h, 1); p.cara.position.z = .52; p.marco.scale.set(w + .7, h + .7, 1);
      const suelo = p.g.position.y - h / 2; p.poste.scale.set(1.6, suelo, 1.6); p.poste.position.set(0, -h / 2 - suelo / 2, -.6);
    }
    // telaraña del inicio: anclada fuera de cuadro, lejos del nombre
    const s0 = paradas[0], r0 = vertical ? vw * .62 : vh * .56;
    s0.yaw = vertical ? .34 : .2;
    const tx = vertical ? vw * .2 : vw * .3, cy = Math.cos(s0.yaw), sy = Math.sin(s0.yaw);
    telaInicio.grupo.position.set(OX + tx * cy - DIST * sy, s0.pos.y - 2.6 + (vertical ? vh * .25 : vh * .03), s0.pos.z - tx * sy - DIST * cy);
    telaInicio.grupo.rotation.set(-.12, s0.yaw - (vertical ? .2 : .42), .1);
    telaInicio.forma(k => { const a = k / 15 * 6.283, m = r0 * (.85 + ((k * 7) % 5) * .09); return [Math.cos(a) * m, Math.sin(a) * m]; });
    const s1 = paradas[iHab], r1 = vertical ? Math.min(vw * .46, vh * .29) : Math.min(vh * .42, vw * .25);
    telaHab.grupo.position.set(OX + (vertical ? 0 : vw * .22), s1.pos.y + Math.tan(s1.pitch) * DIST - (vertical ? vh * .19 : vh * .02), s1.pos.z - DIST);
    telaHab.forma(k => { const a = k / 12 * 6.283 + .26; return [Math.cos(a) * r1, Math.sin(a) * r1 * (vertical ? 1.05 : 1)]; });
    paradas[iCan].pos.z = ARCO + (vertical ? 38 : 25); paradas[iCan].pitch = vertical ? .075 : .1; paradas[iCan].pos.z += vertical ? 0 : 3;
    paradas[iCam].pitch = vertical ? .12 : .17;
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
      const l = sobreTela(t); if (!l) continue; t.empuja(l.x, l.y, 4, 0, 0, -9);
      if (i === iHab && Math.hypot(l.x, l.y) < Math.hypot(t.r[t.id(0, t.R - 1) * 3], t.r[t.id(0, t.R - 1) * 3 + 1])) { blanco.p.copy(l).applyMatrix4(t.grupo.matrixWorld); blanco.n.set(0, 0, 1); return true; }
    }
    const p = paneles.find(p => p.i === actual), g = p && rayo.intersectObject(p.cara)[0];
    if (g) { blanco.p.copy(g.point); blanco.n.set(0, 0, 1).applyQuaternion(p.g.quaternion); return true; }
    const e = rayo.intersectObjects([ciudad, caminito.casas])[0];
    if (e && e.distance < 420) { blanco.p.copy(e.point); blanco.n.copy(e.face.normal); return true; }
    // cielo o pista: busca lo más cómodo de ese lado (un farol en el Caminito, una fachada en la avenida)
    const giro = cam.rotation.y, fx = -Math.sin(giro), fz = -Math.cos(giro), lado = cx > W / 2 ? 1 : -1; let mejor = null, nota = 1e9;
    const prueba = (x, y, z, ideal, dato) => { const dx = x - cam.position.x, dz = z - cam.position.z, frente = dx * fx + dz * fz, der = -dx * fz + dz * fx; if (Math.sign(der) !== lado || frente < ideal * .3) return; const k = Math.abs(frente - ideal) + Math.max(0, cam.position.y + 6 - y) * 2 + Math.abs(der) * .3; if (k < nota) { nota = k; mejor = dato; } };
    if (actual === iCam) { for (const f of caminito.faroles) prueba(...f, 45, f); if (!mejor) return false; blanco.p.set(...mejor); blanco.n.set(1, 0, 0); return true; }
    for (const b of edif) prueba(b[0], b[4], b[2], 75, b);
    if (!mejor) return false;
    const cara = Math.sign(OX - mejor[0]) || 1; blanco.p.set(mejor[0] + cara * mejor[3] / 2, mejor[4] - 4, mejor[2]); blanco.n.set(cara, 0, 0); return true;
  }
  // la mano del lado del texto se corre al centro para no tapar la lectura
  const zonaMano = s => { const texto = vertical ? 0 : actual === 0 || actual === iCon || actual === iHab || actual === iCam ? -1 : actual === 1 ? 1 : -paradas[actual].lado; return s === texto ? s * -.28 : s * .82; };

  /* ---------- Penales ---------- */
  const juego = { fase: 'listo', t: 0, meta: new V3(), v: new V3(), tiros: 0, goles: 0, aviso: null };
  function patear(x, y) {
    if (juego.fase !== 'listo' || juego.goles >= 3) return false;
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
  zona = zonaEstadio; const mira = new Hilos(28, 2.6, 6); zona = zonaCiudad; mira.malla.visible = false;
  function apuntar(si) {
    si = si && raton.mouse; let x = 0, y = 0;
    if (si) { rayo.setFromCamera(ndc.set(raton.x, raton.y), cam); const o = rayo.ray.origin, d = rayo.ray.direction, k = (ARCO + 1.6 - o.z) / d.z; x = o.x + d.x * k; y = o.y + d.y * k; si = k > 0 && Math.abs(x) < AW + .5 && y > 0 && y < AH + .5; }
    mira.malla.visible = si; if (!si) return; const z = ARCO + 1.6, r = .85;
    for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283, b = (i + 1) / 24 * 6.283; mira.pon(i, x + Math.cos(a) * r, y + Math.sin(a) * r, z, x + Math.cos(b) * r, y + Math.sin(b) * r, z); }
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([p, q], i) => mira.pon(24 + i, x + p * r * .55, y + q * r * .55, z, x + p * r * 1.45, y + q * r * 1.45, z)); mira.listo();
  }

  /* ---------- Cuadro ---------- */
  let enPuerta = false, tAnt = 0, reloj = 0, intro = 0, actual = 0, tPanel = 0;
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
    const ruta = mueve && RUTAS[parada] ? true : false;
    const e = mueve ? mezcla(ruta ? mezcla(u, suave(u), .55) : suave(u), ruta ? mezcla(u, suave(u), parada === iCan ? .8 : .3) : 1 - Math.pow(1 - u, 1.7), vuelo.mezcla) : (u < .5 ? 0 : 1), arco = mueve ? Math.sin(Math.PI * e) : 0;
    const f = 1 - Math.exp(-dt * 5); raton.sx += (raton.x - raton.sx) * f; raton.sy += (raton.y - raton.sy) * f;

    // cámara: péndulo entre paradas
    if (ruta) { sigueRuta(parada, e, _r); cam.position.set(_r[1], _r[2], _r[3]); cam.rotation.set(_r[5], _r[4], Math.sin(reloj * .5) * .006); }
    else {
      cam.position.lerpVectors(A.pos, B.pos, e);
      const caida = an.vale ? Math.min(24, A.pos.y * .45) : 0;
      cam.position.y -= arco * caida; cam.position.x += lado * arco * (an.vale ? 9 : 0);
      cam.rotation.y = mezcla(A.yaw, B.yaw, e) + lado * arco * -.1 * (an.vale ? 1 : 0);
      cam.rotation.x = mezcla(A.pitch, B.pitch, e) - (mueve ? Math.sin(Math.PI * 2 * e) * .24 * (an.vale ? 1 : .2) : 0);
      cam.rotation.z = mueve ? -lado * Math.sin(Math.PI * 2 * e) * .2 * (an.vale ? 1 : .3) + Math.sin(reloj * .5) * .006 : 0;
    }
    if (mueve) { // respiración y paralaje con el cursor
      const g = cam.rotation.y, libre = ruta ? 1 - arco * .8 : 1;
      cam.position.x += (-Math.sin(g) * hold * 1.6 * (1 - e)) + Math.cos(g) * raton.sx * .8 * libre; cam.position.z += -Math.cos(g) * hold * 1.6 * (1 - e) - Math.sin(g) * raton.sx * .8 * libre;
      cam.position.y += Math.sin(reloj * .7) * .25 * libre; cam.rotation.y -= raton.sx * .035; cam.rotation.x += raton.sy * .025;
    }
    if (mueve) {
      const T1 = vuelo.tension, b = vuelo.tierra;
      _a.set(0, -.25 * T1, T1 * 4.5 - vuelo.golpe * .7).applyEuler(cam.rotation); cam.position.add(_a);
      cam.rotation.x += T1 * .05 + vuelo.golpe * .008; cam.rotation.z += Math.sin(reloj * 46) * (T1 * .003 + vuelo.golpe * .006);
      if (b < 1.6) { cam.position.y -= Math.exp(-b * 3.6) * Math.sin(b * 8) * 2.2; cam.rotation.x -= Math.exp(-b * 4) * Math.sin(b * 8) * .03; }
    }
    U.uVel.value = arco * vuelo.mezcla * (ruta ? .55 : 1); rafaga.visible = U.uVel.value > .12;
    cam.fov = base + arco * mezcla(ruta ? 11 : 15, ruta ? 19 : 27, vuelo.mezcla) - vuelo.tension * 8; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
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
    if (!enPuerta) intro = mueve ? Math.min(1.1, intro + dt / 2) : 1.1; telaInicio.h.crece.value = intro;
    for (const [t, i] of [[telaInicio, 0], [telaHab, iHab]]) {
      t.grupo.visible = cerca(i); if (!t.grupo.visible || !mueve) continue;
      const fuerza = Math.hypot(raton.vx, raton.vy);
      if (fuerza > .004) { const l = sobreTela(t); if (l) t.empuja(l.x, l.y, 4.5, raton.vx * 16, raton.vy * 11, -fuerza * 20); }
      t.paso(dt, 90, 7);
    }
    raton.vx *= .6; raton.vy *= .6;
    // solo se dibuja lo que se alcanza a ver
    zonaCiudad.visible = parada <= iHab || parada === iCon || (parada === iCan && e > .04);
    zonaEstadio.visible = parada >= iHab || (parada === iHab - 1 && e > .5);
    for (const m of estadio.fino) m.visible = parada >= iHab;
    estadio.publico.visible = parada > iCam || (parada === iCam && e > .36);
    for (const m of caminito.fino) m.visible = parada === iHab || (parada === iCam && e < .7);
    apuntar(parada === iCan && u < .08 && juego.fase === 'listo');
    const enCancha = (cerca(iCan) && (parada !== iCam || u > .5)) || parada === iCon; papel.visible = enCancha && mueve;
    if (enCancha) { pasoPelota(dt, reloj, mueve); telaArco.paso(dt, 60, 4.5, 300); }

    // solo se redibuja el panel que está a la vista
    tPanel += dt; if (tPanel > .045 && mueve) { tPanel = 0; const n = u > .45 ? parada + 1 : parada; const p = paneles.find(p => p.i === n); if (p && p.dibujo) { p.dibujo(p.ctx, reloj); p.tex.needsUpdate = true; } }
    renderer.render(escena, cam);
    vigila(ms);
  }

  /* ---------- Rendimiento: si el equipo no llega, baja la resolución del 3D poco a poco ---------- */
  function vigila(ms) {
    const d = ms - msAntes; msAntes = ms; if (d > 250 || d <= 0) return; // pestaña que vuelve
    cuenta++; if (d > 24) lentos++;
    if (cuenta < 50) return;
    if (lentos > 30 && calidad > .56) { calidad = Math.max(.55, calidad - .15); resolucion(); }
    cuenta = lentos = 0;
  }

  // prepara los materiales del estadio con calma, para que no haya tirones al llegar
  setTimeout(() => { if (renderer.extensions.has('KHR_parallel_shader_compile')) renderer.compileAsync(escena, cam).catch(() => {}); }, 1500);
  const nudos = Array.from({ length: 12 }, (_, k) => telaHab.id(k, k % 2 ? (k === 1 || k === 7 ? 2 : 3) : 5));
  medir();
  return {
    medir, cuadro, paradas,
    puerta(si) { enPuerta = si; }, // la telaraña de la portada se teje recién al entrar
    redibujar() { estadio.pintar(); caminito.pintar(); paneles.forEach(p => { if (p.dibujo) { p.dibujo(p.ctx, 3); p.tex.needsUpdate = true; } }); },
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
      const g = cam.rotation.y, x = manos.reduce((s, t) => s + (t.fin.x - cam.position.x) * Math.cos(g) - (t.fin.z - cam.position.z) * Math.sin(g), 0) / (manos.length || 1);
      vuelo.activo = true; vuelo.de = actual; vuelo.lado = Math.abs(x) > 4 ? Math.sign(x) : anclas[Math.min(actual, anclas.length - 1)].lado;
    },
    frenar() { vuelo.activo = false; manos.slice().forEach(soltar); },
    patear(l) { return patear(l * 6.6, 1.2 + Math.random() * 2.8); },
    alPatear(fn) { juego.aviso = fn; },
    reiniciar() { juego.goles = juego.tiros = 0; },
    pulsarNudo(k) { const i = nudos[k] * 3; telaHab.empuja(telaHab.r[i], telaHab.r[i + 1], 3, 0, 0, 14); },
    nudoEnPantalla(k) { telaHab.punto(nudos[k], _p).project(cam); return [(_p.x + 1) / 2 * W, (1 - _p.y) / 2 * H]; },
    iHab
  };
}
