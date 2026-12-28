// «Идите за кистью»: мазок, кисть и холст из Blender (tools/world.py), прокрутка ведёт кисть.
import * as THREE from './js/three.module.min.js';
import { GLTFLoader } from './js/loaders/GLTFLoader.js';
import { MeshoptDecoder } from './js/loaders/meshopt_decoder.module.js';
import { WORKS } from './works.js';
import { calm } from './page.js';
import { glide, stop } from './smooth.js';
import { makeStudio } from './studio.js';

const $ = s => document.querySelector(s);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ss = (a, b, t) => { t = clamp((t - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const D = 16, N = WORKS.length, V = (x, y, z) => new THREE.Vector3(x, y, z);
const HERO = { wall: '#d9d5cd', ink: '#17181f', paint: ['#1c3480', '#0b1640', '#c9a35c'] };
const coarse = matchMedia('(pointer:coarse)').matches;

const canvas = $('#c'), ride = $('#ride');
const flat = () => { document.body.classList.add('flat'); document.documentElement.style.setProperty('--ink', HERO.ink); $('#pre').classList.add('off'); };
let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { flat(); throw e; }   // нет WebGL — обычная страница
// Уровни: на ходу разрешение подстраивается под устройство, на остановке кадр всегда рисуется в полном (REST).
// Первые три уровня — всегда полное разрешение: в движении картинка та же, что в покое. Экономим сначала на тенях и лаке.
const REST = Math.min(devicePixelRatio, 2), LEVELS = [{ dpr: REST, sh: 2048, coat: 1, each: 1 }, { dpr: REST, sh: 2048, coat: 1, each: 2 }, { dpr: REST, sh: 1024, coat: 0, each: 2 }, { dpr: 1.3, sh: 1024, coat: 0, each: 2 }, { dpr: .9, sh: 1024, coat: 0, each: 2 }, { dpr: .5, sh: 512, coat: 0, each: 3 }];
const q = new URLSearchParams(location.search);
let lvl = q.has('q') ? +q.get('q') : +((navigator.deviceMemory ?? 8) <= 4 || (navigator.hardwareConcurrency ?? 8) <= 4), dprNow = 0;
{ const g = renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); if (!q.has('q') && x && /swiftshader|llvmpipe|basic render/i.test(g.getParameter(x.UNMASKED_RENDERER_WEBGL))) lvl = 5; }   // видеокарты нет
const setDpr = v => { v = Math.min(v, devicePixelRatio); if (v !== dprNow) { dprNow = v; renderer.setPixelRatio(v); renderer.setSize(innerWidth, canvas.clientHeight || innerHeight, false); } };
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, .5, 1800);
let portrait = false, still = 0;
function resize() {
  const w = innerWidth, h = canvas.clientHeight || innerHeight; portrait = w / h < .9;
  dprNow = 0; setDpr(LEVELS[lvl].dpr); still = 0;
  camera.aspect = w / h; camera.fov = portrait ? 50 : 38; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// студийный свет: софтбоксы дают блики на масле
{
  const e = new THREE.Scene(), box = (x, y, z, w, h, d, c, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) })); m.position.set(x, y, z); e.add(m); };
  e.background = new THREE.Color('#8d93a3');
  box(0, 9, 2, 12, .1, 5, '#fff', 9); box(-9, 3, 4, .1, 7, 3, '#fff3e0', 11); box(9, 1, 5, .1, 9, 1.2, '#dfe9ff', 12); box(2, 4, 11, 7, 1, .1, '#fff', 7); box(0, -9, 0, 20, .1, 20, '#5a5f70', 1);
  const g = new THREE.PMREMGenerator(renderer); scene.environment = g.fromScene(e, .02).texture; scene.environmentIntensity = .62;
}
const sun = new THREE.DirectionalLight('#fff4e6', 2.5); sun.castShadow = true; sun.shadow.mapSize.setScalar(LEVELS[lvl].sh); sun.shadow.radius = 5; sun.shadow.bias = -.0006; sun.shadow.normalBias = .04;
scene.add(sun, sun.target);
const rake = new THREE.PointLight('#ffe9c8', 0, 0, 1.4); rake.visible = false; scene.add(rake);      // боковой свет в режиме «Рассмотреть»

const mgr = new THREE.LoadingManager(); const tl = new THREE.TextureLoader(mgr);
mgr.onProgress = (_, a, b) => { $('#pre i').style.transform = `scaleX(${a / b})`; };
const tex = (u, srgb, rep) => { const t = tl.load(u); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = THREE.RepeatWrapping; return t; };

// ---------- краска ----------
const keys = [HERO, ...WORKS, WORKS[N - 1]], col = c => new THREE.Color(c);
const U = {
  uA: { value: keys.map(k => col(k.paint[0])) }, uB: { value: keys.map(k => col(k.paint[1])) }, uC: { value: keys.map(k => col(k.paint[2])) },
  uMask: { value: tex('model/paint_m.webp', false, true) }, uHead: { value: -15 }, uHair: { value: -15 }, uM: { value: V(0, 0, -99) }, uP: { value: 0 }, uT: { value: 0 },
};
const K = keys.length;
const HEAD = `varying float vS; varying float vV; uniform sampler2D uMask; uniform float uHead; uniform float uHair; uniform vec3 uA[${K}]; uniform vec3 uB[${K}]; uniform vec3 uC[${K}];
vec3 paintAt(float s, vec3 m){ float t=clamp(s/${D}.+1.+(m.r-.5)*.55,0.,${K - 1}.-.001); int i=int(t); float f=smoothstep(.32,.68,fract(t));
  vec3 a=mix(uA[i],uA[i+1],f), b=mix(uB[i],uB[i+1],f), c=mix(uC[i],uC[i+1],f);
  a=mix(a,b,smoothstep(.62,.74,m.r)); return mix(a,c,smoothstep(.80,.87,m.g)); }
vec3 msk(){ return texture2D(uMask, vec2(vS/23., vV)).rgb; }
void cut(vec3 m){ if(vS > uHead - m.b*1.5 || vS < -14.6 + m.b*2.6 || vS > 123.4 - m.b*3.) discard; }`;
const VERT = s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying float vS; varying float vV; uniform vec3 uM; uniform float uP; uniform float uT;`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>\nvS=uv.x; vV=uv.y; { vec2 d=position.xy-uM.xy; float g=exp(-dot(d,d)*.55); transformed.z-=g*uP*.9; transformed.xy+=d*g*uP*.22; transformed.y+=sin(uv.x*.7+uT*.6)*.05; }`);
};
const paintN = tex('model/paint_n.webp', false, true); paintN.repeat.set(1 / 9, 1);
const mkPaint = (Mat, o) => { const paint = new Mat({ ...o, normalMap: paintN, normalScale: new THREE.Vector2(.85, .85), side: THREE.DoubleSide });
paint.onBeforeCompile = s => { Object.assign(s.uniforms, U); VERT(s);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <color_fragment>', 'vec3 pm=msk(); cut(pm); diffuseColor.rgb=paintAt(vS,pm);'); };
return paint; };
const fullPaint = mkPaint(THREE.MeshPhysicalMaterial, { roughness: .42, clearcoat: .55, clearcoatRoughness: .22 }); let litePaint;
const paintFor = () => LEVELS[lvl].coat ? fullPaint : litePaint ??= mkPaint(THREE.MeshStandardMaterial, { roughness: .34 });
const paintDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
paintDepth.onBeforeCompile = s => { Object.assign(s.uniforms, U); VERT(s);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('void main() {', 'void main() { cut(msk());'); };
const hair = new THREE.MeshStandardMaterial({ roughness: .5 });
hair.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.uniforms.uHS = U.uHead;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vS; varying float vV; varying vec2 vH;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvH=uv; vS=0.; vV=.5-position.x/2.5;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vH;\n' + HEAD)
    .replace('#include <color_fragment>', `vec3 hm=texture2D(uMask,vec2(uHair/23.,vV)).rgb; diffuseColor.rgb=mix(vec3(.62,.36,.13)*(.55+.6*vH.x), paintAt(uHair,hm), smoothstep(.34,.52,vH.y+(vH.x-.5)*.25));`); };

// ---------- стена-холст ----------
const weave = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#777'; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const o = (x + y) % 2, l = 120 + Math.random() * 90; g.fillStyle = `rgb(${l},${l},${l})`; o ? g.fillRect(x * 8, y * 8 + 1, 8, 6) : g.fillRect(x * 8 + 1, y * 8, 6, 8); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1680, 520); t.anisotropy = 8; return t; })();
const wallMat = new THREE.MeshLambertMaterial({ bumpMap: weave, bumpScale: 1.1 }), wc = new THREE.Color(), AMB = new THREE.Color(.437, .456, .498);   // рассеянный свет подогнан по пикселям к полной версии с отражениями
const wall = new THREE.Mesh(new THREE.PlaneGeometry(1680, 520), wallMat); wall.position.set(500, 0, -4.6); wall.receiveShadow = true; scene.add(wall);

// слова прямо на стене: мазок ложится поверх них
const words = [];
const FACE = getComputedStyle(document.documentElement).getPropertyValue('--display').trim();
function word(lines, x, y, width, ink, alpha = 1) {      // width — ширина слова на стене
  const c = document.createElement('canvas'), g = c.getContext('2d'), F = 'px ' + FACE, px = 260; g.font = px + F;
  const w = Math.max(...lines.map(l => g.measureText(l).width)), size = width / w * px; c.width = Math.ceil(w + 40); c.height = Math.ceil(px * 1.5 * lines.length);
  g.font = px + F; g.fillStyle = ink; g.textBaseline = 'alphabetic'; lines.forEach((l, i) => g.fillText(l, 20, px * 1.05 + i * px));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size * c.width / px, size * c.height / px), new THREE.MeshLambertMaterial({ map: t, transparent: true, opacity: alpha, depthWrite: false, emissive: col(ink).multiply(AMB) }));
  m.position.set(x, y, -4.55); m.receiveShadow = true; scene.add(m); words.push(m); return m;
}

// ---------- сборка ----------
const brush = new THREE.Group(), paintings = [], chunks = []; let path, unitGeo, ready = false;
function splitStroke(g) {                                     // общие вершины, свой индекс у каждого куска по 8 единиц пути
  const ix = g.index.array, uv = g.attributes.uv, P = g.attributes.position, B = [];
  for (let i = 0; i < ix.length; i += 3) (B[Math.max(0, Math.floor((uv.getX(ix[i]) + 16) / 8))] ??= []).push(ix[i], ix[i + 1], ix[i + 2]);
  B.forEach((a, k) => { const c = new THREE.BufferGeometry(); for (const n in g.attributes) c.setAttribute(n, g.attributes[n]); c.setIndex(new THREE.BufferAttribute(new Uint32Array(a), 1));
    const b = new THREE.Box3(), v = V(0, 0, 0); for (const i of a) b.expandByPoint(v.fromBufferAttribute(P, i)); c.boundingBox = b; c.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); c.boundingSphere.radius += 1.2;
    const m = new THREE.Mesh(c, paintFor()); m.customDepthMaterial = paintDepth; m.castShadow = m.receiveShadow = true; m.userData.s = k * 8 - 16; scene.add(m); chunks.push(m); });
}
const at = (s, out) => { const f = clamp((s - path.s0) / path.ds, 0, path.p.length - 1.001), i = f | 0, t = f - i, a = path.p[i], b = path.p[i + 1]; for (let k = 0; k < 9; k++) out[k] = lerp(a[k], b[k], t); return out; };
Promise.all([new GLTFLoader(mgr).setMeshoptDecoder(MeshoptDecoder).loadAsync('model/world.glb'), fetch('model/path.json').then(r => r.json()), document.fonts.load('100px ' + FACE, 'Виден')]).then(([g, p]) => {
  path = p; const M = { metal: new THREE.MeshStandardMaterial({ color: '#d2ab66', metalness: 1, roughness: .2 }), lacquer: new THREE.MeshPhysicalMaterial({ color: '#0f0e10', roughness: .3, clearcoat: 1, clearcoatRoughness: .06 }), raw: new THREE.MeshStandardMaterial({ color: '#e6c08d', roughness: .7 }), hair };
  let unit; const list = []; g.scene.traverse(o => o.isMesh && list.push(o));
  for (const o of list) { o.castShadow = true;
    if (o.name === 'stroke') splitStroke(o.geometry);
    else if (o.name === 'canvas') unit = o; else { o.material = M[o.material.name]; o.receiveShadow = true; brush.add(o); } }
  scene.add(brush);
  // грани холста: перёд — картина, остальное — грунтованный лён; по одному вызову на материал
  const geo = unit.geometry; { const n = geo.attributes.normal, a = [...geo.index.array], f = [], o = []; for (let i = 0; i < a.length; i += 3) (n.getZ(a[i]) > .01 ? f : o).push(a[i], a[i + 1], a[i + 2]); geo.setIndex([...o, ...f]); geo.clearGroups(); geo.addGroup(0, o.length, 0); geo.addGroup(o.length, f.length, 1); }
  unitGeo = geo; const side = new THREE.MeshStandardMaterial({ color: '#e9e2d4', roughness: .9 });
  WORKS.forEach((w, i) => { const t = tex(w.img.replace('works/', 'works/s/'), true); t.flipY = false; pics[i] = { t, got: 0 }; const k = .0345;
    const m = new THREE.Mesh(geo, [side, new THREE.MeshPhysicalMaterial({ map: t, bumpMap: t, bumpScale: 2.2, roughness: .55, clearcoat: .25, clearcoatRoughness: .3, envMapIntensity: .8 })]);
    m.scale.set(w.w * k, w.h * k, .16); m.position.set(i * D, 0, 1.3); m.castShadow = true; m.userData.i = i; scene.add(m); paintings.push(m);
  });
  if (portrait) { word(['Виден'], -8, 5.3, 7.4, HERO.ink); word(['каждый мазок'], -8.1, -4.8, 7.6, HERO.ink); }
  else { word(['Виден'], -12.4, 3.15, 9.2, HERO.ink); word(['каждый мазок'], -5.5, -4.1, 14.6, HERO.ink); }
  camera.position.copy(cam); return Promise.all([sharpen(0, !slim), renderer.compileAsync(scene, camera)]);
}).then(() => { ready = true; $('#pre').classList.add('off'); document.body.classList.add('go'); t0 = performance.now(); feed();
  new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('model/studio.glb').then(g => { st.build(g, unitGeo, paintings.map(m => m.material), pics[2].t); still = 0; const c = camera.clone(); return renderer.compileAsync(st.R, c).then(() => renderer.compileAsync(st.L, c)).then(() => renderer.compileAsync(st.ov, c)); }).catch(console.error);
  setTimeout(() => { rake.visible = true; renderer.compileAsync(scene, camera); rake.visible = false; }, 4500);       // шейдеры «Рассмотреть» заранее
}).catch(e => { console.error(e); flat(); });

// картины: сразу крошечная версия, затем средняя или полная, по одной и ближние первыми
const pics = [], bmp = new THREE.ImageBitmapLoader().setOptions({ colorSpaceConversion: 'none' }), slim = coarse || lvl > 2 || navigator.connection?.saveData; let busy = false;
let big = -1;                                               // крупный план: works/l вдвое подробнее, в памяти держим одну такую
async function sharpen(i, full, xl) {
  const p = pics[i], want = xl ? 3 : full ? 2 : 1; if (!p || p.got >= want) return; p.got = want;
  try { const b = await bmp.loadAsync(want === 2 ? WORKS[i].img : WORKS[i].img.replace('works/', xl ? 'works/l/' : 'works/m/')); if (p.got !== want) return; p.t.dispose(); p.t.image = b; p.t.needsUpdate = true; renderer.initTexture(p.t); still = 0; if (xl) { const o = big; big = i; if (o >= 0 && o !== i) { pics[o].got = 1; sharpen(o, true); } } } catch { p.got = xl ? 2 : 0; }
}
async function feed() { if (busy) return; busy = true; for (;;) { const c = clamp(Math.round(sp) - 1, 0, N - 1), i = pics.map((p, k) => [p.got ? 99 : Math.abs(k - c), k]).sort((a, b) => a[0] - b[0])[0]; if (i[0] === 99) break; await sharpen(i[1], !slim); await new Promise(r => setTimeout(r, 60)); } busy = false; }

// ---------- маршрут ----------
let t0 = 0, sp = 0, open = -1, openK = 0;
const STOP = p => p <= 0 ? -8 : (p - 1) * D;                       // p: 0 — обложка, 1…N — картины, N+1 — общий план
const cw = [HERO, ...WORKS, HERO].map(k => ({ w: col(k.wall), i: k.ink }));
const cam = V(-8, 0, 13), look = V(-8, 0, 0), tp = V(0, 0, 0), tl_ = V(0, 0, 0), a9 = new Array(9);
const mouse = new THREE.Vector2(0, 0), ms = new THREE.Vector2(0, 0), ray = new THREE.Raycaster(); let force = 0, over = -1;
// Прокрутка в «единицах»: 0…8 выставка, дальше ящик (9…12) и слои (13…16); между ними кисть закрашивает экран.
const TOT = 16.4, W1 = 8.2, W2 = 12.1, WL = .9, RACK = 9.05, RSTEP = .5, LAY = 12.95, LSTEP = .36;
const target = () => { const r = ride.getBoundingClientRect(); return clamp(-r.top / (r.height - innerHeight)) * TOT; };
const posOf = p => ride.offsetTop + (ride.offsetHeight - innerHeight) * p / TOT;
const st = makeStudio({ renderer, env: scene.environment, works: WORKS, tex, U, HEAD, weave, paintN });
const cam2 = new THREE.PerspectiveCamera(38, 1, .5, 200); let jw = null, act = 0, drawn = [scene, camera], overR = -1, rackI = -1, layI = -1;
const land = () => { jw.done = true; stop(); scrollTo({ top: posOf(jw.p), behavior: 'instant' }); sp = jw.p; };
const wait = (p, then) => { let n = 0; const id = setInterval(() => { if (Math.abs(target() - p) < .02) { clearInterval(id); then(); } else if (++n > 60) clearInterval(id); }, 60); };
function jump(p, then) {                                      // дальний переход под мазком кисти
  const below = ride.getBoundingClientRect().bottom < innerHeight * .4; if (calm || (!below && Math.abs(target() - p) < 1.3)) { goTo(p); if (then) wait(p, then); return; }
  jw = { t: performance.now(), p, then, done: false, s: STOP(clamp(Math.round(p), 1, N)) }; still = 0; if (below) { jw.t -= 640; land(); }
}
function wiping(now) {
  if (jw) { const a = (now - jw.t) / 1280; if (a >= .5 && !jw.done) land(); U.uHair.value = jw.s; if (a < 1) return a; const f = jw.then; jw = null; f?.(); return -1; }
  if (sp > W1 && sp < W1 + WL) { U.uHair.value = 124; return (sp - W1) / WL; } if (sp > W2 && sp < W2 + WL) { U.uHair.value = 33; return (sp - W2) / WL; }
  return -1;
}
const ink = c => document.documentElement.style.setProperty('--ink', c);
function after(dt) {                                          // ящик и слои
  cam2.aspect = camera.aspect; cam2.fov = camera.fov; cam2.updateProjectionMatrix(); let sc;
  if (act === 1) { const a = clamp((sp - RACK) / RSTEP, 0, N - 1), i = Math.floor(a), f = i + ss(.22, .78, a - i), near = Math.round(f); sc = st.rack(f, ss(W1 + WL * .5, RACK + .1, sp), overR, cam2, portrait, ms, dt);
    if (near !== rackI) { rackI = near; rackHud(near); } ink(WORKS[near].ink);
    if (!coarse) { ray.setFromCamera(mouse, cam2); const h = inside && ray.intersectObjects(st.canv)[0]; overR = h ? h.object.userData.i : -1; canvas.style.cursor = overR >= 0 ? 'pointer' : ''; } }
  else { const u = clamp((sp - LAY) / LSTEP + .75, 0, 7), z = ss(LAY + 2.42, LAY + 3.1, sp), n = clamp(Math.ceil(u - .45) - 1, 0, 6); sc = st.layers(u, z, cam2, portrait, ms, dt); if (n !== layI) { layI = n; layHud(n); } ink('#13232d'); canvas.style.cursor = ''; }
  renderer.shadowMap.needsUpdate = true; renderer.render(sc, cam2); drawn = [sc, cam2];
}
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), T = new THREE.Vector3(), Nn = new THREE.Vector3(), mat = new THREE.Matrix4();
let last = 0, shown = -2;
function frame(now) {
  requestAnimationFrame(frame);
  const raw = now - last, dt = Math.min(.05, raw / 1000); last = now;
  const rb = ride.getBoundingClientRect().bottom; if (!ready || rb < -20) return;
  // покой: на слабых устройствах — один чёткий кадр и пауза до следующего движения
  const busyNow = Math.abs(target() - sp) > .0008 || now - t0 < 4200 || now - moved < 900 || Math.abs((open >= 0 ? 1 : 0) - openK) > .004 || jw;
  if (busyNow) { if (still) { still = 0; setDpr(LEVELS[lvl].dpr); } else tune(raw); }
  else { if (still === 2) return; if (lvl > 0 || calm) { still = 2; setDpr(REST); } else if (!still) { still = 1; setDpr(REST); } }
  clock += dt; tick++;
  if (!jw || jw.done) sp += (target() - sp) * (calm ? 1 : 1 - Math.exp(-dt * (coarse ? 4.5 : 8)));
  const wp = wiping(now), was = act; act = sp < W1 + WL / 2 ? 0 : sp < W2 + WL / 2 ? 1 : 2; if (act !== was) shown = rackI = layI = -2; document.body.classList.toggle('wiping', (wp >= 0 && wp < .93) || (sp > W1 - .1 && sp < W1) || (sp > W2 - .035 && sp < W2));
  if (act) { ms.lerp(mouse, 1 - Math.exp(-dt * 5)); after(dt); if (wp >= 0) st.wipe(wp, brush, scene, camera.aspect); return; }
  const rp = Math.min(sp, N + 1 - 1e-5), i = Math.min(N, Math.floor(rp)), e = ss(.14, .9, rp - i), b = Math.sin(Math.PI * e), fin = i === N ? e : 0;
  const s = lerp(STOP(i), i === N ? STOP(i) + 8 : STOP(i + 1), e), hero = i === 0 ? 1 - e : 0;
  // кисть
  const intro = calm ? 1 : 1 - Math.pow(1 - clamp((now - t0 - 250) / 3400), 3);
  const lead = lerp(7.6, 4.4, b), head = hero > 0 ? lerp(-14.8, lerp(-1.2, STOP(1) + 7.6, ss(0, 1, e)), Math.max(intro, 1 - hero)) : lerp(s + lead, 124, ss(.0, .7, fin));
  U.uHead.value = head; if (wp < 0) U.uHair.value = head; U.uT.value = clock;
  at(head - .95, a9); T.set(a9[3], a9[4], a9[5]); Nn.set(a9[6], a9[7], a9[8]);
  X.crossVectors(Nn, T).normalize(); Y.copy(T).multiplyScalar(.86).addScaledVector(Nn, .5).normalize(); Z.crossVectors(X, Y);
  brush.quaternion.slerp(new THREE.Quaternion().setFromRotationMatrix(mat.makeBasis(X, Y, Z)), calm ? 1 : 1 - Math.exp(-dt * 14));
  brush.position.set(a9[0], a9[1], a9[2]).addScaledVector(Nn, -.46 + 5 * ss(.55, 1, fin)).addScaledVector(T, 9 * ss(.55, 1, fin));
  brush.position.y += Math.sin(U.uT.value * .6 + head * .7) * .05;
  // камера: у картины — фронтально, между — отлёт или пролёт вплотную
  const far = i % 2 === 0, dx = portrait ? 0 : 1.75, sz = k => portrait ? Math.max(9.6, 1.3 + WORKS[clamp(k - 1, 0, N - 1)].w * .0345 * 1.14 / (2 * Math.tan(camera.fov * Math.PI / 360) * camera.aspect)) : 8.9, stopZ = lerp(sz(i), sz(i + 1), e);
  const heroZ = portrait ? 15.5 : 12.4;
  tp.set(s + lerp(dx, 0, hero) + (far ? 0 : -2.6 * b), lerp(portrait ? -.95 : 0, 0, hero) + (far ? .7 : -.9) * b, lerp(stopZ, heroZ, hero) + (far ? 4.6 : -.6) * b);
  tl_.set(s + lerp(dx, 0, hero) + (far ? 1.2 : 2.6) * b, lerp(portrait ? -.95 : 0, 0, hero), 0);
  if (fin) { const k = ss(0, 1, fin); portrait ? tp.lerp(V(-20, 12, 36), k) : tp.lerp(V(-9, 13, 40), k); tl_.lerp(portrait ? V(26, -4.5, 0) : V(29, -5, 0), k); }
  // на обложке первая картина стоит за правым краем при любой ширине экрана и въезжает с прокруткой
  paintings[0].position.x = hero * Math.max(0, heroZ * Math.tan(camera.fov * Math.PI / 360) * camera.aspect - 8 + paintings[0].scale.x / 2 + 1.2);
  ms.lerp(mouse, 1 - Math.exp(-dt * 5));
  // режим «Рассмотреть»
  openK += ((open >= 0 ? 1 : 0) - openK) * (1 - Math.exp(-dt * 5)); const o = open >= 0 ? open : shownOpen;
  if (openK > .002 && o >= 0) { const w = paintings[o], k = openK, hf = Math.tan(camera.fov * Math.PI / 360), asp = camera.aspect, h = w.scale.y, wd = w.scale.x;
    const z = portrait ? Math.max(wd * 1.12 / (2 * hf * asp), h * 1.9 / (2 * hf)) : Math.max(h * 1.16 / (2 * hf), wd * 1.8 / (2 * hf * asp)); const ox = portrait ? 0 : z * hf * asp * .3, oy = portrait ? -z * hf * .36 : 0;
    tp.lerp(V(w.position.x + ox, oy, w.position.z + z), k); tl_.lerp(V(w.position.x + ox, oy, 0), k);
    ray.setFromCamera(ms, camera); const d = (w.position.z + .8 - ray.ray.origin.z) / ray.ray.direction.z; rake.position.copy(ray.ray.origin).addScaledVector(ray.ray.direction, d); }
  rake.intensity = 13 * openK; sun.intensity = lerp(2.5, .35, openK); scene.environmentIntensity = lerp(.62, .2, openK);
  const par = (1 - openK) * (1 + fin * 4);
  camera.position.copy(tp).add(X.set(ms.x * .55 * par, ms.y * .35 * par, 0)); camera.lookAt(tl_);
  // свет едет за камерой
  const ext = lerp(15, 80, fin); sun.target.position.set(lerp(s + 2, 54, fin), 0, 0); sun.position.copy(sun.target.position).add(X.set(-7, 11, 13).multiplyScalar(lerp(1, 5, fin)));
  chunks.forEach(c => c.visible = c.userData.s < head + 1);
  renderer.shadowMap.needsUpdate = still > 0 || tick % LEVELS[lvl].each === 0; rake.visible = openK > .004;
  const sc = sun.shadow.camera; if (Math.abs(sc.right - ext) > .2) { sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.far = 200; sc.updateProjectionMatrix(); }
  // цвет стены и текста
  wc.copy(cw[i].w).lerp(cw[i + 1].w, ss(.3, .7, rp - i));
  { const m = Math.min(wc.r, wc.g, wc.b), o = m < .04 ? Math.sqrt(m / 6.25) - m : .04; X.set(wc.r + o, wc.g + o, wc.b + o).divideScalar(1.044); }     // обратный ход тонмаппинга, иначе тёмные стены чернеют
  wallMat.color.setRGB(X.x, X.y, X.z).multiplyScalar(.935); wallMat.emissive.setRGB(X.x, X.y, X.z).multiply(AMB); wallMat.emissiveIntensity = lerp(1, .32, openK); scene.background = wc;
  const near = Math.round(rp - i > .5 ? i + 1 : i); if (near !== shown) { shown = near; hud(near); }
  ink(cw[near].i); document.body.classList.toggle('moving', (b > .1 && !fin) || (fin > .03 && near <= N));
  // краска расступается под курсором
  force += ((moving ? 1 : 0) - force) * (1 - Math.exp(-dt * (moving ? 6 : 1.6))); moving *= .9; if (moving < .05) moving = 0; U.uP.value = force * (1 - openK);
  if (!coarse) { ray.setFromCamera(ms, camera); const d = -ray.ray.origin.z / ray.ray.direction.z; U.uM.value.copy(ray.ray.origin).addScaledVector(ray.ray.direction, d);
    if (open < 0) { ray.setFromCamera(mouse, camera); const h = ray.intersectObjects(paintings)[0]; over = h && inside ? h.object.userData.i : -1; canvas.style.cursor = over >= 0 ? 'zoom-in' : ''; } }
  paintings.forEach((m, k) => { m.rotation.y = lerp(m.rotation.y, over === k ? ms.x * .25 : 0, .08); m.rotation.x = lerp(m.rotation.x, over === k ? -ms.y * .18 : 0, .08); });
  renderer.render(scene, camera); drawn = [scene, camera]; if (wp >= 0) st.wipe(wp, brush, scene, camera.aspect);
}
let moving = 0, inside = false, shownOpen = -1, moved = 0, clock = 0, tick = 0;
// Подстройка: медиана времени кадра за окно, случайная заминка качество не роняет. Если снижение не помогло (экран сам держит 30 к/с, экономия энергии) — вернуть качество.
let acc = 0, cnt = 0, win = [], base = 0, baseL = 0, locked = q.has('q');
function setLevel(l) { lvl = l; const L = LEVELS[l]; setDpr(L.dpr); if (sun.shadow.mapSize.x !== L.sh) { sun.shadow.mapSize.setScalar(L.sh); sun.shadow.map?.dispose(); sun.shadow.map = null; } const m = paintFor(); chunks.forEach(c => c.material = m); cnt = -6; acc = 0; win = []; }
function tune(ms) {
  if (locked || ms > 1500) return; if (cnt++ < 0) return; acc += ms; win.push(ms); if (cnt < (acc > 1500 ? 5 : 36)) return; const avg = win.sort((a, b) => a - b)[win.length >> 1]; acc = cnt = 0; win = [];
  if (base && lvl > baseL) { if (avg < base * .85) base = 0; else if (lvl - baseL >= 4 && avg < 45) { const b = baseL; base = 0; locked = true; return setLevel(b); } }
  if (avg > 21 && lvl < LEVELS.length - 1) { if (!base) { base = avg; baseL = lvl; } setLevel(lvl + 1); }
}
addEventListener('pointermove', e => { mouse.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); moving = 1; moved = performance.now(); inside = e.target === canvas; });
requestAnimationFrame(frame);

// ---------- подписи ----------
const cap = $('#cap'), dabs = $('#dabs'), size = w => `${w.w} × ${w.h} см`;
WORKS.forEach((w, i) => { const b = document.createElement('button'); b.style.setProperty('--a', w.paint[0]); b.style.setProperty('--b', w.paint[1]); b.setAttribute('aria-label', w.t); b.onclick = () => goTo(i + 1); dabs.append(b); });
const goTo = p => glide(posOf(p));
// ящик: список картин
const list = $('#rlist'); list.innerHTML = WORKS.map((w, i) => `<li><button data-rack="${i}">${w.t}</button></li>`).join('');
function rackHud(i) { document.body.dataset.stage = 'rack'; const w = WORKS[i]; [...list.children].forEach((l, k) => l.firstChild.setAttribute('aria-current', k === i)); $('#rt').textContent = w.t; $('#rm').textContent = `${w.m}, ${size(w)}, ${w.y}`; $('#ro').dataset.open = i; }
const LAYERS = [['Подрамник', 'Сосновые рейки и клинья по углам. Если холст через годы ослабнет, его можно подтянуть.'], ['Лён', 'Холст натянут вручную, от середины к углам. Поэтому он ровный, как барабан.'], ['Грунт', 'Белый слой не даёт маслу уйти в ткань. Цвет остаётся ярким.'], ['Рисунок', 'Несколько линий углём. Их увидите только вы и только здесь.'], ['Подмалёвок', 'Первая краска, жидкая и быстрая. Она решает, где будет тепло, а где холодно.'], ['Мазки', 'Густое масло ложится рельефом и ловит свет. Ради этого слоя и стоит подойти ближе.'], ['Лак', 'Прозрачная плёнка бережёт краску от пыли и делает цвет глубже.']];
$('#llist').innerHTML = LAYERS.map((l, i) => `<li><button data-lay="${i}">${l[0]}</button></li>`).join('');
function layHud(n) { document.body.dataset.stage = 'layers'; [...$('#llist').children].forEach((l, k) => { l.classList.toggle('on', k <= n); l.firstChild.setAttribute('aria-current', k === n); }); const d = $('#lt'); d.innerHTML = `<b>${LAYERS[n][0]}</b>${LAYERS[n][1]}`; d.classList.remove('in'); void d.offsetWidth; d.classList.add('in'); }
function hud(p) {
  [...dabs.children].forEach((b, i) => b.setAttribute('aria-current', i === p - 1));
  document.body.dataset.stage = p === 0 ? 'hero' : p > N ? 'end' : 'work'; const w = WORKS[p - 1]; if (!w) return;
  cap.innerHTML = `<h2>${w.t}</h2><div><p>${w.m}<br>${size(w)}, ${w.y}</p><button class="btn" data-open="${p - 1}">Рассмотреть мазки</button></div>`;
  cap.classList.remove('in'); void cap.offsetWidth; cap.classList.add('in');
}
const view = $('#view'); let back, from = null;
function openWork(i) {
  const w = WORKS[i]; back = document.activeElement; open = shownOpen = i; sharpen(i, true).then(() => open === i && !navigator.connection?.saveData && sharpen(i, true, true)); document.body.classList.add('viewing');
  $('#vt').textContent = w.t; $('#vd').textContent = w.d; $('#vm').textContent = `${w.m}, ${size(w)}, ${w.y}`; $('#vh').textContent = coarse ? 'Ведите пальцем по картине, и свет пройдёт по мазкам.' : 'Ведите мышью, и свет пройдёт по каждому мазку.';
  view.inert = false; $('#vx').focus({ preventScroll: true });
}
function closeWork() { if (open < 0) return; open = -1; if (from !== null) { jump(from); from = null; } document.body.classList.remove('viewing'); view.inert = true; back?.focus?.({ preventScroll: true }); }
canvas.addEventListener('click', () => { if (act === 1 && overR >= 0) return overR === rackI ? show(overR) : goTo(RACK + overR * RSTEP); if (!act && open < 0 && over >= 0) openWork(over); });
function show(i) { if (!act && Math.abs(target() - i - 1) < .3) return openWork(i); const y = act === 1 ? RACK + i * RSTEP : null; jump(i + 1, () => { openWork(i); from = y; }); }
$('#vx').onclick = closeWork; addEventListener('keydown', e => e.key === 'Escape' && closeWork());
document.addEventListener('click', e => { const l = e.target.closest('a[href="#about"],a[href="#contact"]'); if (l && ride.getBoundingClientRect().bottom > innerHeight * 1.5) { e.preventDefault(); return jump(TOT, () => glide($(l.hash).getBoundingClientRect().top + scrollY, 1500)); }
  const o = e.target.closest('[data-open],[data-go],[data-rack],[data-lay]'); if (!o) return; const d = o.dataset;
  if (d.open) show(+d.open); else if (d.rack) goTo(RACK + d.rack * RSTEP); else if (d.lay) goTo(LAY + d.lay * LSTEP + .09); else { e.preventDefault(); jump(+d.go); } });
canvas.addEventListener('touchmove', e => { if (open >= 0) e.preventDefault(); }, { passive: false });
addEventListener('scroll', () => { if (open >= 0 && !jw && Math.abs(target() - open - 1) > .12) { from = null; closeWork(); } }, { passive: true });   // уехали от картины — закрыть

$('#va').onclick = () => { from = null; closeWork(); };
// замер: чистое время кадра на видеокарте
window.__bench = (n = 40) => { const g = renderer.getContext(), b = new Uint8Array(4), f = () => g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, b), one = () => { renderer.shadowMap.needsUpdate = ++tick % LEVELS[lvl].each === 0; renderer.render(...drawn); }; one(); f(); const t = performance.now(); for (let i = 0; i < n; i++) one(); f(); return (performance.now() - t) / n; };
window.__dbg = () => ({ ready, sp, act, lvl, dpr: dprNow, still, calls: renderer.info.render.calls, tris: renderer.info.render.triangles });
