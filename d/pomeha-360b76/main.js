import * as THREE from 'three';
import { createReleases, RELEASES, play, stop, playing } from './releases.js';
import { createFly } from './fly.js';
import { createAlley } from './alley.js';
import { loadImg, pixels } from './depth.js';
import { createFlow, FLOW_VS } from './flow.js';

const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MOB = matchMedia('(max-width: 760px)').matches;

/* ============ портрет: фото + карта глубины → облако точек ============ */
const PW = 6.4, PY = -.6;                                       // ширина портрета в мире, центр по высоте
async function buildPortrait() {
  const [im, dm] = await Promise.all([loadImg('src/portrait.jpg'), loadImg('src/portrait_d.png')]);
  const w = MOB ? 300 : 440, h = Math.round(w * im.height / im.width), PH = PW * h / w, step = PW / w;
  const C = pixels(im, w, h), D = pixels(dm, w, h);
  const pos = [], col = [], rnd = [], uvs = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = (j * w + i) * 4, r = C[k] / 255, g = C[k + 1] / 255, b = C[k + 2] / 255, d = D[k] / 255;
    const lum = r * .3 + g * .59 + b * .11;
    if (lum < .02 || (d < .3 && lum < .07)) continue;            // чёрный фон — пусто
    pos.push((i / w - .5) * PW, (.5 - j / h) * PH + PY, d * 1.5 - .35);
    col.push(r, g, b); rnd.push(Math.random()); uvs.push((i + .5) / w, 1 - (j + .5) / h);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aC', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('aR', new THREE.Float32BufferAttribute(rnd, 1));
  geo.setAttribute('aUV', new THREE.Float32BufferAttribute(uvs, 2));
  return { geo, H: step, PH, asp: im.width / im.height };
}

/* ============ сцена ============ */
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
const DPR = Math.min(devicePixelRatio, MOB ? 1.5 : 1.75);
renderer.setPixelRatio(DPR);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x040506);
const camera = new THREE.PerspectiveCamera(32, 1, .1, 60);

const U = {
  uTime: { value: 0 }, uIntro: { value: RM ? 1 : 0 }, uScale: { value: 1 }, uH: { value: .022 },
  uGlitch: { value: 0 }, tFlow: { value: null }, uPW: { value: new THREE.Vector2(PW, 3.6) },
};
const headMat = new THREE.ShaderMaterial({
  uniforms: U,
  vertexShader: /* glsl */`
    ${FLOW_VS}
    uniform float uTime, uIntro, uScale, uH, uGlitch; uniform vec2 uPW;
    attribute vec3 aC; attribute float aR; attribute vec2 aUV;
    varying vec3 vC; varying vec2 vDir; varying float vTilt;
    float h1(float n){ return fract(sin(n) * 43758.5453); }
    void main(){
      vec3 p = position;
      // --- сборка из шума сверху вниз
      float dl = (1.3 - p.y) / 3.8 * .55 + aR * .3;
      float t = clamp((uIntro - dl) / .45, 0., 1.);
      float e = 1. - pow(1. - t, 3.);
      vec3 dir = normalize(vec3(sin(aR * 81.), cos(aR * 53.) * .6, sin(aR * 37.) + .4));
      vec3 start = p + dir * (2.5 + aR * 4.) + vec3(0., 1.5, 0.);
      p.z += sin(p.y * 6. + uTime * 1.4) * .006;                         // дыхание
      // --- поле: плитки уезжают вдоль мазка, приподнимаются и переворачиваются
      vec3 F = flowAt(aUV);
      vec2 off = F.xy * uPW;
      float amt = length(off);
      p.xy += off;
      p.z += amt * (.9 + .6 * sin(aR * 30.)) + F.z * .35;
      vTilt = clamp(amt * 3.2 + F.z * .8, 0., 1.45);
      vDir = amt > 1e-4 ? off / amt : vec2(1., 0.);
      // --- бегущая полоса сканера
      float by = 1.6 - mod(uTime * .55, 5.);
      float band = smoothstep(.05, 0., abs(p.y - by));
      p.x += (h1(aR * 91. + floor(uTime * 30.)) - .5) * .16 * band;
      p.z += band * .12;
      // --- глитч: сдвиг горизонтальных срезов
      float sl = floor(p.y * 9. + floor(uTime * 20.) * .37);
      float on = step(.62, h1(sl * 3.1 + floor(uTime * 16.)));
      p.x += (h1(sl + floor(uTime * 22.)) - .5) * .7 * uGlitch * on;
      p = mix(start, p, e);

      // --- цвет: фото, холодный тон; перевёрнутая плитка — перламутр
      vec3 col = pow(aC, vec3(.92)) * vec3(.94, 1., 1.06) * 1.08;
      col *= .92 + .16 * h1(aR * 17.);
      float ang = vTilt * .9 + dot(vDir, vec2(.8, .5)) * .5 + aR * .25 + uTime * .1;
      vec3 iri = .5 + .5 * cos(6.2831 * (ang + vec3(0., .33, .67)));
      iri = mix(vec3(.35, .95, .95), iri, .6) * (1.1 + F.z * .6);
      float sheen = smoothstep(.05, .9, vTilt);
      col = mix(col, iri * (.55 + .7 * col.g + .3), sheen * .85);
      col += vec3(.45, .95, 1.) * band * .7;
      col = mix(vec3(.5, 1., 1.) * 1.3, col, e * e);                    // во время сборки — яркие искры
      vC = col;

      vec4 mv = modelViewMatrix * vec4(p, 1.);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = uH * 1.18 * uScale / -mv.z * (1. + sheen * .35 + (1. - e) * .6);
    }`,
  fragmentShader: /* glsl */`
    varying vec3 vC; varying vec2 vDir; varying float vTilt;
    void main(){
      vec2 q = gl_PointCoord - .5; q.y = -q.y;
      // плитка повёрнута к нам ребром на угол vTilt — сжимаем её поперёк оси наклона
      float along = dot(q, vDir), across = dot(q, vec2(-vDir.y, vDir.x));
      float sq = max(cos(vTilt), .12);
      if (abs(along) > .5 * sq + .015 || abs(across) > .47) discard;
      float edge = smoothstep(.36, .5, max(abs(along) / max(sq, .2), abs(across)));
      float lit = .8 + .35 * (along / max(sq, .2)) * sin(vTilt);         // свет скользит по наклонённой плитке
      gl_FragColor = vec4(vC * lit * (1. - edge * .4), 1.);
    }`,
});
const headG = new THREE.Group();
scene.add(headG);
let ready = false;
let flowH = null, PHv = 3.6;
buildPortrait().then(({ geo, H, PH, asp }) => {
  U.uH.value = H; PHv = PH; U.uPW.value.set(PW, PH);
  flowH = createFlow(renderer, { aspect: asp, size: 256 }); U.tFlow.value = flowH.texture;
  flowH.U.uMax.value = .075; flowH.U.uDecay.value = .965;
  headG.add(new THREE.Points(geo, headMat));
  ready = true;
});

/* --- пыль в воздухе --- */
{
  const n = MOB ? 500 : 1400, p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { p[i * 3] = (Math.random() - .5) * 9; p[i * 3 + 1] = (Math.random() - .5) * 6 - .5; p[i * 3 + 2] = (Math.random() - .5) * 6; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  scene.add(new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uTime, uScale; varying float vA;
      void main(){ vec3 p = position; p.y += mod(uTime * .05 + p.x * 3., 6.) - 3.; p.x += sin(uTime * .3 + p.z) * .2;
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
        vA = .5 + .5 * sin(uTime * 2. + p.x * 10.); gl_PointSize = .012 * uScale / -mv.z; }`,
    fragmentShader: `varying float vA; void main(){ gl_FragColor = vec4(vec3(.5, .8, .9) * vA * .5, 1.); }`,
  })));
}

/* ============ пост: CRT — бочка, RGB-сдвиг, разрывы строк, сканлайны, зерно; переход между сценами блоками ============ */
const rt = new THREE.WebGLRenderTarget(2, 2, { samples: 4 });
const rt2 = new THREE.WebGLRenderTarget(2, 2, { samples: 4 });
const rt3 = new THREE.WebGLRenderTarget(2, 2, { samples: 4 });
const rt4 = new THREE.WebGLRenderTarget(2, 2, { samples: 4 });
const post = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  uniforms: { t: { value: rt.texture }, t2: { value: rt2.texture }, uMix: { value: 0 }, uLA: { value: 0 }, uLB: { value: 1 }, uRes: { value: new THREE.Vector2(1, 1) }, uTime: U.uTime, uGlitch: U.uGlitch, uDpr: { value: DPR }, uFin: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D t, t2; uniform vec2 uRes; uniform float uTime, uGlitch, uDpr, uMix, uLA, uLB, uFin; varying vec2 vUv;
    float h(float n){ return fract(sin(n) * 43758.5453); }
    vec3 S(sampler2D s, vec2 uv, vec2 dir, float ca){ return vec3(texture2D(s, uv + dir * ca).r, texture2D(s, uv).g, texture2D(s, uv - dir * ca).b); }
    // кадр в точке uv с учётом перехода между блоками
    vec3 C(vec2 uv, vec2 dir, float ca, float m, float L, vec2 sh){
      if (uMix < .001) return S(t, uv, dir, ca);
      if (uMix > .999) return S(t2, uv, dir, ca * mix(1., .6, L));
      return mix(S(t, uv + sh, dir, ca), S(t2, uv - sh, dir, ca), m);
    }
    void main(){
      vec2 cc = vUv * 2. - 1.;
      float r2 = dot(cc, cc);
      float L = mix(uLA, uLB, uMix);
      vec2 uv = cc * (1. + (.035 * r2 + .015 * r2 * r2) * (1. - L * .5)) * .5 + .5;
      uv = mix(uv, (uv - .5) * .92 + .5, uFin);                         // финал: картинка шире экрана, края уходят за рамку
      float row = floor(uv.y * 70.);
      float tk = floor(uTime * 28.);
      float tear = step(1. - .3 * uGlitch, h(row * 1.31 + tk)) * (h(row + tk * 1.7) - .5) * .09 * uGlitch;
      uv.x += tear + (h(floor(uv.y * uRes.y / uDpr * .5) + tk) - .5) * .0007;
      // старая съёмка (весь сайт): полоса VHS-трекинга ползёт сверху вниз, строки в ней волнисто съезжают; в финале сильнее
      float by = fract(.9 - uTime * .17);                                // ~6 с на проход
      float bm = smoothstep(.085, 0., abs(uv.y - by)) * mix(.55, 1., uFin) * (.65 + .35 * sin(uTime * .8));
      uv.x += bm * (sin(uv.y * 170. + uTime * 9.) * .0045 + (h(floor(uv.y * uRes.y / uDpr * .34) + tk) - .5) * .022);
      vec2 dir = cc / (length(cc) + 1e-4);
      float ca = (.0012 + .0045 * r2) * (1. - .65 * uFin) + uGlitch * .014;  // в ярком финале цветная кайма слабее
      // переход: экран рассыпается на блоки, блоки переключаются вразнобой
      vec2 bk = floor(vUv * vec2(28., 16.));
      float th = h(bk.x * 7.13 + bk.y * 131.7) * .8 + (1. - vUv.y) * .2;
      float m = step(th, uMix * 1.02);
      vec2 sh = vec2((h(bk.y + tk) - .5) * .04 * (1. - abs(L * 2. - 1.)), 0.);
      vec3 col = C(uv, dir, ca, m, L, sh);
      // старая съёмка: кассетная мягкость (по горизонтали сильнее) и растекание красного вбок
      vec3 vb = col * .3 + (C(uv + vec2(.0016, 0.), dir, ca, m, L, sh) + C(uv - vec2(.0016, 0.), dir, ca, m, L, sh)) * .22
              + (C(uv + vec2(.0034, 0.), dir, ca, m, L, sh) + C(uv - vec2(.0034, 0.), dir, ca, m, L, sh)) * .13;
      col = mix(col, vb, mix(.5, .7, uFin));
      col.r = mix(col.r, C(uv + vec2(.003, 0.), dir, ca, m, L, sh).r, .25);
      if (uMix > .001 && uMix < .999) {
        float edge = step(th, uMix * 1.02 + .06) - m;                     // кромка волны — цветная
        col = mix(col, vec3(.15, .35, 1.), edge * .9);
      }
      if (L < .999) {
        vec3 bl = (texture2D(t, uv + vec2(.003, 0.)).rgb + texture2D(t, uv - vec2(.003, 0.)).rgb + texture2D(t, uv + vec2(0., .004)).rgb + texture2D(t, uv - vec2(0., .004)).rgb) * .25;
        col += max(bl - .45, 0.) * .6 * (1. - m) * (1. - uLA);
      }
      if (uFin > .001) {
        // ореол вокруг ярких фонарей + растекание цвета по горизонтали, как на кассете
        vec3 hb = vec3(0.);
        for (int i = 0; i < 8; i++) { float a = float(i) * .785398; hb += texture2D(t2, uv + vec2(cos(a) * .014, sin(a) * .022)).rgb; }
        col += max(hb * .125 - .3, 0.) * vec3(1., .38, .16) * .85 * uFin;
        // тон темнее, как на кассете: глубже тени, красный вместо оранжевого
        vec3 gr = pow(max(col, 0.), vec3(1.5)) * vec3(.74, .5, .44);
        col = mix(col, mix(gr, vec3(dot(gr, vec3(.3, .55, .15))), .18), uFin * .9);
      }
      // белые чёрточки помех и подсветка в полосе трекинга
      float sp = step(.975, h(floor(gl_FragCoord.x / uDpr / 7.) * 3.1 + floor(gl_FragCoord.y / uDpr / 2.) * 17.3 + tk));
      col += (sp * .55 + .04) * bm;
      col *= 1. - mix(.13, .045, L) * (.5 - .5 * sin(gl_FragCoord.y / uDpr * 3.14159 * .66));  // сканлайны
      col += .035 * smoothstep(.07, 0., abs(vUv.y - fract(uTime * .06))) * (1. - L);
      col += (h(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)) + fract(uTime) * 91.) - .5) * mix(.06, .035, L);
      vec2 e = abs(uv - .5) * 2.;
      vec2 q = max(e - (1. - .06), 0.);
      float mask = smoothstep(.06, .045, length(q));
      float vig = smoothstep(2.1, .25, r2);
      col *= mix(mix(mask * vig, .5 + .5 * vig, uFin), mix(.86, 1., vig), L);  // в финале без рамки кинескопа — только виньетка
      gl_FragColor = vec4(col, 1.);
    }`,
  depthTest: false,
}));
const postScene = new THREE.Scene(); postScene.add(post);
const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

/* ============ блок 2: релизы ============ */
const rel = createReleases({ MOB });
const fly = createFly({ MOB });
const alley = createAlley({ MOB, renderer });

/* ============ размеры ============ */
function resize() {
  const w = innerWidth, h = innerHeight, a = w / h;
  renderer.setSize(w, h, false);
  rt.setSize(Math.round(w * DPR), Math.round(h * DPR)); rt2.setSize(Math.round(w * DPR), Math.round(h * DPR)); rt3.setSize(Math.round(w * DPR), Math.round(h * DPR)); rt4.setSize(Math.round(w * DPR), Math.round(h * DPR));
  alley.resize(w, h);
  fly.resize(w, h);
  rel.resize(w, h);
  post.material.uniforms.uRes.value.set(w * DPR, h * DPR);
  camera.aspect = a;
  const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const dist = Math.max(6.8, 2.8 / (2 * t * a));
  camera.position.set(a < 1 ? 0 : .15, -.55, dist);
  camera.lookAt(a < 1 ? 0 : .15, -.6, 0);
  camera.updateProjectionMatrix();
  U.uScale.value = h * DPR / (2 * t);
}
addEventListener('resize', resize); resize();

/* ============ курсор → след вихря ============ */
const ndc = new THREE.Vector2(), ray = new THREE.Raycaster(), inv = new THREE.Matrix4();
const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -.6), hitP = new THREE.Vector3();
let pointer = { x: 0, y: 0, has: false, t: 0 }, lastPush = null, speed = 0, lastMove = -1e9;
const hSig = document.getElementById('hSig'), hXY = document.getElementById('hXY'), hint = document.getElementById('hint');
let touched = 0;

addEventListener('pointermove', e => {
  pointer.x = e.clientX / innerWidth * 2 - 1; pointer.y = -(e.clientY / innerHeight) * 2 + 1;
  pointer.has = true; lastMove = performance.now();
  hXY.textContent = String(Math.round(e.clientX)).padStart(3, '0') + ' · ' + String(Math.round(e.clientY)).padStart(3, '0');
}, { passive: true });

function localHit(nx, ny) {
  ndc.set(nx, ny); ray.setFromCamera(ndc, camera);
  headG.updateMatrixWorld(); inv.copy(headG.matrixWorld).invert();
  ray.ray.applyMatrix4(inv);
  return ray.ray.intersectPlane(plane, hitP);
}
const fUV = new THREE.Vector2();
// курсор → место в кадре портрета (0..1); скорость — для глитча
function feedUV(nx, ny) {
  const p = localHit(nx, ny); if (!p) return null;
  fUV.set(p.x / PW + .5, (p.y - PY) / PHv + .5);
  if (lastPush) speed = Math.min(1, speed + Math.hypot(p.x - lastPush.x, p.y - lastPush.y) * .8);
  lastPush = { x: p.x, y: p.y };
  const onHead = Math.abs(p.x - .15) < 1.25 && p.y > -2.3 && p.y < 1.1;
  if (onHead && ++touched > 60) hint.classList.add('off');
  return fUV;
}

/* ============ меню + «расшифровка» текста ============ */
const GL = 'АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЭЮЯ#%&@$*+=<>/\\01';
function scramble(el, dur = 700) {
  const nodes = [];
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) nodes.push(w.currentNode);
  nodes.forEach(n => { n._o ??= n.nodeValue; });
  const t0 = performance.now();
  (function step(now) {
    const k = Math.min(1, (now - t0) / dur);
    nodes.forEach(n => {
      const o = n._o, cut = Math.floor(o.length * k);
      n.nodeValue = o.slice(0, cut) + o.slice(cut).replace(/[^\s]/g, () => GL[Math.random() * GL.length | 0]);
    });
    if (k < 1) requestAnimationFrame(step);
  })(t0);
}
document.querySelectorAll('[data-scr]').forEach((el, i) => {
  if (!RM) setTimeout(() => scramble(el, 900), 500 + i * 120);
  const host = el.closest('a,button');
  if (host) host.addEventListener('pointerenter', () => scramble(el, 380));
});
const menu = document.getElementById('menu'), mOpen = document.getElementById('mOpen');
const setMenu = on => { menu.classList.toggle('on', on); mOpen.setAttribute('aria-expanded', on); if (on) menu.querySelectorAll('[data-scr]').forEach(el => scramble(el, 500)); };
mOpen.onclick = () => setMenu(true);
document.getElementById('mClose').onclick = () => setMenu(false);
menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setMenu(false)));
addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

/* ============ релизы: список, карточка, звук ============ */
const relSec = document.getElementById('releases'), relList = document.getElementById('relList'), relInfo = document.getElementById('relInfo');
const relN = document.getElementById('relN'), relBar = document.getElementById('relBar');
const NR = RELEASES.length;
relList.innerHTML = RELEASES.map((r, i) => `<li data-i="${i}">[${String(i + 1).padStart(2, '0')}] ${r.artist} / ${r.title}</li>`).join('');
const relTop = i => relSec.offsetTop + (relSec.offsetHeight - innerHeight) * (i + .5) / NR;
relList.onclick = e => { const li = e.target.closest('li'); if (li) scrollTo({ top: relTop(+li.dataset.i), behavior: 'smooth' }); };
let shown = -1;
function showRel(i) {
  shown = i; const r = RELEASES[i];
  relList.querySelectorAll('li').forEach((li, k) => li.classList.toggle('on', k === i));
  relN.textContent = String(i + 1).padStart(2, '0');
  relInfo.innerHTML = `<div class="sw"><div class="k"><span>${r.cat}</span><span>${r.fmt} · ${r.year}</span></div>
    <div class="ar" data-scr>${r.artist}</div><h3 data-scr>${r.title}</h3><p>${r.note}</p>
    <ul>${r.tracks.map((x, k) => `<li data-n="${String(k + 1).padStart(2, '0')}">${x}</li>`).join('')}</ul>
    <div class="act"><button class="btn${playing() === i ? ' on' : ''}" id="relPlay"><span class="eq"><i></i><i></i><i></i><i></i></span><span>${playing() === i ? 'Стоп' : 'Слушать отрывок'}</span></button>
    <a class="btn ghost" href="#">Bandcamp →</a></div></div>`;
  relInfo.querySelectorAll('[data-scr]').forEach(el => scramble(el, 450));
  document.getElementById('relPlay').onclick = () => { playing() === i ? stop() : play(i); showRel(i); };
}
// клик по активному экрану — включить звук
addEventListener('click', e => {
  if (!document.body.classList.contains('light') || e.target.closest('a,button,li,.menu')) return;
  if (hoverIdx >= 0 && hoverIdx === shown) { playing() === shown ? stop() : play(shown); showRel(shown); }
  else if (hoverIdx >= 0) scrollTo({ top: relTop(hoverIdx), behavior: 'smooth' });
});
let hoverIdx = -1;
const rray = new THREE.Raycaster();

/* ============ полёт: панели текста по прогрессу ============ */
const flySec = document.getElementById('fly'), flyPanels = [...document.querySelectorAll('.fp')];
const fAlt = document.getElementById('fAlt'), fZone = document.getElementById('fZone');
let flyS = 0;
function flyHud(p, st) {
  flyPanels.forEach(el => {
    const on = p >= +el.dataset.a && p < +el.dataset.b;
    if (on && !el.classList.contains('on')) el.querySelectorAll('[data-scr]').forEach(x => scramble(x, 600));
    el.classList.toggle('on', on);
  });
  fZone.textContent = st.c > .05 ? 'Шахта · ниже уровня улицы' : 'Цех · линия ' + String(1 + Math.min(4, Math.floor(p / .52 * 5))).padStart(2, '0') + ' · пресс';
  fAlt.textContent = (st.alt >= 0 ? '+' : '−') + String(Math.abs(st.alt)).padStart(3, '0') + ' м';
}

/* ============ финал: форма демо (концепт — ничего не отправляет) ============ */
const finSec = document.getElementById('demo'), finC = document.getElementById('finC');
let finS = 0, finShown = false;
document.getElementById('demoF').addEventListener('submit', e => {
  e.preventDefault();
  const f = new FormData(e.target);
  document.getElementById('sentTxt').textContent = `${f.get('n')} · ${f.get('g')} · слушаем на полной громкости`;
  finC.classList.add('done'); glitch = 1;
  scramble(finC.querySelector('.sent b'), 700);
});
new IntersectionObserver(([en]) => { if (en.isIntersecting && !finShown) { finShown = true; finC.querySelectorAll('[data-scr]').forEach(x => scramble(x, 800)); } }, { threshold: .6 }).observe(finSec);

/* ============ цикл ============ */
let rotY = 0, rotX = 0, glitch = RM ? 0 : 1, nextBurst = 3, introT = 0, dim = 0;
const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime;
  U.uTime.value = t;
  if (!RM && ready) { introT = Math.min(1, introT + dt / 2.8); U.uIntro.value = introT; }

  const now = performance.now();
  if (flowH && scrollY < innerHeight * 1.2) {
    let uv = null, pw = 0;
    if (pointer.has && now - lastMove < 2500) { uv = feedUV(pointer.x, pointer.y); pw = 1; }
    else if (!RM && introT > .9) {                        // автопилот: невидимый курсор чертит восьмёрки по лицу
      const a = t * .8, wob = Math.sin(t * .23);
      const p = new THREE.Vector3(Math.sin(a) * .75 + .15, Math.sin(a * 2.) * .55 - .3 + wob * .25, .6).applyMatrix4(headG.matrixWorld).project(camera);
      uv = feedUV(p.x, p.y); pw = .65 * (.5 + .5 * Math.sin(t * .4)) ** .5;
      lastPush = null;
    }
    flowH.step(uv, pw); U.tFlow.value = flowH.texture;
  }
  speed *= .9;

  // поворот головы за курсором + медленный дрейф
  const tx = (pointer.has ? pointer.x : 0) * .16 + Math.sin(t * .23) * .04;
  const ty = (pointer.has ? -pointer.y : 0) * .07 + Math.sin(t * .31) * .02;
  rotY += (tx - rotY) * .05; rotX += (ty - rotX) * .05;
  headG.rotation.set(rotX, rotY, 0);

  // глитч: от скорости курсора + редкие вспышки
  if (!RM && t > nextBurst) { glitch = .55 + Math.random() * .45; nextBurst = t + 2.5 + Math.random() * 4; }
  glitch = Math.max(glitch * .88, speed * .5);
  dim += ((menu.classList.contains('on') ? 1 : 0) - dim) * .1;
  U.uGlitch.value = glitch * (1 - .85 * post.material.uniforms.uFin.value);   // в финале рывков почти нет — всё плавно, как на кассете
  hSig.textContent = (-(18 - glitch * 14 + Math.sin(t * 3) * 1.2)).toFixed(1) + ' дБ';

  // прокрутка: hero → релизы → полёт
  const vh = innerHeight, y = scrollY;
  const mix = Math.min(1, Math.max(0, (y - vh * .35) / (vh * .55)));
  const mix2 = Math.min(1, Math.max(0, (y - (flySec.offsetTop - vh * .75)) / (vh * .6)));
  const relP = Math.min(1, Math.max(0, (y - relSec.offsetTop) / (relSec.offsetHeight - vh)));
  const mix3 = Math.min(1, Math.max(0, (y - (finSec.offsetTop - vh * .8)) / (vh * .6)));
  const finP = Math.min(1, Math.max(0, (y - finSec.offsetTop) / (finSec.offsetHeight - vh)));
  const flyP = Math.min(1, Math.max(0, (y - flySec.offsetTop) / (flySec.offsetHeight - vh)));
  const fp = relP * NR - .5, fi = Math.floor(fp);
  const f = Math.min(NR - 1, Math.max(0, fi + THREE.MathUtils.smoothstep(fp - fi, .3, .7)));   // экран задерживается в центре
  const relOn = mix > .5 && mix2 < .5;
  document.body.classList.toggle('light', relOn);
  document.body.classList.toggle('fly', mix2 > .5 && mix3 < .02);
  document.body.classList.toggle('fin', mix3 > .5);
  if (mix > .02 && mix < .98) glitch = Math.max(glitch, Math.sin(mix * Math.PI) * .8);
  if (mix3 > .02 && mix3 < .98) glitch = Math.max(glitch, Math.sin(mix3 * Math.PI) * .7);
  if (mix2 > .02 && mix2 < .98) glitch = Math.max(glitch, Math.sin(mix2 * Math.PI) * .8);
  if (!relOn && playing() >= 0) { stop(); showRel(shown); }
  const PU = post.material.uniforms;
  PU.uFin.value = Math.max(0, (mix3 - .9) / .1);                     // эффекты финала — только когда переход закончился
  if (mix3 > 0) { PU.t.value = rt3.texture; PU.t2.value = rt4.texture; PU.uMix.value = mix3; PU.uLA.value = 0; PU.uLB.value = 0; }
  else if (mix2 > 0) { PU.t.value = rt2.texture; PU.t2.value = rt3.texture; PU.uMix.value = mix2; PU.uLA.value = 1; PU.uLB.value = 0; }
  else { PU.t.value = rt.texture; PU.t2.value = rt2.texture; PU.uMix.value = mix; PU.uLA.value = 0; PU.uLB.value = 1; }
  relBar.style.width = relP * 100 + '%';

  if (mix < 1 && mix2 < 1) { renderer.setRenderTarget(rt); renderer.render(scene, camera); }
  if (mix > 0 && mix2 < 1) {
    hoverIdx = -1;
    if (pointer.has && mix > .9 && mix2 < .1) {
      rray.setFromCamera(ndc.set(pointer.x, pointer.y), rel.camera);
      const hit = rray.intersectObjects(rel.meshes)[0];
      if (hit) hoverIdx = rel.meshes.indexOf(hit.object);
    }
    document.body.style.cursor = hoverIdx >= 0 ? 'pointer' : '';
    const { ai, lv } = rel.update(t, f, glitch * .6, pointer.has ? pointer.x : 0, pointer.has ? -pointer.y : 0, hoverIdx);
    if (ai !== shown) showRel(ai);
    if (lv > .35) glitch = Math.max(glitch, (lv - .35) * .5);
    renderer.setRenderTarget(rt2); renderer.render(rel.scene, rel.camera);
  }
  if (mix2 > 0 && mix3 < 1) {
    flyS += (flyP - flyS) * .08;
    const st = fly.update(t, flyS, pointer.has ? pointer.x : 0, pointer.has ? pointer.y : 0);
    flyHud(flyS, st);
    renderer.setRenderTarget(rt3); renderer.render(fly.scene, fly.camera);
  }
  if (mix3 > 0) {
    finS += (finP - finS) * .08;
    const pw = alley.update(t, finS, pointer.has ? pointer.x : 0, pointer.has ? pointer.y : 0, pointer.has && performance.now() - lastMove < 3000);
    if (pw > .8) glitch = Math.max(glitch, (pw - .8) * .6);
    renderer.setRenderTarget(rt4); renderer.render(alley.scene, alley.camera);
  }
  renderer.setRenderTarget(null);
  canvas.style.filter = dim > .01 ? `brightness(${1 - dim * .65})` : '';
  renderer.render(postScene, postCam);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
