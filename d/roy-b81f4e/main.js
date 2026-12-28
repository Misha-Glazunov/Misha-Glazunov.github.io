// «Рой»: одни и те же 1400 мазков собираются в каждую картину. Мазок — модель из Blender (tools/stroke.py), места мазков — tools/strokes.py.
import * as THREE from './js/three.module.min.js';
import { GLTFLoader } from './js/loaders/GLTFLoader.js';
import { WORKS } from './works.js';
import { glide, stop, calm } from './smooth.js';

const $ = s => document.querySelector(s), body = document.body, root = document.documentElement, NS = 1400, N = WORKS.length, ALL = N + 1, EYE = N + 2, AT = N + 3, SEED = N + 4, TOT = AT;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, t) => { t = clamp((t - a) / (b - a)); return t * t * (3 - 2 * t); }, V = (x, y, z) => new THREE.Vector3(x, y, z);
const coarse = matchMedia('(pointer:coarse)').matches, size = w => `${w.w} × ${w.h} см`, small = i => `works/m/0${i + 1}.webp`;
const flat = () => { if (body.classList.contains('flat')) return; body.classList.add('flat'); document.querySelectorAll('nav a').forEach((a, i) => a.href = ['#flat', '#about', '#contact'][i]); $('#pre').classList.add('off'); $('#flat').innerHTML = WORKS.map((w, i) => `<li><img src="${small(i)}" alt="${w.t}" loading="lazy" width="${w.w * 10}" height="${w.h * 10}">${w.t}<br>${size(w)}, ${w.y}</li>`).join(''); };
let R; try { R = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch (e) { flat(); throw e; }

// ---------- качество ----------
// Разрешение в движении и в покое одинаковое; ниже оно только на уровнях 2–4, когда устройство правда не успевает.
const REST = Math.min(devicePixelRatio, 2), LEVELS = [{ dpr: REST, sh: 2048, n: 1 }, { dpr: REST, sh: 1024, n: 1 }, { dpr: 1.4, sh: 1024, n: 1 }, { dpr: 1, sh: 1024, n: .75 }, { dpr: .7, sh: 512, n: .5 }], q = new URLSearchParams(location.search);
let lvl = q.has('q') ? +q.get('q') : (navigator.hardwareConcurrency ?? 8) <= 4 ? 1 : 0, dpr = 0, portrait = false, halfH = 3.73, halfW = 6.6;
{ const g = R.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); if (!q.has('q') && x && /swiftshader|llvmpipe|basic render/i.test(g.getParameter(x.UNMASKED_RENDERER_WEBGL))) { flat(); throw Error('нет видеокарты: показана страница без 3D'); } }
const setDpr = v => { v = Math.min(v, devicePixelRatio); if (v !== dpr) { dpr = v; R.setPixelRatio(v); R.setSize(innerWidth, $('#stick').clientHeight, false); } };
R.toneMapping = THREE.NeutralToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.setClearAlpha(0);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, .1, 80), CZ = 13;
{ const e = new THREE.Scene(), box = (x, y, z, w, h, d, c, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) })); m.position.set(x, y, z); e.add(m); };
  e.background = new THREE.Color('#a9abb0'); box(0, 9, 2, 12, .1, 5, '#fff', 9); box(-9, 3, 4, .1, 7, 3, '#fff3e0', 11); box(9, 1, 5, .1, 9, 1.2, '#dfe9ff', 12); box(2, 4, 11, 7, 1, .1, '#fff', 7);
  scene.environment = new THREE.PMREMGenerator(R).fromScene(e, .02).texture; scene.environmentIntensity = .62; }
const sun = new THREE.DirectionalLight('#fff6ea', 2.3); sun.castShadow = true; sun.shadow.radius = 7; sun.shadow.bias = -.0012; sun.shadow.normalBias = .03; { const c = sun.shadow.camera; c.left = c.bottom = -8.5; c.right = c.top = 8.5; c.far = 45; } scene.add(sun, sun.target);
const wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.ShadowMaterial({ opacity: .15 })); wall.position.z = -1.1; wall.receiveShadow = true; scene.add(wall);

// ---------- места мазков ----------
// На мазок 4 точки: [x y z длина] [поворот] [ширина изгиб центрX центрY] [длина ширина угол слой] — последние шесть чисел: какой кусок какой картины он несёт
const DATA = new Float32Array(NS * 4 * 4 * (SEED + 1)), tex = new THREE.DataTexture(DATA, NS, 4 * (SEED + 1), THREE.RGBAFormat, THREE.FloatType); let raw;
const Q = new THREE.Quaternion(), E = new THREE.Euler(), mb = new THREE.Matrix4(), rnd = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); }, gau = (i, k) => (rnd(i, k) + rnd(i, k + 9) + rnd(i, k + 17) - 1.5) * 1.15;
const src = (g, j) => { const o = (g * NS + j) * 7, f = k => raw[o + k] / 32767; return { x: f(0), y: f(1), a: f(2) * 4 * Math.PI, l: f(3), w: f(4), b: f(5) * 2.5, z: f(6) }; };
function put(s, i, x, y, z, l, w, quat, m, layer) { const p = (r, a, b, c, d) => { const o = ((s * 4 + r) * NS + i) * 4; DATA[o] = a; DATA[o + 1] = b; DATA[o + 2] = c; DATA[o + 3] = d; }; p(0, x, y, z, l); p(1, quat.x, quat.y, quat.z, quat.w); p(2, w, m.b, m.x, m.y); p(3, m.l, m.w, m.a, layer); }
const basis = (t, n) => { const z = n.clone().normalize(), x = t.clone().addScaledVector(z, -t.dot(z)).normalize(); return Q.setFromRotationMatrix(mb.makeBasis(x, V(0, 0, 0).crossVectors(z, x), z)); };
const cards = []; let glyph;
function build() {
  for (let i = 0; i < NS; i++) {
    for (let g = 0; g < N; g++) { const m = src(g, i); put(g + 1, i, m.x, m.y, m.z * .055, m.l, m.w, Q.setFromEuler(E.set(0, 0, m.a)), m, g); }
    // кольцо вокруг заголовка
    const m = src(0, i), a = rnd(i, 1) * Math.PI * 2, r = 1 + gau(i, 2) * .13, t = V(-Math.sin(a), gau(i, 3) * .5, Math.cos(a)), w = .035 + .06 * rnd(i, 5) ** 2;
    put(0, i, Math.cos(a) * r, gau(i, 4) * .15 + Math.sin(a * 3) * .06, Math.sin(a) * r, w * (2.6 + rnd(i, 6) * 1.6), w, basis(t, V(Math.cos(a) + gau(i, 7), 1.2 * gau(i, 8), Math.sin(a) + gau(i, 10))), m, 0);
    put(SEED, i, gau(i, 1) * .3, gau(i, 2) * .3, gau(i, 3) * .3, 1e-4, 1e-4, Q, m, 0);
    // глаз: шар, радужка из радиальных мазков
    const z3 = i < 150 ? [0, .27, i / 150] : i < 640 ? [.21, .72, (i - 150) / 490] : [.7, 2.3, (i - 640) / 760], c0 = Math.cos(z3[0]), th = Math.acos(c0 + (Math.cos(z3[1]) - c0) * z3[2]), ph = i * 2.39996, n = V(Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)), rad = V(Math.cos(th) * Math.cos(ph), Math.cos(th) * Math.sin(ph), -Math.sin(th)), k = rnd(i, 11), pupil = i < 150, iris = !pupil && i < 640;
    const c = pupil ? 8 : iris ? (th > .64 ? 3 : k < .42 ? 4 : k < .72 ? 5 : k < .88 ? 6 : 7) : k < .7 ? 1 : k < .92 ? 2 : 0, ew = iris ? .055 : .085, dir = iris || pupil ? rad : V(0, 0, 0).crossVectors(n, rad).addScaledVector(rad, gau(i, 12));
    n.addScaledVector(V(gau(i, 13), gau(i, 14), gau(i, 15)), .1); put(EYE, i, ...n.clone().normalize().multiplyScalar(1 + (pupil ? .05 : iris ? .03 : 0) + rnd(i, 16) * .025).toArray(), ew * (iris ? 4.2 : 3), ew, basis(dir, n), { ...m, b: iris ? .06 : .12 }, -1 - c);
    if (i < 9) { const v = V(-.17 + (i % 3) * .035, .2 - (i / 3 | 0) * .03, 1).normalize(); put(EYE, i, ...v.clone().multiplyScalar(1.13).toArray(), .15, .055, basis(V(1, .5, 0), v), m, -2); }   // блик
    // «@»
    const e = glyph[i % glyph.length], ew2 = .018 + .016 * rnd(i, 5); put(AT, i, e[0] + gau(i, 1) * .012, e[1] + gau(i, 2) * .012, gau(i, 3) * .035, ew2 * 3.4, ew2, basis(V(Math.cos(e[2]), Math.sin(e[2]), gau(i, 6) * .3), V(gau(i, 7) * .7, gau(i, 8) * .7, gau(i, 9) > -.55 ? 1 : -1)), src(2, i), 2);
  }
  gallery();
}
function gallery() {                                          // все работы сразу: каждой достаётся по 200 самых крупных мазков
  for (let g = 0; g < N; g++) { const w = WORKS[g], c = portrait ? g % 2 : g % 4, r = portrait ? g >> 1 : g >> 2, M = Math.max(w.w, w.h), s = portrait ? Math.min(halfW * .0076, .012) * M : Math.min(halfW * .32, 2.2) / 100 * M;
    cards[g] = { x: portrait ? (g === 6 ? 0 : c ? 1 : -1) * halfW * .47 : -halfW * .55 + (c + (r ? .5 : 0)) * halfW * .385, y: portrait ? halfH * .57 - r * halfH * .41 : r ? -1.95 : 1.4, s, w: w.w / M * s, h: w.h / M * s }; }
  for (let i = 0; i < NS; i++) { const g = i % N, m = src(g, (i / N) | 0), k = cards[g]; put(ALL, i, k.x + m.x * k.s, k.y + m.y * k.s, m.z * .3, m.l * k.s, m.w * k.s, Q.setFromEuler(E.set(0, 0, m.a)), m, g); }
  tex.needsUpdate = true;
}
function readGlyph() {                                        // точки буквы и направление её штрихов
  const n = 180, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.font = '400 168px JostX, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('@', n / 2, n / 2 + 6); const d = g.getImageData(0, 0, n, n).data, A = (x, y) => d[(clamp(y | 0, 0, n - 1) * n + clamp(x | 0, 0, n - 1)) * 4 + 3], P = [];
  for (let y = 0; y < n; y += 1.7) for (let x = 0; x < n; x += 1.7) if (A(x, y) > 128) { let xx = 0, yy = 0, xy = 0; for (let k = 0; k < 40; k++) { const a = k * .157, u = Math.cos(a), v = Math.sin(a); let l = 0; while (l < 34 && A(x + u * l, y + v * l) > 128) l += 2; l = l ** 3; xx += u * u * l; yy += v * v * l; xy += u * v * l; } P.push([x / n - .5, .5 - y / n, -.5 * Math.atan2(2 * xy, xx - yy)]); }
  for (let i = P.length - 1; i > 0; i--) { const j = rnd(i, 3) * (i + 1) | 0; [P[i], P[j]] = [P[j], P[i]]; } return P;
}

// ---------- шейдер ----------
const col = c => new THREE.Color(c), PAL = ['#d9b3ab', '#f3efe6', '#d8cbb8', '#0d1a40', '#1c3480', '#3f6fa8', '#8fa9c4', '#c9a35c', '#0b0c11'].map(col), qv = () => new THREE.Vector4(0, 0, 0, 1);
const tl = new THREE.TextureLoader(), rep = u => { const t = tl.load(u); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; }, paintN = rep('model/paint_n.webp'), paintM = rep('model/paint_m.webp');
const U = { uS: { value: tex }, uArt: { value: null }, uMask: { value: paintM }, uHi: { value: null }, uHiL: { value: -99 }, uPal: { value: PAL }, uSz: { value: WORKS.map(w => { const m = Math.max(w.w, w.h); return new THREE.Vector2(w.w / m, w.h / m); }) },
  uA: { value: SEED }, uB: { value: 0 }, uT: { value: 0 }, uTime: { value: 0 }, uOA: { value: qv() }, uOB: { value: qv() }, uQA: { value: qv() }, uQB: { value: qv() }, uH: { value: new THREE.Vector4() }, uFly: { value: new THREE.Vector4() }, uDir: { value: new THREE.Vector2(1, 0) }, uM: { value: V(0, 0, 0) } };
const VS = `attribute float aI; uniform highp sampler2D uS; uniform int uA, uB; uniform float uT, uTime; uniform vec4 uOA, uOB, uQA, uQB, uH, uFly; uniform vec2 uDir; uniform vec3 uM; uniform vec2 uSz[${N}];
varying vec2 vUA, vUB, vL2, vBr; varying float vK; flat varying ivec2 vLay; vec3 gP, gN;
float hs(float n){ return fract(sin(n*91.3458)*47453.5453); }
vec4 qm(vec4 a, vec4 b){ return vec4(a.w*b.xyz+b.w*a.xyz+cross(a.xyz,b.xyz), a.w*b.w-dot(a.xyz,b.xyz)); } vec3 qr(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
vec4 F(int s, int r){ return texelFetch(uS, ivec2(int(aI), s*4+r), 0); }
vec2 art(vec4 c, vec4 d, vec3 l){ vec2 p=vec2(l.x*d.x, l.y*d.y+c.y*d.x*(l.x*l.x-.08)); float s=sin(d.z), k=cos(d.z); int L=int(d.w); vec2 z=L>=0?uSz[L]:vec2(1.); return (vec2(p.x*k-p.y*s, p.x*s+p.y*k)+c.zw)/z+.5; }
void stroke(vec3 l, vec3 n){
  vec4 a=F(uA,0), b=F(uB,0), qa=F(uA,1), qb=F(uB,1), ca=F(uA,2), cb=F(uB,2), da=F(uA,3), db=F(uB,3); float h=hs(aI), h2=hs(aI+7.7), h3=hs(aI+3.1);
  vec3 pa=qr(uQA,a.xyz*uOA.w)+uOA.xyz, pb=qr(uQB,b.xyz*uOB.w)+uOB.xyz; qa=qm(uQA,qa); qb=qm(uQB,qb); if(dot(qa,qb)<0.) qb=-qb;
  float dl=clamp(.5*h+.5*(dot(pa.xy,uDir)*.11+.5),0.,1.), t=clamp(uT*1.75-.75*dl,0.,1.); t=t*t*(3.-2.*t); float f=sin(3.14159*t); f*=f;
  vec3 p=mix(pa,pb,t); vec2 mid=mix(uOA.xy,uOB.xy,t); float w=uFly.x*f*(.6+.4*h2), sw=sin(w), cw=cos(w); p.xy=mid+mat2(cw,sw,-sw,cw)*(p.xy-mid)*(1.+.35*f*h3);
  p+=uFly.y*f*vec3(sin(p.y*.9+uTime*.5+h*6.28),sin(p.x*.8-uTime*.4+h2*6.28),sin(p.x*.6+p.y*.5+h3*6.28)); p.z+=uFly.z*f*(.25+.75*h3);
  float idle=mix(uH.z,uH.w,t); p+=idle*vec3(sin(uTime*.7+h*40.),sin(uTime*.6+h2*40.),sin(uTime*.5+h3*40.));
  vec2 md=p.xy-uM.xy; float g=uM.z*exp(-dot(md,md)*.9); p.xy+=md*g*.55; p.z+=g*(.35+.9*h);                                   // мазки расступаются под курсором
  vec4 q=normalize(mix(qa,qb,t)); vec3 ax=normalize(vec3(h-.5,h2-.5,h3-.4)); float an=uFly.w*f*(h2-.3)+idle*2.*sin(uTime*.4+h*30.)+g*1.2*(h2-.5); q=qm(vec4(ax*sin(an*.5),cos(an*.5)),q);
  float L=mix(a.w*uOA.w,b.w*uOB.w,t), W=mix(ca.x*uOA.w,cb.x*uOB.w,t), B=mix(ca.y,cb.y,t), H=W*mix(uH.x,uH.y,t)*(1.+f*.5), th=atan(2.*B*l.x), st=sin(th), ct=cos(th);
  vec3 o=vec3(l.x*L-l.y*W*st, B*L*(l.x*l.x-.08)+l.y*W*ct, l.z*H), m=normalize(vec3(n.x/max(L,1e-5), n.y/max(W,1e-5), n.z/max(H,1e-5))); m.xy=vec2(m.x*ct-m.y*st, m.x*st+m.y*ct);
  gP=p+qr(q,o); gN=qr(q,m); vUA=art(ca,da,l); vUB=art(cb,db,l); vLay=ivec2(da.w,db.w); vK=t; vL2=vec2(l.x+.5,l.y+.5); vBr=vec2(l.x*.2+h*7.,l.y*clamp(W*.75,.16,.9)+h2);
}`;
const FS = `uniform sampler2D uMask; uniform highp sampler2DArray uArt; uniform vec3 uPal[9]; uniform sampler2D uHi; uniform int uHiL; varying vec2 vUA, vUB, vL2, vBr; varying float vK; flat varying ivec2 vLay;
vec3 pic(vec2 u, int l){ if(l==uHiL) return texture(uHi, clamp(u,.002,.998)).rgb; return l<0 ? uPal[-l-1] : texture(uArt, vec3(clamp(u,.002,.998), float(l))).rgb; }
void cut(vec3 m){ if(vL2.x>1.01-m.b*.24 || vL2.x<m.r*.05) discard; }`;
const patch = (m, depth) => { m.onBeforeCompile = s => { Object.assign(s.uniforms, U);
  s.vertexShader = s.vertexShader.replace('void main() {', VS + '\nvoid main() { stroke(position, normal);').replace('#include <begin_vertex>', 'vec3 transformed = gP;');
  s.fragmentShader = s.fragmentShader.replace('void main() {', FS + '\nvoid main() { vec3 bm = texture2D(uMask, vBr).rgb; cut(bm);');
  if (!depth) { s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvNormalMapUv = vBr;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal = gN;');
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'vec3 k1 = pic(vUA, vLay.x), k2 = pic(vUB, vLay.y); diffuseColor.rgb = mix(k1, k2, smoothstep(.32, .68, vK)) * (.86 + .28 * bm.r);'); } }; return m; };
const paint = patch(new THREE.MeshStandardMaterial({ roughness: .4, normalMap: paintN, normalScale: new THREE.Vector2(.8, .8), side: THREE.DoubleSide }));
const depth = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), true), swarm = [], boards = [];
// холсты под мазками
for (let g = 0; g < N; g++) { const m = new THREE.MeshStandardMaterial({ roughness: .8, transparent: true }), k = U.uSz.value[g]; m.defines = { USE_UV: '' };
  m.onBeforeCompile = s => { s.uniforms.uArt = U.uArt; s.uniforms.uL = { value: g }; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform highp sampler2DArray uArt; uniform float uL; varying float vF;\nvoid main() {').replace('#include <color_fragment>', 'diffuseColor.rgb = vF > .5 ? texture(uArt, vec3(vUv, uL)).rgb * .82 : vec3(.86,.83,.77);'); s.vertexShader = s.vertexShader.replace('void main() {', 'varying float vF;\nvoid main() { vF = normal.z;'); };
  const b = new THREE.Mesh(new THREE.BoxGeometry(k.x * .93, k.y * .93, .022), m); b.receiveShadow = true; b.visible = false; b.userData.g = g; scene.add(b); boards.push(b); }

// ---------- картины одной текстурой со слоями ----------
const AS = coarse || lvl > 2 ? 640 : 1024, cv = document.createElement('canvas'); cv.width = cv.height = AS; const cx = cv.getContext('2d', { willReadFrequently: true });
async function arts(url, step) {
  const d = new Uint8Array(AS * AS * 4 * N); await Promise.all(WORKS.map(async (w, g) => { const im = new Image(); im.src = url(g); await im.decode(); cx.setTransform(1, 0, 0, -1, 0, AS); cx.drawImage(im, 0, 0, AS, AS); d.set(cx.getImageData(0, 0, AS, AS).data, g * AS * AS * 4); step?.(); }));
  const t = new THREE.DataArrayTexture(d, AS, AS, N); t.format = THREE.RGBAFormat; t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; R.initTexture(t); U.uArt.value?.dispose(); U.uArt.value = t; dirty = 3;
}

// ---------- сцена по прокрутке ----------
const ride = $('#ride'), BG = ['#ecebe7', ...WORKS.map(w => w.bg), '#ecebe7', '#15171d', '#ecebe7', '#ecebe7'].map(col), bgc = col('#fff');
// перелёты: закрутка, волнение, рывок к зрителю, кувыркание
const FLY = [[.5, .7, 2, 2], [2.8, .6, 2, 3], [.4, 1.3, 7.5, 4], [-1.2, 1, 3, 5], [-3.6, .7, 1.5, 4], [.8, 2, 5, 3], [4.6, .4, 2, 3], [.6, .6, 3, 2], [2, 1, 4, 4], [-2.4, 1.1, 3, 4]], DIR = [[1, 0], [0, 1], [-1, 0], [.7, -.7], [0, -1], [1, 0], [-.7, .7], [0, 1], [-1, 0], [1, 0]];
const target = () => { const r = ride.getBoundingClientRect(); return clamp(-r.top / (r.height - innerHeight)) * TOT; }, posOf = p => ride.offsetTop + (ride.offsetHeight - innerHeight) * p / TOT;
let ready = false, sp = 0, jw = null, t0 = 0, last = 0, clock = 0, dirty = 3, near = -1, zoom = 0, zoomed = -1, moved = -9999, resting = false; const mouse = new THREE.Vector2(), ms = new THREE.Vector2(), look = V(0, 0, 0), cp = V(0, 0, CZ), ctl = [];
const side = g => g % 2 ? -1 : 1, unit = w => Math.max(w.w, w.h) * .052;
function place(s, o, qt) {                                    // где и как стоит состояние s; возвращает толщину мазка и дрожание
  if (s >= 1 && s <= N) { const w = WORKS[s - 1], u = unit(w), k = portrait ? Math.min(1, halfW * 1.72 / (w.w * .052), halfH * .92 / (w.h * .052)) : Math.min(1, halfW * .92 / (w.w * .052)); o.set(portrait ? 0 : side(s - 1) * halfW * .42, portrait ? halfH * .3 : 0, 0, u * k); E.set(-ms.y * .1, ms.x * .16, 0); qt.copy(Q.setFromEuler(E)); return [.21, 0]; }
  if (s === ALL) { o.set(portrait ? 0 : halfW * .19, portrait ? -halfH * .06 : 0, 0, 1); E.set(-ms.y * .05, ms.x * .08, 0); qt.copy(Q.setFromEuler(E)); return [.21, 0]; }
  if (s === EYE) { const r = portrait ? Math.min(halfW * .78, halfH * .36) : 2.35; o.set(portrait ? 0 : halfW * .46, portrait ? halfH * .42 : 0, 0, r); E.set(-ms.y * .5 + (coarse ? Math.sin(clock * .5) * .2 : 0), ms.x * .75 - (portrait ? 0 : .22) + (coarse ? Math.sin(clock * .37) * .5 : 0), 0); qt.copy(Q.setFromEuler(E)); return [.3, .008]; }
  if (s === AT) { o.set(portrait ? 0 : halfW * .46, portrait ? halfH * .36 : 0, 0, portrait ? halfW * 2 : 6.2); E.set(-ms.y * .3, ms.x * .5 + Math.sin(clock * .4) * .22, 0); qt.copy(Q.setFromEuler(E)); return [.34, .02]; }
  o.set(0, 0, 0, s === SEED ? 1 : portrait ? halfW * 1.75 : Math.min(5.5, halfW * .84)); E.set(portrait ? .95 : .74 + ms.y * .06, clock * .09, portrait ? .3 : -.1 + ms.x * .05, 'ZXY'); qt.copy(Q.setFromEuler(E)); E.order = 'XYZ'; return [.34, .05];
}
function resize() { const w = innerWidth, h = $('#stick').clientHeight; portrait = w / h < .9; cam.aspect = w / h; halfH = CZ * Math.tan(cam.fov * Math.PI / 360); halfW = halfH * cam.aspect; cam.updateProjectionMatrix(); dpr = 0; setDpr(LEVELS[lvl].dpr); if (raw && glyph) gallery(); dirty = 3; }
addEventListener('resize', resize);
function frame(now) {
  requestAnimationFrame(frame); const ms0 = now - last, dt = Math.min(.05, ms0 / 1000); last = now; if (!ready) return;
  if (!jw) { const g = target(); sp += (g - sp) * (calm ? 1 : 1 - Math.exp(-dt * (coarse ? 5 : 8))); if (Math.abs(g - sp) < .0004) sp = g; }
  let a, b, t; const intro = calm ? 1 : clamp((now - t0) / 2600);
  if (jw) { const k = clamp((now - jw.t) / 1700); a = jw.a; b = jw.b; t = k; if (k >= .5 && !jw.done) { jw.done = true; stop(); scrollTo({ top: posOf(b), behavior: 'instant' }); sp = b; } if (k >= 1) { const f = jw.f; jw = null; f?.(); } }
  else { a = Math.min(TOT - 1, Math.floor(sp)); b = a + 1; t = ss(.2, .8, sp - a) * .35 + clamp((sp - a - .2) / .6) * .65; if (intro < 1 && sp < .2) { a = SEED; b = 0; t = 1 - (1 - intro) ** 2; } }
  const at = t < .5 ? a : b, still = at >= 1 && at <= ALL && (t === 0 || t === 1), live = !still || now - moved < 2200 || Math.abs(zoom - (zoomed >= 0 ? 1 : 0)) > .002 || jw;
  if (live) { if (resting) { resting = false; setDpr(LEVELS[lvl].dpr); } else tune(ms0); } else { if (resting && !dirty) return; if (!resting) { resting = true; setDpr(REST); } } if (dirty) dirty--;
  clock += dt; ms.lerp(mouse, 1 - Math.exp(-dt * 5)); U.uTime.value = clock;
  const A = place(a, U.uOA.value, U.uQA.value), B = place(b, U.uOB.value, U.uQB.value); U.uA.value = a; U.uB.value = b; U.uT.value = t; U.uH.value.set(A[0], B[0], A[1], B[1]);
  const f = a === SEED ? [1.5, .3, 1, 3] : FLY[Math.min(a, b)] ?? FLY[0], d = DIR[Math.min(a, b)] ?? DIR[0]; U.uFly.value.set(...f); U.uDir.value.set(...d);
  boards.forEach((m, g) => { const s = g + 1, on = Math.max(a === s ? 1 - ss(.0, .3, t) : 0, b === s ? ss(.72, 1, t) : 0), al = Math.max(a === ALL ? 1 - ss(0, .3, t) : 0, b === ALL ? ss(.72, 1, t) : 0), v = Math.max(on, al); m.visible = v > .004; if (!m.visible) return;
    m.material.opacity = v; m.material.depthWrite = v > .9; const first = on >= al, o = first ? (a === s ? U.uOA : U.uOB).value : (a === ALL ? U.uOA : U.uOB).value, qt = first ? (a === s ? U.uQA : U.uQB).value : (a === ALL ? U.uQA : U.uQB).value, k = cards[g]; m.quaternion.set(qt.x, qt.y, qt.z, qt.w); m.position.set(first ? 0 : k.x, first ? 0 : k.y, 0).applyQuaternion(m.quaternion).add(X.set(o.x, o.y, o.z)); m.scale.setScalar(first ? o.w : k.s); m.position.z -= .011 * m.scale.x; });
  // камера, свет, подход к картине
  zoom += ((zoomed >= 0 ? 1 : 0) - zoom) * (1 - Math.exp(-dt * 4)); const zg = zoomed >= 0 ? zoomed : lastZ, par = 1 - zoom; cp.set(ms.x * .5 * par, ms.y * .3 * par, CZ); look.set(0, 0, 0);
  if (zoom > .002 && zg >= 0) { const w = WORKS[zg], o = (a === zg + 1 ? U.uOA : U.uOB).value, sx = w.w / Math.max(w.w, w.h) * o.w, sy = w.h / Math.max(w.w, w.h) * o.w, px = o.x + ms.x * sx * .36, py = o.y + ms.y * sy * .36; cp.lerp(X.set(px, py, portrait ? 6.2 : 4.6), zoom); look.lerp(X.set(px, py, 0), zoom); }
  cam.position.copy(cp); cam.lookAt(look); sun.position.set(-5 + ms.x * 7, 6.5 + ms.y * 5, 9 - 3 * zoom); wall.material.opacity = at === EYE ? .5 : .15;
  force += ((moving && still ? 1 : 0) - force) * (1 - Math.exp(-dt * 3)); moving = now - moved < 260 && inside; U.uM.value.set(ms.x * halfW, ms.y * halfH, coarse || zoomed >= 0 || at === EYE ? 0 : force);
  bgc.copy(BG[a]).lerp(BG[b], ss(.25, .75, t)); const css = '#' + bgc.getHexString(); if (css !== lastBg) root.style.setProperty('--bg', lastBg = css);
  hud(t > .2 && t < .8 && a !== SEED ? -1 : at === SEED ? 0 : at, at); if (at === ALL) labels(at === a ? U.uOA.value : U.uOB.value);
  R.render(scene, cam);
}
let lastBg = '', force = 0, moving = false, inside = false, lastZ = -1; const X = V(0, 0, 0);
let cnt = -20, win = [], base = 0, baseL = 0, locked = q.has('q');
function tune(m) {                                            // медиана времени кадра: случайная заминка качество не роняет
  if (locked || m > 900 || cnt++ < 0) return; win.push(m); if (win.length < (m > 250 ? 6 : 40)) return; const v = win.sort((a, b) => a - b)[win.length >> 1], end = LEVELS.length - 1; win = [];
  if (v <= 21) return base = 0; if (lvl === end) { if (v > 90) { ready = false; flat(); } return; }
  if (!base) { base = v; baseL = lvl; } else if (lvl - baseL >= 3 && v > base * .87 && v < 45) { locked = true; return level(baseL); } level(lvl + 1);   // не помогло: экран сам держит 30 к/с, вернуть качество
}
function level(l) { lvl = l; const L = LEVELS[l]; setDpr(L.dpr); sun.shadow.mapSize.setScalar(L.sh); sun.shadow.map?.dispose(); sun.shadow.map = null; swarm.forEach(m => m.geometry.instanceCount = NS / 4 * L.n | 0); cnt = -8; win = []; dirty = 3; }
addEventListener('pointermove', e => { mouse.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); moved = performance.now(); inside = e.target.id === 'c'; });

// ---------- надписи ----------
const st = [...document.querySelectorAll('.st[data-s]')], cap = $('#cap'), title = $('#title'), lab = $('#labels'); lab.innerHTML = WORKS.map((w, i) => `<button data-go="${i + 1}"><span>${w.t}</span></button>`).join('');
function hud(s, at) {
  const k = s * 100 + at; if (k === near) return; near = k; const w = s >= 1 && s <= N ? WORKS[s - 1] : null; st.forEach(e => e.classList.toggle('on', e.dataset.s === (w ? 'w' : String(s)))); root.style.setProperty('--ink', at === EYE ? '#ece9e2' : '#16181d'); body.dataset.at = at;
  if (w) { title.firstChild.innerHTML = w.t.replace(/ (?=\S+$)/, '<br>').replace('не<br>спит', 'не спит').replace('Город не', 'Город<br>не').replace('Дорога на<br>', 'Дорога<br>на '); cap.firstChild.innerHTML = `${w.m}<br>${size(w)}, ${w.y}`; for (const e of [title, cap]) e.classList.toggle('r', side(s - 1) < 0); }
}
function labels(o) { [...lab.children].forEach((b, g) => { const k = cards[g], px = innerWidth / 2 / halfW; X.set(k.x, k.y, 0).applyQuaternion(Q.set(U.uQA.value.x, U.uQA.value.y, U.uQA.value.z, U.uQA.value.w)); X.set(k.x + o.x, k.y + o.y - k.h / 2, 0).project(cam); b.style.transform = `translate(${(X.x + 1) / 2 * innerWidth}px,${(1 - X.y) / 2 * $('#stick').clientHeight}px)`; b.style.setProperty('--w', k.w * px + 'px'); b.style.setProperty('--h', k.h * px + 'px'); }); }
function go(p) { leave(); const c = jw ? jw.b : Math.round(sp); if (c === p) return glide(posOf(p)); if (calm) return glide(posOf(p)); stop(); jw = { a: c, b: p, t: performance.now(), done: false }; }
let hi; function detail(g) {                                     // крупный план: картина вдвое подробнее, грузится только здесь
  if (navigator.connection?.saveData || U.uHiL.value === g) return; tl.load(`works/l/0${g + 1}.webp`, t => { if (zoomed !== g) return t.dispose(); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; R.initTexture(t); hi?.dispose(); hi = U.uHi.value = t; U.uHiL.value = g; dirty = 3; });
}
const step = g => { zoomed = lastZ = g; detail(g); body.classList.add('zoom'); $('#back').classList.add('on'); $('#back button').focus({ preventScroll: true }); }, leave = () => { if (zoomed < 0) return; zoomed = -1; body.classList.remove('zoom'); $('#back').classList.remove('on'); $('#near').focus({ preventScroll: true }); };
$('#near').onclick = () => step(Math.round(sp) - 1); $('#back button').onclick = leave; addEventListener('keydown', e => e.key === 'Escape' && leave());
addEventListener('scroll', () => { if (zoomed >= 0 && Math.abs(target() - zoomed - 1) > .15) leave(); }, { passive: true });
document.addEventListener('click', e => { const o = e.target.closest('[data-go]'); if (!o || body.classList.contains('flat')) return; e.preventDefault(); go(+o.dataset.go); });

// ---------- загрузка ----------
function thin(g) {                                            // для теней хватает сетки вдвое реже: 22×10 → 11×5, индексы дописаны в конец
  const uv = g.attributes.uv, at = {}, low = []; for (let i = 0; i < uv.count; i++) at[Math.round(uv.getX(i) * 22) + '_' + Math.round(uv.getY(i) * 10)] = i;
  for (let i = 0; i < 22; i += 2) for (let j = 0; j < 10; j += 2) { const a = at[i + '_' + j], b = at[i + 2 + '_' + j], c = at[i + 2 + '_' + (j + 2)], d = at[i + '_' + (j + 2)]; low.push(a, b, c, a, c, d); }
  return { full: g.index.count, low };
}
let done = 0; const tick = () => $('#pre i').style.setProperty('--p', ++done / (N + 2));
Promise.all([new GLTFLoader().loadAsync('model/stroke.glb').then(g => (tick(), g)), fetch('model/strokes.bin').then(r => r.arrayBuffer()).then(b => (tick(), raw = new Int16Array(b))), document.fonts.load('500 100px JostX', '@'), arts(small, tick)]).then(async ([g]) => {
  glyph = readGlyph(); resize(); build();
  g.scene.traverse(o => { if (!o.isMesh) return; const k = swarm.length, G = new THREE.InstancedBufferGeometry(), { full, low } = thin(o.geometry); G.index = new THREE.BufferAttribute(new Uint16Array([...o.geometry.index.array, ...low]), 1); for (const n of ['position', 'normal', 'uv']) G.setAttribute(n, o.geometry.attributes[n]); G.setAttribute('aI', new THREE.InstancedBufferAttribute(Float32Array.from({ length: NS / 4 }, (_, i) => i * 4 + k), 1)); G.instanceCount = NS / 4 * LEVELS[lvl].n | 0; const m = new THREE.Mesh(G, paint); m.customDepthMaterial = depth; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.onBeforeShadow = () => G.setDrawRange(full, low.length); m.onAfterShadow = () => G.setDrawRange(0, full); G.setDrawRange(0, full); scene.add(m); swarm.push(m); });
  sun.shadow.mapSize.setScalar(LEVELS[lvl].sh); cam.position.z = CZ; await R.compileAsync(scene, cam); sp = target(); ready = true; t0 = performance.now(); $('#pre').classList.add('off'); body.classList.add('go');
  if (AS === 1024 && !navigator.connection?.saveData) setTimeout(() => arts(i => WORKS[i].img).catch(() => {}), 3200);
}).catch(e => { console.error(e); flat(); });
requestAnimationFrame(frame);
window.__dbg = () => ({ ready, sp, lvl, dpr, resting, calls: R.info.render.calls, tris: R.info.render.triangles });
window.__bench = (n = 20) => { const g = R.getContext(), b = new Uint8Array(4), f = () => g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, b); R.render(scene, cam); f(); const t = performance.now(); for (let i = 0; i < n; i++) R.render(scene, cam); f(); return (performance.now() - t) / n; };
