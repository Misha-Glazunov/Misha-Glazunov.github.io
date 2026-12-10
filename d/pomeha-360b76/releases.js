import * as THREE from 'three';

/* ============ каталог (выдуманный) ============ */
export const RELEASES = [
  { cat: 'ПМХ-047', artist: 'Ноль Кельвин', title: 'Лёд в проводах', fmt: 'LP · 9 треков', year: 2026, bpm: 132,
    note: 'Холодный техно-альбом, записанный в серверной при +14°. Гул вентиляторов — в каждом треке.',
    tracks: ['Иней на шине', 'Кулер №3', 'Лёд в проводах'],
    snd: { bpm: 132, root: 38, wave: 'sawtooth', cut: 900, bass: 'x..x..x...x..x..', kick: 'x...x...x...x...', hat: '..x...x...x...x.' } },
  { cat: 'ПМХ-044', artist: 'Цех №9', title: 'Сталь и дым', fmt: 'EP · 4 трека', year: 2025, bpm: 128,
    note: 'Индастриал из полевых записей: прокатный стан, пневмомолот, сирена смены.',
    tracks: ['Смена', 'Пневмо', 'Сталь и дым'],
    snd: { bpm: 128, root: 33, wave: 'square', cut: 600, bass: 'x.x...x.x...x.x.', kick: 'x...x...x...x..x', hat: 'xxxxxxxxxxxxxxxx' } },
  { cat: 'ПМХ-041', artist: 'Октава-Х', title: 'Рейв на крыше', fmt: '12" · 2 трека', year: 2025, bpm: 140,
    note: 'Две ракеты для летних рассветов. Записано за одну ночь на крыше склада.',
    tracks: ['Рейв на крыше', 'Рассвет 4:12'],
    snd: { bpm: 140, root: 45, wave: 'sawtooth', cut: 2200, bass: '.x.x.x.x.x.x.x.x', kick: 'x...x...x...x...', hat: '..x...x...x...xx' } },
  { cat: 'ПМХ-038', artist: 'Тихий час', title: 'Сон для машин', fmt: 'LP · 7 треков', year: 2024, bpm: 96,
    note: 'Эмбиент для тех, кто засыпает под гул города. Медленно, тепло, без бочки.',
    tracks: ['Режим ожидания', 'Сон для машин', 'Пробуждение'],
    snd: { bpm: 96, root: 41, wave: 'triangle', cut: 500, bass: 'x.......x.......', kick: '................', hat: '....x.......x...', pad: true } },
  { cat: 'ПМХ-035', artist: 'ГУЛ', title: 'Высокое напряжение', fmt: 'EP · 5 треков', year: 2024, bpm: 145,
    note: 'Самый громкий релиз каталога. На мастеринге сгорел один монитор.',
    tracks: ['220', 'Пробой', 'Высокое напряжение'],
    snd: { bpm: 145, root: 36, wave: 'sawtooth', cut: 1400, bass: 'xx.xx.xx.xx.xx.x', kick: 'x..x..x.x..x..x.', hat: '.x.x.x.x.x.x.x.x' } },
];

/* ============ обложки: рисуются на canvas, активная — живая ============ */
const W = 1024, H = 640;
const DISP = 'Tektur, system-ui, sans-serif', MONO = 'JBM, ui-monospace, monospace';

function hud(c, r, ink) {
  c.fillStyle = ink; c.font = `500 15px ${MONO}`; c.textBaseline = 'top';
  c.fillText(`${r.cat}  ·  ${r.artist.toUpperCase()}`, 36, 30);
  c.textAlign = 'right'; c.fillText(`${r.bpm} BPM  ·  ${r.year}`, W - 36, 30); c.textAlign = 'left';
  c.fillRect(36, 56, W - 72, 1);
}
const IMGS = ['c_ice', 'c_steel', 'c_rave', 'c_sleep', 'c_volt'].map(n => { const i = new Image(); i.src = `src/${n}.jpg`; return i; });
const TAG = ['T = 0 K  /  ШУМ: МИНИМАЛЬНЫЙ', 'ПОЛЕВЫЕ ЗАПИСИ · ПРОКАТНЫЙ СТАН · СМЕНА 3', 'НА КРЫШЕ · 04:12 · РАССВЕТ', 'РЕЖИМ ОЖИДАНИЯ · 96 BPM · БЕЗ БОЧКИ', 'ОСТОРОЖНО: ГРОМКО · ПРОБОЙ НА 2:20'];
const FOCUS = [[.5, .5], [.55, .5], [.5, .42], [.5, .45], [.5, .5]];        // куда смотрит кадрирование
// обложка: фото с медленным наездом + типографика; у играющего релиза — живая волна
function cover(c, r, t, lv, wave, i) {
  c.fillStyle = '#050607'; c.fillRect(0, 0, W, H);
  const im = IMGS[i];
  if (im.complete && im.naturalWidth) {
    const k = Math.max(W / im.naturalWidth, H / im.naturalHeight) * (1.06 + .025 * Math.sin(t * .25 + i) + lv * .05);
    const dw = im.naturalWidth * k, dh = im.naturalHeight * k;
    const [fx, fy] = FOCUS[i];
    c.drawImage(im, W / 2 - dw * fx + Math.sin(t * .17 + i) * 10, H / 2 - dh * fy + Math.cos(t * .13 + i) * 6, dw, dh);
  }
  let g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(.18, 'rgba(0,0,0,0)'); g.addColorStop(.55, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.78)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  hud(c, r, 'rgba(255,255,255,.88)');
  // название — крупно внизу, без переносов: подгоняем кегль под ширину
  const title = r.title.toUpperCase();
  let fs = 92; c.font = `italic 900 ${fs}px ${DISP}`;
  while (c.measureText(title).width > W - 90 && fs > 40) { fs -= 4; c.font = `italic 900 ${fs}px ${DISP}`; }
  c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = '#fff';
  c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 24;
  c.save(); c.translate(36, H - 92); c.transform(1, 0, -.1, 1, 0, 0); c.fillText(title, 8, 0); c.restore();
  c.shadowBlur = 0;
  c.font = `500 14px ${MONO}`; c.fillStyle = 'rgba(255,255,255,.75)'; c.fillText(TAG[i], 36, H - 46);
  // волна: у играющего — реальная, у остальных — тонкая линия
  c.strokeStyle = lv > 0 ? '#fff' : 'rgba(255,255,255,.35)'; c.lineWidth = lv > 0 ? 3 : 1.5; c.beginPath();
  for (let k = 0; k <= 96; k++) {
    const x = W - 36 - 300 + k / 96 * 300;
    const v = wave ? (wave[k * 5] - 128) / 128 : Math.sin(k * .45 + t * 3) * .08;
    c.lineTo(x, H - 50 + v * 70 * (.6 + lv));
  }
  c.stroke();
}
const COVERS = RELEASES.map((_, i) => (c, r, t, lv, wv) => cover(c, r, t, lv, wv, i));

/* ============ звук: короткий генеративный отрывок на релиз ============ */
let AC, master, an, wave, timer, step = 0, nextT = 0, cur = -1, pad;
function noiseBuf() { const b = AC.createBuffer(1, AC.sampleRate * .2, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
let NB;
const mtof = m => 440 * 2 ** ((m - 69) / 12);
function hit(t, s) {
  const i = step % 16;
  if (s.kick[i] === 'x') {
    const o = AC.createOscillator(), g = AC.createGain();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + .12);
    g.gain.setValueAtTime(1, t); g.gain.exponentialRampToValueAtTime(.001, t + .35);
    o.connect(g).connect(master); o.start(t); o.stop(t + .36);
  }
  if (s.hat[i] === 'x') {
    const n = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
    n.buffer = NB; f.type = 'highpass'; f.frequency.value = 7000;
    g.gain.setValueAtTime(.25, t); g.gain.exponentialRampToValueAtTime(.001, t + .05);
    n.connect(f).connect(g).connect(master); n.start(t); n.stop(t + .06);
  }
  if (s.bass[i] === 'x') {
    const o = AC.createOscillator(), f = AC.createBiquadFilter(), g = AC.createGain();
    o.type = s.wave; o.frequency.value = mtof(s.root + (step % 64 >= 48 ? 3 : 0));
    f.type = 'lowpass'; f.Q.value = 9; f.frequency.setValueAtTime(s.cut * 2.4, t); f.frequency.exponentialRampToValueAtTime(s.cut * .4, t + .15);
    g.gain.setValueAtTime(.32, t); g.gain.exponentialRampToValueAtTime(.001, t + .2);
    o.connect(f).connect(g).connect(master); o.start(t); o.stop(t + .22);
  }
}
function startPad(s) {
  if (!s.pad) return;
  pad = [0, 7, 15, 19].map(n => {
    const o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.value = mtof(s.root + 24 + n); o.detune.value = Math.random() * 12 - 6;
    g.gain.value = 0; g.gain.linearRampToValueAtTime(.07, AC.currentTime + 1.5); o.connect(g).connect(master); o.start(); return { o, g };
  });
}
function stopPad() { pad?.forEach(({ o, g }) => { g.gain.linearRampToValueAtTime(0, AC.currentTime + .4); o.stop(AC.currentTime + .5); }); pad = null; }
export function play(i) {
  AC ??= new AudioContext();
  if (!master) {
    master = AC.createGain(); master.gain.value = .5;
    const comp = AC.createDynamicsCompressor(); an = AC.createAnalyser(); an.fftSize = 1024; wave = new Uint8Array(an.fftSize);
    master.connect(comp).connect(an).connect(AC.destination); NB = noiseBuf();
  }
  AC.resume(); stop(); cur = i; step = 0; nextT = AC.currentTime + .05;
  const s = RELEASES[i].snd; startPad(s);
  timer = setInterval(() => {
    const dt = 60 / s.bpm / 4;
    while (nextT < AC.currentTime + .12) { hit(nextT, s); nextT += dt; step++; }
  }, 25);
}
export function stop() { clearInterval(timer); timer = null; if (AC) stopPad(); cur = -1; }
export const playing = () => cur;
function level() {
  if (cur < 0 || !an) return [0, null];
  an.getByteTimeDomainData(wave);
  let s = 0; for (let i = 0; i < wave.length; i += 4) s += Math.abs(wave[i] - 128);
  return [Math.min(1, s / (wave.length / 4) / 40), wave];
}

/* ============ сцена: изогнутые кинескопы на дуге ============ */
export function createReleases({ MOB }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xeceeef);
  scene.fog = new THREE.Fog(0xeceeef, 9, 22);
  const camera = new THREE.PerspectiveCamera(35, 1, .1, 60);
  const U = { uTime: { value: 0 }, uGlitch: { value: 0 } };

  const SW = 3.6, SH = 2.25;
  const geo = new THREE.PlaneGeometry(SW, SH, 40, 26);
  {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / (SW / 2), y = p.getY(i) / (SH / 2);
      p.setZ(i, .28 * (1 - x * x * .9) * (1 - y * y * .9));        // кинескоп выпуклый
    }
    geo.computeVertexNormals();
  }
  const screenFS = /* glsl */`
    uniform sampler2D map; uniform float uTime, uGlitch, uAct, uAsp, uHover;
    varying vec2 vUv;
    float h(float n){ return fract(sin(n) * 43758.5453); }
    float rr(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
    void main(){
      vec2 p = (vUv - .5) * vec2(uAsp, 1.);
      float d = rr(p, vec2(uAsp, 1.) * .5, .09);
      float aa = fwidth(d);
      float a = smoothstep(aa, -aa, d);
      if (a < .01) discard;
      float din = rr(p, vec2(uAsp, 1.) * .5 - .045, .07);
      // корпус: тёмный пластик с бликом по кромке
      vec3 bez = vec3(.035) + vec3(.25) * smoothstep(-.045, -.005, d) * (.5 + .5 * p.y) + vec3(.08) * smoothstep(.0, -.02, din) ;
      // экран
      vec2 q = vUv - .5; q *= 1. - .07 * dot(q, q) * 4.; q = q * (1. / (1. - .045 * 2.)) + .5;
      float row = floor(q.y * 50.);
      float g = uGlitch + uHover * .15 * step(.93, h(row + floor(uTime * 12.)));
      q.x += step(1. - .4 * g, h(row * 1.7 + floor(uTime * 24.))) * (h(row + floor(uTime * 30.)) - .5) * .12 * g;
      float ca = .002 + g * .012;
      vec3 c = vec3(texture2D(map, q + vec2(ca, 0.)).r, texture2D(map, q).g, texture2D(map, q - vec2(ca, 0.)).b);
      c *= .95 + .05 * sin(q.y * 180. * 3.14159);                     // строки кинескопа
      vec2 v = vUv - .5; c *= 1. - dot(v, v) * .9;
      c += vec3(.9, .95, 1.) * .08 * smoothstep(.5, .0, length(v - vec2(-.18, .22)));  // блик стекла
      float off = 1. - uAct;
      c = mix(c, vec3(dot(c, vec3(.33))) * .55, off * .55);
      c *= .75 + .25 * uAct + .03 * sin(uTime * 50.);
      vec3 col = mix(c, bez, smoothstep(-aa, aa, din));
      gl_FragColor = vec4(col, a);
    }`;
  const shadowGeo = new THREE.PlaneGeometry(SW * 1.25, SH * 1.35);
  const shadowMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec2 vUv; void main(){ vec2 p = abs(vUv - .5) * 2.; float d = max(p.x, p.y); gl_FragColor = vec4(0., 0., 0., .22 * smoothstep(1., .55, d)); }`,
  });

  const S = RELEASES.map((r, i) => {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 4;
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: tex }, uTime: U.uTime, uGlitch: { value: 0 }, uAct: { value: 0 }, uAsp: { value: SW / SH }, uHover: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: screenFS, transparent: true,
    });
    const g = new THREE.Group();
    const m = new THREE.Mesh(geo, mat); g.add(m);
    const sh = new THREE.Mesh(shadowGeo, shadowMat); sh.position.set(.25, -.35, -.6); g.add(sh);
    scene.add(g);
    const draw = (t, lv, wv) => { ctx.save(); COVERS[i](ctx, r, t, lv, wv); ctx.restore(); tex.needsUpdate = true; };
    return { g, m, mat, draw };
  });
  const redrawAll = () => S.forEach(s => s.draw(0, 0, null));
  redrawAll();
  IMGS.forEach(im => im.addEventListener('load', redrawAll));
  document.fonts.ready.then(redrawAll);
  Promise.all([document.fonts.load(`900 40px Tektur`), document.fonts.load(`500 14px JBM`)]).then(redrawAll);

  /* --- пол: бегущие строки треклистов, как распечатка --- */
  {
    const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 1024;
    const c = cv.getContext('2d'); c.fillStyle = '#eceeef'; c.fillRect(0, 0, 2048, 1024);
    const words = RELEASES.flatMap(r => [r.cat, r.artist.toUpperCase(), r.title.toUpperCase(), ...r.tracks.map(x => x.toUpperCase()), `${r.bpm} BPM`]);
    c.font = `500 18px ${MONO}`; c.fillStyle = 'rgba(20,24,28,.2)';
    for (let y = 30; y < 1024; y += 34) {
      let x = (y * 37) % 160, s = '';
      while (s.length < 140) s += words[(Math.random() * words.length) | 0] + ' · ' + (Math.random() < .3 ? '0x' + ((Math.random() * 65535) | 0).toString(16) + ' · ' : '');
      c.fillText(s, x, y);
    }
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), new THREE.MeshBasicMaterial({ map: t, fog: true, depthWrite: false, depthTest: false }));
    floor.renderOrder = -10;                                       // пол — только фон: экраны уходят «под экран», а не в пол
    floor.rotation.x = -Math.PI / 2; floor.position.set(0, -2.9, -6);
    scene.add(floor);
    S.floorTex = t;
  }

  /* --- раскладка по дуге --- */
  const R = 7.5, DA = .5, u = new THREE.Vector2(.35, -.94).normalize(), v = new THREE.Vector2(-.94, -.35).normalize();
  function layout(f, mx, my, t) {
    S.forEach((s, i) => {
      const k = i - f, a = k * DA, sa = Math.sin(a), ca = 1 - Math.cos(a);
      const x = R * (u.x * sa + v.x * ca), y = R * (u.y * sa + v.y * ca);
      const act = Math.max(0, 1 - Math.abs(k));
      s.g.position.set(x, y + Math.sin(t * .8 + i) * .04, -Math.abs(k) * (MOB ? 1.6 : .35));
      s.g.rotation.set(-a * .55 + my * .12 * act, -a * .35 + mx * .2 * act, a * .42);
      s.mat.uniforms.uAct.value = act;
      s.vis = Math.abs(k) < 1.9;
      s.g.visible = s.vis;
    });
  }

  function resize(w, h) {
    const a = w / h; camera.aspect = a;
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const dist = Math.max(7.2, (SW + .8) / (2 * t * a) * (a < 1 ? 1.05 : 2.25));
    camera.position.set(a < 1 ? 0 : .5, a < 1 ? -.2 : .3, dist); camera.lookAt(a < 1 ? 0 : .5, a < 1 ? -.9 : -.45, 0);
    camera.updateProjectionMatrix();
  }

  let fs = 0, lastDraw = 0;
  function update(t, f, glitch, mx, my, hoverIdx) {
    U.uTime.value = t;
    fs += (f - fs) * .1;
    const vel = Math.abs(f - fs);
    layout(fs, mx, my, t);
    const [lv, wv] = level();
    const ai = Math.round(fs);
    S.forEach((s, i) => {
      s.mat.uniforms.uGlitch.value = Math.min(1, glitch + vel * 2.2 * (s.vis ? 1 : 0));
      s.mat.uniforms.uHover.value += ((hoverIdx === i ? 1 : 0) - s.mat.uniforms.uHover.value) * .15;
    });
    if (t - lastDraw > 1 / 30) {                               // живая обложка — только у активного экрана
      lastDraw = t;
      S[ai]?.draw(t, playing() === ai ? lv : 0, playing() === ai ? wv : null);
      const nb = fs > ai ? ai + 1 : ai - 1;
      if (vel > .02 && S[nb]) S[nb].draw(t, 0, null);
    }
    S.floorTex.offset.y = -t * .02 - fs * .25;
    return { ai, vel, lv };
  }
  const meshes = S.map(s => s.m);
  return { scene, camera, resize, update, meshes };
}
