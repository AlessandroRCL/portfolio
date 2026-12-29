/* Caminito Íntimo (jirón San Cristóbal, La Victoria): calle peatonal que lleva a la tribuna Occidente.
   Casas, toldos, faroles, postes con cables, hinchada, murales, fuegos artificiales y humo.
   La calle corre en el eje x: empieza en la avenida (x = OX) y termina en el estadio (x = 0).
   Para cambiar los murales edita MURALES. */
const MURALES = [
  { texto: 'LA VICTORIA', fondo: '#ffffff', tinta: '#0b1338' },
  { texto: 'TODOS A MATUTE', fondo: '#1d3fbf', tinta: '#ffffff' },
  { texto: 'BARRIO Y FÚTBOL', fondo: '#0b1338', tinta: '#ffffff' },
  { texto: 'HOY SE ALIENTA', fondo: '#ffffff', tinta: '#1d3fbf' }
];

function crearCaminito({ T, mat, instancias, plano, escena, azar, Hilos, OX, CALLE, CZ, movil }) {
  const fino = [], ANCHO = 15.5, INI = OX - CALLE, REJA = 128;   // media calle, entrada y muro del estadio
  const junta = m => { fino.push(m); return m; };
  const caja = new T.BoxGeometry(1, 1, 1);

  /* ---------- Faroles: su luz ámbar pinta el piso, las casas y a la gente ---------- */
  const faroles = [[138, 1], [162, -1], [186, 1], [211, -1], [262, 1], [286, -1]].map(([x, l]) => [x, CZ + l * 8.6]);
  const uFar = { value: faroles.map(f => new T.Vector2(...f)) };
  const LUZ = 'uniform vec2 uFar[6]; float farol(vec2 p,float r){ float l=0.; for(int i=0;i<6;i++){ vec2 d=p-uFar[i]; l+=exp(-dot(d,d)/r); } return min(1.,l); }';
  const alto = 14.5, postes = [];
  for (const [x, z] of faroles) postes.push([x, alto / 2, z, .34, alto, .34], [x, alto, z, .22, .22, 8], [x, .5, z, 1, 1, 1]);
  const metal = mat('varying vec3 vN; varying float vD; void main(){ vN=normal; vec4 v=viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.); vD=-v.z; gl_Position=projectionMatrix*v; }',
    'varying vec3 vN; varying float vD; void main(){ vec3 c=mix(P(4),P(3),step(.5,abs(vN.z))); gl_FragColor=vec4(niebla(c,vD*.6),1.); }');
  instancias(caja, metal, postes);
  // focos y bombillas: brillo con trama de puntos
  const focos = faroles.flatMap(([x, z]) => [[x, alto - .5, z - 4, 3.4, 1, 1], [x, alto - .5, z + 4, 3.4, 1, 1]]);
  const toldos = [];
  for (const l of [-1, 1]) for (let x = 158 + (l > 0 ? 9 : 0); x < 286; x += 17 + azar() * 4) toldos.push([x, l]);
  for (const [x, l] of toldos) for (const k of [-1, 0, 1]) focos.push([x + k * 2, 3.9, CZ + l * 8.5, .8, 1, 1]);
  junta(instancias(new T.PlaneGeometry(2, 2), mat('varying vec2 vU; varying float vR; void main(){ vU=position.xy; vR=instanceMatrix[0][0]; vec4 w=viewMatrix*instanceMatrix[3]; w.xy+=position.xy*vR; gl_Position=projectionMatrix*w; }',
    'varying vec2 vU; varying float vR; void main(){ float r=length(vU); if(r>1.||(r>.2&&puntos(gl_FragCoord.xy/uDpr,6.,(1.-r)*.62)<.5)) discard; gl_FragColor=vec4(r<.2?mix(P(8),vec3(1.),.75):P(8),1.); }'), focos));

  /* ---------- Piso ---------- */
  const suelo = (x0, x1, medio, y, fs) => { const m = plano(x1 - x0, medio * 2, CZ, fs, { uFar }); m.position.set((x0 + x1) / 2, y, CZ); return m; };
  suelo(REJA, INI, ANCHO, .05, `${LUZ} void main(){ vec2 q=vP.xz-vec2(0.,${CZ.toFixed(1)}); vec3 c=mix(P(2),P(3),.35); float a=abs(q.y);
    vec2 f=fract(q/vec2(4.,4.)); c=mix(c,P(3),max(step(f.x,.035),step(f.y,.035))*.6);
    if(a<4.6) c=mix(P(5),P(2),.5+.38*step(.5,fract(q.x/9.))); if(a>4.6&&a<5.1) c=P(5); if(a>12.6) c=mix(P(2),P(4),.6);
    float l=farol(vP.xz,120.); c=mix(c*.8,mix(c,P(8),.42),floor(l*4.)/4.); gl_FragColor=vec4(niebla(c,vD*.6),1.); }`);
  suelo(72, REJA, 62, .04, `${LUZ} void main(){ vec2 q=vP.xz-vec2(0.,${CZ.toFixed(1)}); vec3 c=mix(P(2),P(4),.35); vec2 f=fract(q/7.); c=mix(c,P(3),max(step(f.x,.02),step(f.y,.02))*.7);
    if(abs(q.y)<4.8) c=mix(P(5),P(2),.45+.35*step(.5,fract(q.x/9.))); float l=farol(vP.xz,120.); c=mix(c,mix(c,P(8),.4),floor(l*4.)/4.); gl_FragColor=vec4(niebla(c,vD*.6),1.); }`);

  /* ---------- Casas ---------- */
  const casas = [];
  for (const l of [-1, 1]) { let x = INI - 1; while (x > 168) { const w = 11 + azar() * 7, h = 8.6 + Math.floor(azar() * 3) * 4.2; casas.push([x - w / 2, h / 2, CZ + l * (ANCHO + 8.5), w - .3, h, 17]); x -= w; } }
  // barrio bajo alrededor del estadio
  const barrio = [];
  for (let k = 0; k < 900 && barrio.length < (movil ? 170 : 300); k++) {
    const x = -300 + azar() * 460, z = CZ - 300 + azar() * 640, w = 13 + azar() * 13, l = 13 + azar() * 13, h = 6 + azar() * 9;
    if ((Math.abs(x) < 112 && Math.abs(z - CZ) < 142) || (x > 60 && Math.abs(z - CZ) < 74) || barrio.some(b => Math.abs(b[0] - x) < (b[3] + w) / 2 + 3 && Math.abs(b[2] - z) < (b[5] + l) / 2 + 3)) continue;
    barrio.push([x, h / 2, z, w, h, l]);
  }
  const matCasa = mat(`varying vec3 vN,vP; varying float vD,vH; void main(){ vec4 w=instanceMatrix*vec4(position,1.); vP=w.xyz; vN=normal; vH=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9,78.2)))*43758.5); vec4 v=viewMatrix*w; vD=-v.z; gl_Position=projectionMatrix*v; }`,
    `varying vec3 vN,vP; varying float vD,vH; ${LUZ} float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
    void main(){ float lat=step(.5,abs(vN.x)); vec3 b=vH<.34?mix(P(2),P(8),.62):(vH<.62?mix(P(2),P(5),.5):mix(P(2),P(0),.2)); vec3 c=b*(1.-.35*lat);
      if(vN.y>.5) c=mix(P(2),P(4),.5);
      else { vec2 q=vec2(lat>.5?vP.z:vP.x,vP.y); vec2 f=fract(q/vec2(3.7,4.2)),i=floor(q/vec2(3.7,4.2));
        float v=step(.22,f.x)*step(f.x,.78)*step(.24,f.y)*step(f.y,.78);
        if(q.y>4.2) c=mix(c,h(i+vH)<.5?P(8):P(3),v); else if(lat<.5) c=mix(c,h(i+vH)<.6?mix(P(3),P(4),step(.5,fract(q.y*2.2))):P(0),step(.12,f.x)*step(f.x,.88)*step(f.y,.8));
        if(fract(q.y/4.2)<.05) c=mix(c,P(5),.4);
        float l=farol(vP.xz,150.); c=mix(c*.72,mix(c,P(8),.3),floor(l*(1.-smoothstep(4.,17.,q.y)*.6)*4.)/4.); }
      gl_FragColor=vec4(niebla(c,vD*.8),1.); }`, {}, { uFar });
  const cercaPrimero = (a, b) => b[0] - a[0]; casas.sort(cercaPrimero); barrio.sort(cercaPrimero);
  const mallaCasas = instancias(caja, matCasa, casas); instancias(caja, matCasa, barrio);

  /* ---------- Murales, arco de entrada y letreros ---------- */
  const pinta = (x, s, cx, cy, w, h, f) => { x.save(); x.fillStyle = f; x.font = '900 200px Anybody, "Arial Black", sans-serif'; x.textAlign = 'center'; const m = x.measureText(s); x.translate(cx, cy + h / 2); x.scale(w / m.width, h / m.actualBoundingBoxAscent); x.fillText(s, 0, 0); x.restore(); };
  const lienzos = [];
  function letrero(w, h, x, y, z, giro, dibuja, px = 64) {
    const c = document.createElement('canvas'); c.width = Math.round(w * px); c.height = Math.round(h * px); const tex = new T.CanvasTexture(c); tex.colorSpace = T.NoColorSpace; tex.anisotropy = 8;
    const m = new T.Mesh(new T.PlaneGeometry(w, h), mat('varying vec2 vU; varying float vD; void main(){ vU=uv; vec4 v=modelViewMatrix*vec4(position,1.); vD=-v.z; gl_Position=projectionMatrix*v; }',
      'varying vec2 vU; varying float vD; uniform sampler2D uTex; void main(){ gl_FragColor=vec4(niebla(texture2D(uTex,vU).rgb*.94,vD*.5),1.); }', {}, { uTex: { value: tex } }));
    m.position.set(x, y, z); m.rotation.y = giro; escena.add(m); junta(m);
    lienzos.push(() => { dibuja(c.getContext('2d'), c.width, c.height); tex.needsUpdate = true; }); return m;
  }
  MURALES.forEach((t, i) => {
    const l = i % 2 ? 1 : -1; // l = 1: vereda izquierda, vista al avanzar
    letrero(15, 6.6, 226 - i * 13, 4.4, CZ + l * (ANCHO - .08), l > 0 ? Math.PI : 0, (x, W, H) => {
      x.fillStyle = t.fondo; x.fillRect(0, 0, W, H); x.fillStyle = t.tinta;
      for (let k = 0; k < 5; k++) x.fillRect(k * W * .045, 0, W * .0225, H);
      x.beginPath(); x.arc(W * .9, H * .5, H * .3, 0, 7); x.fill(); x.fillStyle = t.fondo; // pelota
      for (let k = 0; k < 6; k++) { const a = k * 1.2566 - 1.57, r = k === 5 ? 0 : H * .23; x.beginPath(); for (let j = 0; j < 5; j++) x.lineTo(W * .9 + Math.cos(a) * r + Math.cos(j * 1.2566 - 1.57) * H * .085, H * .5 + Math.sin(a) * r + Math.sin(j * 1.2566 - 1.57) * H * .085); x.fill(); }
      pinta(x, t.texto, W * .53, H * .5, W * .52, H * .44, t.tinta);
    });
  });
  const blanco = mat('varying vec3 vN,vP; varying float vD; void main(){ vec4 w=instanceMatrix*vec4(position,1.); vP=w.xyz; vN=normal; vec4 v=viewMatrix*w; vD=-v.z; gl_Position=projectionMatrix*v; }',
    'varying vec3 vN,vP; varying float vD; void main(){ vec3 c=mix(P(5),P(2),abs(vN.z)>.5?.45:.08); if(fract(vP.y/3.)<.5&&vP.y<13.) c=mix(P(0),P(3),.3); gl_FragColor=vec4(niebla(c,vD*.6),1.); }');
  instancias(caja, blanco, [[INI - 3, 7.2, CZ - 12.5, 1.8, 14.4, 1.8], [INI - 3, 7.2, CZ + 12.5, 1.8, 14.4, 1.8], [INI - 3, 16.2, CZ, 1.5, 3.9, 27.5]]);
  letrero(26, 3.3, INI - 2.2, 16.2, CZ, Math.PI / 2, (x, W, H) => { x.fillStyle = '#0b1338'; x.fillRect(0, 0, W, H); pinta(x, 'CAMINITO ÍNTIMO', W / 2, H / 2, W * .88, H * .56, '#ffffff'); }, 40);
  // bolardos: por aquí no pasan carros
  instancias(new T.CylinderGeometry(.42, .42, 1, 10), metal, Array.from({ length: 8 }, (_, i) => [INI + 1.5, .9, CZ - 12.2 + i * 3.5, 1, 1.8, 1]));

  /* ---------- Muro del estadio, a cuadros, con el portón abierto ---------- */
  const muro = [-1, 1].flatMap(l => [[REJA, 2.7, CZ + l * 36, 1, 5.4, 52], [REJA, 4.2, CZ + l * 9.4, 2, 8.4, 2]]);
  instancias(caja, mat('varying vec3 vN,vP; varying float vD; void main(){ vec4 w=instanceMatrix*vec4(position,1.); vP=w.xyz; vN=normal; vec4 v=viewMatrix*w; vD=-v.z; gl_Position=projectionMatrix*v; }',
    `varying vec3 vN,vP; varying float vD; void main(){ vec2 q=floor(vec2(vP.z,vP.y)/1.8); vec3 c=mix(P(5),P(3),mod(q.x+q.y,2.)); float z=abs(vP.z-(${CZ.toFixed(1)})); if(z>24.&&z<44.) c=mix(P(8),P(2),.18); if(z<11.) c=mix(P(5),P(2),.1); gl_FragColor=vec4(niebla(c,vD*.6),1.); }`), muro);
  letrero(17, 3.2, REJA + .55, 2.8, CZ + 34, Math.PI / 2, (x, W, H) => { x.fillStyle = '#e9a53a'; x.fillRect(0, 0, W, H); pinta(x, 'LA CALDERA', W / 2, H / 2, W * .84, H * .6, '#0b1338'); });
  letrero(17, 3.2, REJA + .55, 2.8, CZ - 34, Math.PI / 2, (x, W, H) => { x.fillStyle = '#e9a53a'; x.fillRect(0, 0, W, H); pinta(x, 'MATUTE', W / 2, H / 2, W * .66, H * .6, '#0b1338'); });

  /* ---------- Toldos y puestos ---------- */
  const techo = new T.CylinderGeometry(.04, .7072, 1, 4, 1, true).rotateY(Math.PI / 4);
  const solidoI = (a, b, extra) => mat('varying vec3 vN; varying float vD,vI; void main(){ vI=mod(float(gl_InstanceID),3.); vN=normal; vec4 v=viewMatrix*instanceMatrix*vec4(position,1.); vD=-v.z; gl_Position=projectionMatrix*v; }',
    `varying vec3 vN; varying float vD,vI; void main(){ vec3 c=${a}; if(abs(vN.x)>.45) c=mix(c,P(3),.3); ${b || ''} gl_FragColor=vec4(niebla(c,vD*.6),1.); }`, extra);
  instancias(techo, solidoI('vI<1.5?vec3(.14,.29,.82):P(5)', 'if(!gl_FrontFacing) c=mix(c,P(8),.35);', { side: T.DoubleSide }), toldos.map(([x, l]) => [x, 5.3, CZ + l * 10.4, 7, 1.7, 6]));
  instancias(caja, solidoI('vI<1.5?vec3(.14,.29,.82):P(5)'), toldos.map(([x, l]) => [x, 4.25, CZ + l * 10.4, 7, .5, 6]));
  instancias(caja, metal, toldos.flatMap(([x, l]) => [-1, 1].flatMap(a => [-1, 1].map(b => [x + a * 3.3, 2.1, CZ + l * 10.4 + b * 2.8, .14, 4.2, .14]))));
  instancias(caja, solidoI('mix(P(5),P(8),.45)', 'if(vN.y<.5) c=mix(P(0),P(5),step(vI,.5)*.8);'), toldos.map(([x, l]) => [x, 1.1, CZ + l * 9, 5.4, 2.2, 1.5]));

  /* ---------- Postes de luz con cables ---------- */
  const px = [282, 246, 210, 174], pz = [CZ + 13.4, CZ - 13.4];
  instancias(new T.CylinderGeometry(.24, .34, 1, 8), solidoI('mix(P(8),P(3),.45)'), px.flatMap(x => pz.map(z => [x, 9.5, z, 1, 19, 1])));
  instancias(caja, metal, px.flatMap(x => pz.map(z => [x, 17.6, z, .24, .3, 3.4])));
  const tramos = []; const cable = (a, b, comba) => { let p = a; for (let k = 1; k <= 9; k++) { const u = k / 9, q = [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * u - (i === 1 ? Math.sin(u * Math.PI) * comba : 0)); tramos.push([p, q]); p = q; } };
  for (let i = 0; i < 3; i++) for (const z of pz) for (const k of [-1.4, 0, 1.4]) cable([px[i], 17.8, z + k], [px[i + 1], 17.8, z + k], 1.7 + k * .3);
  px.forEach((x, i) => cable([x, 17.4, pz[0]], [x - (i % 2 ? 9 : -5), 17, pz[1]], 2.4));
  const cables = new Hilos(tramos.length, .9, 3); tramos.forEach(([a, b], i) => cables.pon(i, ...a, ...b)); cables.listo(); junta(cables.malla);

  /* ---------- Hinchada caminando hacia Occidente ---------- */
  const persona = (() => {
    const S = new T.SphereGeometry(.4, movil ? 8 : 12, movil ? 6 : 9);
    const partes = [[new T.BoxGeometry(1.1, 1.25, .62), 0, 1.62, 0, 0], [S, 0, 2.62, 0, 1], [new T.BoxGeometry(.24, 1.05, .26), -.68, 1.65, 0, 2], [new T.BoxGeometry(.24, 1.05, .26), .68, 1.65, 0, 2], [new T.BoxGeometry(.42, 1.05, .46), -.27, .52, 0, 3], [new T.BoxGeometry(.42, 1.05, .46), .27, .52, 0, 4]];
    const pos = [], nor = [], par = [];
    for (const [g, x, y, z, k] of partes) { const n = g.toNonIndexed(), p = n.attributes.position, q = n.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z); nor.push(q.getX(i), q.getY(i), q.getZ(i)); par.push(k); } }
    const g = new T.BufferGeometry(); for (const [k, v, n] of [['position', pos, 3], ['normal', nor, 3], ['parte', par, 1]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(v), n)); return g;
  })();
  // escala z: 1 camina, 2 parado mirando los fuegos, 3 graba con el celular
  const X0 = 100, X1 = INI + 4, gente = [], celulares = [], separa = (x, z, d) => gente.every(g => Math.abs(g[0] - x) > d || Math.abs(g[2] - z) > d * .8);
  for (let k = 0; k < 6000 && gente.length < (movil ? 190 : 430); k++) {
    const x = X0 + azar() * (X1 - X0), z = CZ + (azar() - .5) * (x < REJA + 4 ? 15 : 25); if (!separa(x, z, 1.35) || (Math.abs(z - CZ) > 6.2 && toldos.some(t => Math.abs(t[0] - x) < 3.6 && Math.sign(z - CZ) === t[1]))) continue;
    const r = azar(), modo = Math.abs(z - CZ) < 5 ? (r < .72 ? 1 : 2) : r < .3 ? 1 : r < .72 ? 2 : 3, e = .92 + azar() * .18; gente.push([x, 0, z, e, e, modo]);
    if (modo === 3) celulares.push([x - .55, 3.62 * e, z - .62 * e, .1, .82, .46]);
  }
  gente.sort(cercaPrimero);
  junta(instancias(persona, mat(`attribute float parte; varying vec3 vL,vN; varying float vD,vH,vQ,vF; uniform float uT; ${LUZ}
    float h1(float n){ return fract(sin(n*12.9898)*43758.5453); }
    void main(){ float i=float(gl_InstanceID),modo=instanceMatrix[2][2],e=instanceMatrix[0][0]; vH=h1(i+3.); vQ=parte; vL=position; vec3 q=position; vec3 o=instanceMatrix[3].xyz; float ca=step(modo,1.5),t=uT*(3.4+vH*1.2)+i;
      if(ca>.5){ o.x=${X0.toFixed(1)}+mod(o.x-uT*(1.5+vH*1.3)-${X0.toFixed(1)},${(X1 - X0).toFixed(1)}); o.y+=abs(sin(t))*.12; o.z+=sin(uT*.4+i)*.3; }
      else o.y+=abs(sin(uT*2.6+i))*.1*step(.5,vH);
      if(parte>2.5) q.z+=(parte<3.5?1.:-1.)*sin(t)*.42*ca*(1.05-q.y);
      if(parte>1.5&&parte<2.5){ float sube=(modo>2.5&&q.x>0.)?1.:step(.82,vH)*(1.-ca); if(sube>.5){ q.y=q.y+1.35; q.z-=.3; q.x*=.9; } else q.z+=sign(q.x)*sin(t)*.3*ca*(2.2-q.y); }
      vec3 w=o+vec3(q.z,q.y,-q.x)*e; vN=vec3(normal.z,normal.y,-normal.x); vF=farol(w.xz,130.); vec4 v=viewMatrix*vec4(w,1.); vD=-v.z; gl_Position=projectionMatrix*v; }`,
    `varying vec3 vL,vN; varying float vD,vH,vQ,vF; void main(){ vec3 c; vec3 piel=vH<.33?vec3(.72,.47,.33):(vH<.7?vec3(.55,.34,.23):vec3(.36,.22,.16)); float k=fract(vH*7.3);
      if(vQ>2.5) c=k<.5?P(3):mix(P(3),P(4),.6); else if(vQ>1.5) c=vL.y>1.75?(k<.62?P(5):P(3)):piel;
      else if(vQ>.5) c=(vL.y>2.74||vL.z>-.08)?(vH>.86?P(0):vec3(.07,.06,.09)):piel;
      else if(k<.66) c=mix(P(5),P(3),step(.5,fract(vL.x*2.75+.25))); else if(k<.8) c=P(5); else if(k<.92) c=mix(P(3),P(4),.4); else c=vec3(.14,.29,.82);
      if(abs(vN.z)>.5) c*=.76; if(vN.y>.5) c=mix(c,P(5),.12); c=mix(c*.72,c*mix(vec3(1.12),P(8)*1.2,.34)+P(8)*.05,floor(vF*4.+.5)/4.); gl_FragColor=vec4(niebla(c,vD*.6),1.); }`, {}, { uFar }), gente));
  junta(instancias(caja, mat('varying vec3 vN,vL; void main(){ vN=normal; vL=position; float i=float(gl_InstanceID); gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }',
    'varying vec3 vN,vL; void main(){ vec3 c=P(3); if(vN.x>.5&&abs(vL.y)<.44&&abs(vL.z)<.42) c=mix(vec3(.55,.68,1.),vec3(1.,.93,.8),step(length(vL.yz-vec2(.1,0.)),.2)); gl_FragColor=vec4(c,1.); }'), celulares));

  /* ---------- Fuegos artificiales sobre el estadio ---------- */
  const N = movil ? 6 : 9, CH = movil ? 60 : 120;
  const TIEMPO = `uniform float uT; float h1(float n){ return fract(sin(n*78.233)*43758.5453); }
    vec4 estallido(float b){ float per=4.6+b*.43,s=uT+b*1.31+3.,n=floor(s/per); float k=b*17.+n; return vec4(40.+h1(k)*46.,${CZ.toFixed(1)}+mix(-78.,34.,h1(k+.7)),58.+h1(k+1.9)*50.,mod(s,per)); }
    vec3 tono(float b){ float k=h1(b*3.1+floor((uT+b*1.31+3.)/(4.6+b*.43))); return k<.4?vec3(1.,.95,.86):(k<.64?vec3(1.,.69,.23):(k<.82?vec3(1.,.26,.32):vec3(.52,.68,1.))); }`;
  const chispas = []; for (let b = 0; b < N; b++) for (let k = 0; k < CH; k++) { const y = 1 - 2 * (k + .5) / CH, r = Math.sqrt(1 - y * y), a = k * 2.39996; chispas.push([Math.cos(a) * r, y, Math.sin(a) * r, b + 1, k < CH * .16 ? 2 : 1, .75 + azar() * .5]); }
  junta(instancias(new T.PlaneGeometry(1, 1), mat(`varying vec3 vC; varying vec2 vU; uniform vec2 uRes; ${TIEMPO}
    void main(){ float b=instanceMatrix[0][0]-1.,cola=step(1.5,instanceMatrix[1][1]),f=instanceMatrix[2][2]; vec3 d=instanceMatrix[3].xyz; vec4 e=estallido(b); vec3 c=vec3(e.x,e.z,e.y); vU=uv; vC=tono(b); float t=e.w,te=t-1.15; vec3 p,q; float g;
      if(te<0.){ float s=t/1.15-abs(d.y)*.22; if(cola<.5||s<0.){ gl_Position=vec4(2.,2.,2.,1.); return; } float y=1.-pow(1.-s,1.8); p=vec3(c.x+d.x*.5,mix(8.,c.y,y),c.z+d.z*.5); q=p-vec3(0.,3.5,0.); g=.34; vC=vec3(1.,.86,.6); }
      else { float v=te/2.7; if(v>1.){ gl_Position=vec4(2.,2.,2.,1.); return; } float R=27.*f; vec3 g0=vec3(0.,-2.6,0.); float tb=max(0.,te-.2-.12*te); p=c+d*R*(1.-exp(-2.1*te))+g0*te*te; q=c+d*R*(1.-exp(-2.1*tb))+g0*tb*tb; g=.62*(1.-v)*(v>.6?step(.35,fract(uT*3.1+d.x*9.)):1.); vC=mix(vec3(1.),vC,smoothstep(0.,.3,v)); }
      vec4 A=projectionMatrix*viewMatrix*vec4(p,1.),B=projectionMatrix*viewMatrix*vec4(q,1.); vec2 n=(A.xy/A.w-B.xy/B.w)*uRes; float l=length(n); n=l>.01?n/l:vec2(0.,1.); vec4 o=mix(B,A,uv.y); o.xy+=vec2(-n.y,n.x)*position.x*g*uRes.y*projectionMatrix[1][1]/uRes*mix(.3,1.,uv.y); gl_Position=o; }`,
    'varying vec3 vC; varying vec2 vU; void main(){ gl_FragColor=vec4(mix(vC,vec3(1.),step(.82,vU.y)*.6),1.); }', { side: T.DoubleSide }), chispas));
  junta(instancias(new T.PlaneGeometry(2, 2), mat(`varying vec2 vU; varying vec3 vC; varying float vA; ${TIEMPO} void main(){ float b=instanceMatrix[0][0]-1.; vec4 e=estallido(b); float te=e.w-1.15; vU=position.xy; vC=tono(b); vA=te<0.?0.:exp(-te*1.5)*smoothstep(0.,.25,te); vec4 w=viewMatrix*vec4(e.x-6.,e.z,e.y,1.); w.xy+=position.xy*(16.+te*7.); gl_Position=projectionMatrix*w; }`,
    'varying vec2 vU; varying vec3 vC; varying float vA; void main(){ float r=length(vU); if(r>1.||puntos(gl_FragCoord.xy/uDpr,9.,(1.-r)*vA*.6)<.5) discard; gl_FragColor=vec4(mix(P(0),vC,.55),1.); }', { depthWrite: false }), Array.from({ length: N }, (_, b) => [0, 0, 0, b + 1, 1, 1])));

  /* ---------- Humo azul detrás de Occidente ---------- */
  const humo = Array.from({ length: movil ? 16 : 30 }, (_, i) => [60 + azar() * 34, 16, CZ - 62 + azar() * 88, i / 30 + azar() * .2, 7 + azar() * 7, 1]);
  junta(instancias(new T.PlaneGeometry(2, 2), mat(`varying vec2 vU; varying float vA,vV; uniform float uT; void main(){ float i=float(gl_InstanceID); vU=position.xy; float v=fract(instanceMatrix[0][0]+uT*.028); vV=v; vec3 p=instanceMatrix[3].xyz+vec3(0.,v*64.,sin(i*2.+uT*.12)*(3.+v*16.)); vA=sin(3.1416*v)*.55; vec4 w=viewMatrix*vec4(p,1.); w.xy+=position.xy*instanceMatrix[1][1]*(.7+v*1.6); gl_Position=projectionMatrix*w; }`,
    'varying vec2 vU; varying float vA,vV; void main(){ float r=length(vU); if(r>1.||puntos(gl_FragCoord.xy/uDpr,11.,(1.-r*r)*vA*.72)<.5) discard; gl_FragColor=vec4(mix(vec3(.62,.75,.98),mix(P(0),vec3(.42,.52,.85),.6),smoothstep(0.,.8,vV)),1.); }', { depthWrite: false }), humo));

  return { fino, casas: mallaCasas, faroles: faroles.map(([x, z]) => [x, alto, z]), pintar() { lienzos.forEach(f => f()); } };
}
