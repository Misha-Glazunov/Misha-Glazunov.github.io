// «Красный Лёд»: манга-лента. Каждая панель знает свой прогресс p (0 — верх панели у нижнего края окна,
// 1 — низ панели у верхнего края) и смещение d от центра окна. Из них: параллакс слоёв (data-sp),
// сценки внутри панелей (data-fx), «растянутые пиксели» над кромкой при въезде, звукоподражания.
(() => {
const root = document.documentElement;
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp01 = x => Math.max(0, Math.min(1, x));
const ss = (a, b, x) => { x = clamp01((x - a) / (b - a)); return x * x * (3 - 2 * x); };

// letter-swap в меню и буквы заголовка
document.querySelectorAll('.ls').forEach(el => {
  const t = el.textContent; el.textContent = '';
  [...t].forEach((ch, i) => { const s = document.createElement('span'); const c = ch === ' ' ? ' ' : ch; s.textContent = c; s.dataset.c = c; s.style.setProperty('--i', i); el.append(s); });
});
let li = 0;
document.querySelectorAll('.p1 h1 .w').forEach(w => {
  const t = w.textContent; w.textContent = '';
  [...t].forEach(ch => { const s = document.createElement('span'); s.className = 'c'; s.textContent = ch; s.style.setProperty('--i', li++); w.append(s); });
});

// вступление: ждём шрифт и первый кадр
const first = document.querySelector('.p1 img.bg');
Promise.all([document.fonts ? document.fonts.ready : 0, first.decode ? first.decode().catch(() => 0) : 0])
  .then(() => setTimeout(() => root.classList.add('ready'), 250));
setTimeout(() => root.classList.add('ready'), 4000);   // страховка

const panels = [...document.querySelectorAll('.pn')].map(el => {
  const L = {}; el.querySelectorAll('.ly').forEach(i => (L[i.dataset.k + (i.classList.contains('x') ? 'X' : '')] = i));
  const str = el.querySelector('.str'), bg = el.querySelector('img.bg');
  if (str && bg) str.style.backgroundImage = `url(${bg.getAttribute('src')})`;
  return { el, fx: el.dataset.fx, art: el.querySelector('.stage .art'), stage: el.querySelector('.stage'), L, str,
    sp: [...el.querySelectorAll('[data-sp]')].filter(n => !n.classList.contains('art')), sfx: el.querySelector('.sfx'),
    glow: el.querySelector('.glow'), cv: el.querySelector('canvas'), on: true };
});
const io = new IntersectionObserver(es => es.forEach(e => { const p = panels.find(q => q.el === e.target); if (p) p.on = e.isIntersecting; }), { rootMargin: '30% 0px' });
panels.forEach(p => io.observe(p.el));

// ---------- частицы в вихре ----------
const P = [];
function ink(cv, w, h, n, burst) {
  for (let k = 0; k < n; k++) {
    const r = Math.random, a = r() * 6.283, sp = (burst ? 6 : 2) + r() * 7;
    P.push({ x: w * .55, y: h * .48, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, s: 2 + r() * 11, life: 1,
      c: r() < .65 ? '#111' : (r() < .75 ? '#3ee6e0' : '#e1251b') });
  }
}
function drawInk(cv, run, vel) {
  const ctx = cv.getContext('2d'), w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(devicePixelRatio || 1, 1.5);
  if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
  if (run) ink(cv, w, h, 1 + Math.min(6, Math.abs(vel) * 400) | 0, false);
  const cx = w * .55, cy = h * .48;
  for (let j = P.length - 1; j >= 0; j--) {
    const p = P[j], dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy) || 1;
    p.vx += -dy / d * .4; p.vy += dx / d * .4; p.vx *= .985; p.vy *= .985;    // закручиваем вихрем
    p.x += p.vx; p.y += p.vy - vel * h * .5; p.life -= .011;
    if (p.life <= 0 || p.x < -50 || p.x > w + 50 || p.y < -50 || p.y > h + 50) { P.splice(j, 1); continue; }
    ctx.globalAlpha = Math.min(1, p.life * 1.5); ctx.fillStyle = p.c;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(p.vy, p.vx));
    ctx.beginPath(); ctx.ellipse(0, 0, p.s * 1.9, p.s * .5, 0, 0, 7); ctx.fill(); ctx.restore();
  }
  ctx.globalAlpha = 1; if (P.length > 350) P.splice(0, P.length - 350);
}

// ---------- живое наливание (p3) ----------
// Координаты кадра 1920×1080 → пиксели .art (масштаб aw/1920). Бокал — слой 03_pour-glass-empty (640×841 в кадре
// с левого верхнего угла 1075,239); жидкость, струю, брызги, пузырьки и кромку рисуем поверх него.
const GX = 1075, GY = 239, MOUTH = [1230, 330];
const lerp = (a, b, t) => a + (b - a) * t;
const drops = [], bubs = [];
function pourDraw(q, p, now, glassDY, hk) {
  const cv = q.cv, w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(devicePixelRatio || 1, 1.5);
  if (!w) return;
  if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const c = cv.getContext('2d'), s = w / 1920, t = now / 1000;
  c.setTransform(dpr * s, 0, 0, dpr * s, 0, 0); c.clearRect(0, 0, 1920, 1080);
  const gy = glassDY / s;                                   // сдвиг бокала, в пикселях кадра
  const G = (x, y) => [GX + x, GY + y + gy];                // локальные коорд. бокала → кадр
  const lx = y => Math.max(6, 30 + (y - 390) * .98), rx = y => Math.min(634, 549 - (y - 390) * .76);

  // рука: translate(-14%,-10%)·(1-k) + rotate(-24°+30k) вокруг (100%,30%) слоя
  const hw = .5896 * 1920, hh = .5176 * 1080, hx = .0693 * 1920, hy = .0463 * 1080;
  const ox = hx + hw, oy = hy + hh * .3, th = (-24 + hk * 30) * Math.PI / 180;
  const dx = MOUTH[0] - ox, dy = MOUTH[1] - oy;
  const M = [ox + (1 - hk) * -.14 * hw + dx * Math.cos(th) - dy * Math.sin(th),
             oy + (1 - hk) * -.10 * hh + dx * Math.sin(th) + dy * Math.cos(th)];

  const lvl = ss(.34, .7, p);                               // 0 — пусто, 1 — полный бокал
  const sy = lerp(588, 352, lvl);                           // уровень в локальных коорд.
  const head = ss(.3, .37, p), tail = ss(.68, .75, p);      // струя: голова падает, потом отрывается хвост
  const flow = head * (1 - tail);
  const L = lx(sy), R = rx(sy), cx = (L + R) / 2, rw = (R - L) / 2, ry = Math.max(4, rw * .13);
  const wave = (k, a) => Math.sin(t * 3.1 + k * 6) * a + Math.sin(t * 5.3 - k * 9) * a * .5;

  // жидкость в чаше
  if (lvl > .01) {
    const S = G(0, 0);
    c.save(); c.translate(S[0], S[1]);
    c.beginPath(); c.moveTo(L, sy);
    for (let i = 0; i <= 20; i++) { const k = i / 20; c.lineTo(lerp(L, R, k), sy + wave(k, 2 + flow * 4)); }
    c.lineTo(rx(586), 586); c.quadraticCurveTo(312, 612, lx(586), 586); c.closePath();
    const g = c.createLinearGradient(0, sy, 0, 600);
    g.addColorStop(0, '#5ff0e6'); g.addColorStop(.5, '#27c4c3'); g.addColorStop(1, '#0f8c97');
    c.fillStyle = g; c.globalAlpha = .93; c.fill(); c.globalAlpha = 1;
    c.save(); c.clip();                                     // пузырьки — только внутри жидкости
    if (Math.random() < .35 + flow * .5) bubs.push({ x: lerp(L, R, Math.random()), y: 590, r: 1.5 + Math.random() * 4, v: .6 + Math.random() * 1.4, ph: Math.random() * 6 });
    for (let j = bubs.length - 1; j >= 0; j--) {
      const b = bubs[j]; b.y -= b.v; const x = b.x + Math.sin(t * 4 + b.ph) * 2;
      if (b.y < sy - 4) { bubs.splice(j, 1); continue; }
      c.beginPath(); c.arc(x, b.y, b.r, 0, 7); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 1.4; c.stroke();
    }
    if (bubs.length > 90) bubs.splice(0, bubs.length - 90);
    c.restore();
    // поверхность: светлый эллипс с рябью и чернильным контуром
    c.beginPath();
    for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, k = (Math.cos(a) + 1) / 2;
      c[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rw, sy + Math.sin(a) * ry + wave(k, 1.5 + flow * 3)); }
    c.fillStyle = '#a8f7ef'; c.fill(); c.strokeStyle = '#111'; c.lineWidth = 3; c.stroke();
    c.restore();
  }

  // струя: квадратичная кривая от горлышка к точке удара
  if (flow > 0 || (head > 0 && tail < 1)) {
    const S = G(cx - rw * .1, sy), C = [lerp(M[0], S[0], .75), M[1] + (S[1] - M[1]) * .12];
    const t0 = tail, t1 = head, N = 26, Lp = [], Rp = [];
    for (let i = 0; i <= N; i++) {
      const u = lerp(t0, t1, i / N), v = 1 - u;
      const x = v * v * M[0] + 2 * v * u * C[0] + u * u * S[0], y = v * v * M[1] + 2 * v * u * C[1] + u * u * S[1];
      const tx = 2 * v * (C[0] - M[0]) + 2 * u * (S[0] - C[0]), ty = 2 * v * (C[1] - M[1]) + 2 * u * (S[1] - C[1]);
      const n = Math.hypot(tx, ty) || 1, nx = -ty / n, ny = tx / n;
      const wd = (lerp(24, 15, u)) * (1 - tail * .55) + Math.sin(t * 14 - u * 18) * 2.2, wob = Math.sin(t * 9 - u * 12) * 3 * u;
      Lp.push([x + nx * (wd + wob), y + ny * (wd + wob)]); Rp.push([x - nx * (wd - wob), y - ny * (wd - wob)]);
    }
    c.beginPath(); Lp.forEach((q2, i) => c[i ? 'lineTo' : 'moveTo'](q2[0], q2[1])); Rp.reverse().forEach(q2 => c.lineTo(q2[0], q2[1])); c.closePath();
    c.fillStyle = '#3ee6e0'; c.fill(); c.strokeStyle = '#111'; c.lineWidth = 3; c.lineJoin = 'round'; c.stroke();
    c.beginPath(); Rp.reverse().forEach((q2, i) => { if (i % 2) return; const a = Lp[i];
      const x = lerp(a[0], q2[0], .3), y = lerp(a[1], q2[1], .3); c[i ? 'lineTo' : 'moveTo'](x, y); });
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 3; c.stroke();
    // брызги в точке удара, пока льётся
    if (flow > .5 && head >= 1 && Math.random() < .55) {
      const a = -Math.PI / 2 + (Math.random() - .5) * 2.4, v = 5 + Math.random() * 9;
      drops.push({ x: S[0], y: S[1] - 4, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 4 + Math.random() * 6, life: 1 });
    }
  }
  for (let j = drops.length - 1; j >= 0; j--) {
    const d = drops[j]; d.vy += .55; d.x += d.vx; d.y += d.vy; d.life -= .025;
    if (d.life <= 0 || d.y > G(0, sy)[1] + 6 && d.vy > 0) { drops.splice(j, 1); continue; }
    c.save(); c.translate(d.x, d.y); c.rotate(Math.atan2(d.vy, d.vx));
    c.beginPath(); c.ellipse(0, 0, d.r * (1 + Math.min(1.5, Math.hypot(d.vx, d.vy) / 8)), d.r * .8, 0, 0, 7);
    c.fillStyle = '#3ee6e0'; c.fill(); c.strokeStyle = '#111'; c.lineWidth = 2; c.stroke(); c.restore();
  }
  if (drops.length > 80) drops.splice(0, drops.length - 80);

  // стекло поверх: кромка-эллипс и блик
  const R0 = G(0, 0); c.save(); c.translate(R0[0], R0[1]);
  c.beginPath(); c.ellipse(320, 268, 314, 40, -.05, 0, 7); c.strokeStyle = '#111'; c.lineWidth = 4; c.stroke();
  c.beginPath(); c.ellipse(320, 268, 304, 32, -.05, .15, 2.9); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 3; c.stroke();
  c.beginPath(); c.moveTo(150, 300); c.lineTo(205, 300); c.lineTo(300, 575); c.lineTo(282, 578); c.closePath();
  c.fillStyle = 'rgba(255,255,255,.32)'; c.fill();
  c.restore();
}

// ---------- живой воздух в панелях: туман, искры, пузырьки, осколки, пар, капли, ветер ----------
// Всё в координатах кадра 1920×1080, холст лежит внутри .art и двигается вместе с параллаксом.
const R = (a, b) => a + Math.random() * (b - a);
const puff = (() => {                 // мягкое пятно тумана — один раз рисуем в спрайт
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(242,234,217,.9)'); g.addColorStop(.5, 'rgba(242,234,217,.35)'); g.addColorStop(1, 'rgba(242,234,217,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); return c;
})();
const AMB = {
  hero:    [['mist', [0, 1920, 760, 1080], 16], ['mote', [1040, 230], 150, '#3ee6e0']],
  punch:   [['fizz', [420, 1780, 760, 1070], .9], ['mote', [1440, 330], 260, '#ffffff'], ['shards', [1440, 600], .48]],
  bottles: [['mote', [705, 420], 90, '#ffffff', .5], ['mote', [975, 420], 90, '#ffffff', .5], ['mote', [1195, 420], 90, '#ffffff', .5], ['drip', [[640, 790], [880, 1060], [1110, 1270]], [560, 930]],
            ['mist', [0, 1920, 880, 1080], 10]],
  toast:   [['wind', 46], ['mote', [724, 515], 60, '#3ee6e0']],
  fin:     [['mote', [960, 400], 700, '#3ee6e0']],
};
function ambInit(q) {
  const cfg = AMB[q.fx]; if (!cfg || !q.art) return;
  const cv = document.createElement('canvas'); cv.className = 'amb'; cv.setAttribute('aria-hidden', 'true'); q.art.append(cv);
  q.amb = { cv, cfg, P: [], lastP: -1, mist: [] };
  cfg.filter(e => e[0] === 'mist').forEach(e => { const [, b, n] = e;
    for (let i = 0; i < n; i++) q.amb.mist.push({ x: R(b[0], b[1]), y: R(b[2], b[3]), s: R(160, 380), v: R(.15, .5) * (Math.random() < .5 ? -1 : 1), ph: R(0, 6), b }); });
}
function ambDraw(q, p, now, vel) {
  const A = q.amb, cv = A.cv, w = cv.clientWidth, h = cv.clientHeight; if (!w) return;
  const dpr = Math.min(devicePixelRatio || 1, 1.25);
  if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const c = cv.getContext('2d'), s = w / 1920, t = now / 1000, P = A.P, push = vel * 900;
  c.setTransform(dpr * s, 0, 0, dpr * s, 0, 0); c.clearRect(0, 0, 1920, 1080);
  // туман: большие мягкие пятна медленно плывут и «дышат», на прокрутке их сдувает
  for (const m of A.mist) {
    m.x += m.v + push * .02; const b = m.b;
    if (m.x < b[0] - m.s) m.x = b[1] + m.s * .5; if (m.x > b[1] + m.s) m.x = b[0] - m.s * .5;
    const k = 1 + Math.sin(t * .7 + m.ph) * .12, sz = m.s * k;
    c.globalAlpha = .6 + Math.sin(t * .5 + m.ph) * .15;
    c.drawImage(puff, m.x - sz, m.y - sz * .55 - push * .05, sz * 2, sz * 1.1);
  }
  c.globalAlpha = 1;
  for (const e of A.cfg) {
    const k = e[0];
    if (k === 'mote' && p > (e[4] || 0) && Math.random() < .5) { const r = e[2], a = R(0, 6.28), d = R(0, r);
      P.push({ k, x: e[1][0] + Math.cos(a) * d, y: e[1][1] + Math.sin(a) * d * .7, vx: R(-.3, .3), vy: R(-1.1, -.3), life: 1, dl: R(.006, .014), s: R(4, 11), c: e[3], ph: R(0, 6) }); }
    if (k === 'fizz' && Math.random() < e[2]) { const b = e[1];
      P.push({ k, x: R(b[0], b[1]), y: b[3], vx: 0, vy: -R(.8, 2.4), life: 1, dl: .004, s: R(2, 7), top: b[2], ph: R(0, 6) }); }
    if (k === 'vapor' && p > .5 && Math.random() < .45) { const pt = e[1][Math.random() * e[1].length | 0];
      P.push({ k, x: pt[0] + R(-14, 14), y: pt[1], vx: R(-.6, .6), vy: R(-1.4, -.5), life: 1, dl: R(.006, .012), s: R(24, 46), ph: R(0, 6) }); }
    if (k === 'drip' && p > .55 && Math.random() < .03) { const xr = e[1][Math.random() * e[1].length | 0];
      P.push({ k, x: R(xr[0], xr[1]), y: R(e[2][0], e[2][0] + 160), vx: 0, vy: 0, life: 1, dl: 0, s: R(4, 7), bot: e[2][1], wait: R(20, 90) }); }
    if (k === 'wind' && Math.random() < .9) {
      P.push({ k, x: R(1920, 2050), y: R(0, 1080), vx: -R(4, 11), vy: R(-.6, .6), life: 1, dl: R(.002, .006), s: R(2, 7), line: Math.random() < .12, ph: R(0, 6),
        c: Math.random() < .7 ? '#111' : '#f2ead9' }); }
    if (k === 'shards') {             // перешли через момент удара — лёд разлетается
      const tr = e[2];
      if (A.lastP >= 0 && (A.lastP - tr) * (p - tr) < 0) for (let i = 0; i < 40; i++) { const a = R(-3.0, -.1), v = R(10, 30);
        P.push({ k, x: e[1][0] + R(-60, 60), y: e[1][1] + R(-40, 40), vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, dl: R(.01, .02), s: R(16, 46), r: R(0, 6), vr: R(-.3, .3) }); }
      A.lastP = p;
    }
  }
  for (let j = P.length - 1; j >= 0; j--) {
    const o = P[j]; o.life -= o.dl;
    if (o.k === 'drip') {           // капля конденсата: висит, потом срывается и катится вниз
      if (o.wait > 0) o.wait--; else { o.vy = Math.min(o.vy + .08, 4.5); o.y += o.vy; }
      if (o.y > o.bot) { P.splice(j, 1); continue; }
      c.beginPath(); c.ellipse(o.x, o.y, o.s * .7, o.s * (1 + o.vy * .25), 0, 0, 7);
      c.fillStyle = 'rgba(255,255,255,.55)'; c.fill(); c.strokeStyle = 'rgba(17,17,17,.7)'; c.lineWidth = 1.6; c.stroke();
      if (o.vy > 1) { c.beginPath(); c.moveTo(o.x, o.y - o.s * 2); c.lineTo(o.x, o.y - o.s * 2 - o.vy * 14); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2; c.stroke(); }
      continue;
    }
    if (o.k === 'shards') o.vy += .7, o.r += o.vr;
    o.x += o.vx + (o.k === 'mote' || o.k === 'vapor' ? Math.sin(t * 2 + o.ph) * .4 : 0);
    o.y += o.vy - push * (o.k === 'wind' ? .02 : .06);
    if (o.life <= 0 || o.x < -150 || o.y < -150 || o.y > 1250 || (o.k === 'fizz' && o.y < o.top)) { P.splice(j, 1); continue; }
    const al = Math.min(1, o.life * 2);
    if (o.k === 'mote') {           // искра-крестик, мерцает
      const tw = .5 + .5 * Math.sin(t * 9 + o.ph), z = o.s * (.6 + tw * .6);
      c.globalAlpha = al * (.5 + tw * .5); c.strokeStyle = o.c; c.lineWidth = 2.2;
      c.beginPath(); c.moveTo(o.x - z, o.y); c.lineTo(o.x + z, o.y); c.moveTo(o.x, o.y - z); c.lineTo(o.x, o.y + z); c.stroke();
    } else if (o.k === 'fizz') {
      c.globalAlpha = .8; c.beginPath(); c.arc(o.x + Math.sin(t * 5 + o.ph) * 2, o.y, o.s, 0, 7);
      c.strokeStyle = '#fff'; c.lineWidth = 1.6; c.stroke();
    } else if (o.k === 'vapor') {
      const z = o.s * (2.4 - o.life * 1.4); c.globalAlpha = o.life * .8; o.vx *= .99;
      c.drawImage(puff, o.x - z, o.y - z, z * 2, z * 2);
    } else if (o.k === 'shards') {
      c.globalAlpha = al; c.save(); c.translate(o.x, o.y); c.rotate(o.r);
      c.beginPath(); c.moveTo(0, -o.s); c.lineTo(o.s * .55, o.s * .4); c.lineTo(-o.s * .45, o.s * .6); c.closePath();
      c.fillStyle = Math.random() < .03 ? '#3ee6e0' : '#eaffff'; c.fill(); c.strokeStyle = '#111'; c.lineWidth = 2.4; c.stroke(); c.restore();
    } else if (o.k === 'wind') {
      c.globalAlpha = al * .8;
      if (o.line) { c.strokeStyle = '#111'; c.lineWidth = 2; c.beginPath(); c.moveTo(o.x, o.y); c.lineTo(o.x + 90 + o.s * 20, o.y + o.vy * 8); c.stroke(); }
      else { c.fillStyle = o.c; c.save(); c.translate(o.x, o.y); c.rotate(t * 3 + o.ph); c.fillRect(-o.s / 2, -o.s / 2, o.s, o.s * .6); c.restore(); }
    }
  }
  c.globalAlpha = 1; if (P.length > 420) P.splice(0, P.length - 420);
}

if (!RM) panels.forEach(ambInit);

// ---------- сценки внутри панелей ----------
const T = (el, v) => { if (el) el.style.transform = v; };
const FX = {
  hero(q, p, d, now) {        // бармен идёт на зрителя, бутылка светится
    const k = ss(.35, .85, p);
    T(q.L.man, `translate3d(0,${-k * 6}%,0) scale(${1 + k * .45})`);
    q.glow.style.setProperty('--g', (.45 + .2 * Math.sin(now / 520)) * (1 - k * .8));
  },
  pan(q, p) {                 // полоса с глазами медленно едет вбок
    return `translate3d(${(p - .5) * -6}%,0,0)`;
  },
  pour(q, p, d, now) {                // рука наклоняет бутылку
    const k = ss(.15, .6, p);
    T(q.L.hand, `translate3d(${(1 - k) * -14}%,${(1 - k) * -10}%,0) rotate(${-24 + k * 30}deg)`);
    const gk = 1 - ss(.1, .5, p);
    T(q.L.glass, `translate3d(0,${gk * 14}%,0)`);
    if (q.cv) pourDraw(q, p, now, gk * .14 * q.L.glass.offsetHeight, k);
    return `scale(${1 + p * .08})`;
  },
  punch(q, p, d, now) {       // удар: кадр влетает с увеличения, на «дзынь» трясётся
    const k = ss(.15, .5, p), hit = p > .45 && p < .58 ? Math.sin(now / 18) * 6 * (1 - Math.abs(p - .5) * 10) : 0;
    return `translate3d(${hit}px,${hit * .5}px,0) scale(${1.45 - k * .45 + p * .06})`;
  },
  vortex(q, p, d, now, vel) { // вихрь крутится, герой пролетает сквозь
    const k = ss(.1, .9, p);
    T(q.L.hero, `translate3d(${(k - .5) * 40}%,${(.5 - k) * 46}%,0) rotate(${(k - .5) * 22}deg) scale(${.85 + k * .35})`);
    if (q.cv) drawInk(q.cv, p > .15 && p < .85, vel);
    return `rotate(${(p - .5) * 9}deg) scale(${1.04 + p * .16})`;
  },
  bottles(q, p) {             // бутылки выезжают снизу по очереди
    ['b1', 'b2', 'b3'].forEach((b, i) => { const k = ss(.08 + i * .06, .4 + i * .06, p);
      T(q.L[b], `translate3d(0,${(1 - k) * 85}%,0) rotate(${(1 - k) * (i - 1) * 8}deg)`); });
    return `scale(${1.02 + p * .07})`;
  },
  fin(q, p) {                 // финал: глаза медленно приближаются
    return `scale(${1.02 + p * .14})`;
  },
  toast(q, p) {               // пончо голубеет снизу вверх
    const k = ss(.3, .72, p);
    q.L.manX.style.setProperty('--cl', `${(1 - k) * 100}%`);
    const m = `translate3d(0,${(.5 - p) * 8}%,0) scale(${1 + p * .1})`;
    T(q.L.man, m); T(q.L.manX, m);
    return `scale(${1.02 + p * .06})`;
  },
};

let vh = innerHeight, lastY = scrollY, vel = 0;
addEventListener('resize', () => { vh = innerHeight; });
function tick(now) {
  requestAnimationFrame(tick);
  const dy = (scrollY - lastY) / vh; lastY = scrollY; vel += (Math.max(-.08, Math.min(.08, dy)) - vel) * .25;
  for (const q of panels) {
    if (!q.on) continue;
    const r = q.el.getBoundingClientRect();
    const p = clamp01((vh - r.top) / (vh + r.height)), d = r.top + r.height / 2 - vh / 2;
    if (RM) { if (q.fx === 'pour' && q.cv && !q.still) { q.still = 1; setTimeout(() => pourDraw(q, .66, 0, 0, 1), 500); } continue; }
    q.sp.forEach(n => T(n, `translate3d(0,${d * +n.dataset.sp}px,0)`));
    const extra = FX[q.fx] ? FX[q.fx](q, p, d, now, vel) || '' : '';
    T(q.art, `translate3d(0,${d * +(q.art.dataset.sp || 0)}px,0) ${extra}`);
    if (q.amb) ambDraw(q, p, now, vel);
    if (q.sfx) q.sfx.classList.toggle('on', p > .38 && p < .74);
    if (q.str) {               // «растянутые пиксели» при въезде панели снизу
      const k = clamp01((r.top - vh * .2) / (vh * .8));
      const s = k > 0 && k < 1 ? Math.pow(Math.sin(k * Math.PI), .8) * (.55 + Math.min(.9, Math.abs(vel) * 25)) : 0;
      q.str.style.transform = `scaleY(${s.toFixed(3)})`;
    }
  }
}
requestAnimationFrame(tick);
})();
