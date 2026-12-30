// Живой знак «Короб»: слово упаковывается в коробку любых пропорций, толщина линий внутри раскладки постоянная.
const KOROB = (() => {
  // раскладка по пропорциям коробки; числа — доли высоты рядов и ширины букв
  const plan = r => r > 2.3 ? [[1, [[0, .95], [1, 1.75], [2, .85], [3, 1.05], [4, 1.35]]]]
    : r > .78 ? [[.86, [[0, 1], [1, 1.75]]], [1, [[2, .95], [3, .9], [4, 1.35]]]]
    : r > .34 ? [[.9, [[0, 1], [1, 1.15]]], [1.35, [[2, 1.1], [3, .9]]], [.95, [[4, 1]]]]
    : [[1, [[0, 1]]], [.7, [[1, 1]]], [1.15, [[2, 1]]], [.7, [[3, 1]]], [1.1, [[4, 1]]]];
  function cells(W, H) {
    const P = plan(W / H), g = Math.max(1, Math.min(H / P.length, W / P[0][1].length) * .055), out = [], hs = P.reduce((a, r) => a + r[0], 0); let y = 0;
    for (const [rh, row] of P) { const h = (H - g * (P.length - 1)) * rh / hs, ws = row.reduce((a, q) => a + q[1], 0); let x = 0;
      for (const [i, k] of row) { const w = (W - g * (row.length - 1)) * k / ws; out[i] = { x, y, w, h }; x += w + g; } y += h + g; }
    return out;
  }
  const weight = c => Math.min(...c.map((q, i) => Math.min(q.h / (i === 4 ? 4.75 : 3.6), q.w / 2.75)));
  const R = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  // части букв не накладываются: при печати в Blender наложение даёт пятна
  // обрезка выпуклого многоугольника рамкой буквы
  const clip = (p, x0, y0, x1, y1) => [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]].reduce((p, [k, v, s]) => p.flatMap((b, i) => {
    const a = p[(i || p.length) - 1], A = (a[k] - v) * s, B = (b[k] - v) * s, m = () => { const t = A / (A - B); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
    return B >= 0 ? A >= 0 ? [b] : [m(), b] : A >= 0 ? [m()] : [];
  }), p);
  function letter(i, { x, y, w, h }, s) {
    const stem = R(x, y, s, h), ring = (y, h) => [R(x, y, w, s), R(x, y + h - s, w, s), R(x, y + s, s, h - 2 * s), R(x + w - s, y + s, s, h - 2 * s)];
    if (i === 1 || i === 3) return ring(y, h);
    if (i === 2) { const b = Math.min(Math.max(h * .66, 2 * s + (h - 2 * s) * .45), h - s * .7); return [...ring(y, b), R(x, y + b, s, h - b)]; }
    if (i === 4) { const gap = Math.max((h - 3 * s) * .4, s * .5); return [R(x, y, w - s * .25, s), R(x, y + s, s, gap), ...ring(y + s + gap, h - s - gap)]; }
    const cx = x + s * 1.05, cy = y + h / 2, dx = w - s * 1.61, dy = h / 2 - s * .42, l = Math.hypot(dx, dy), nx = dy / l * s / 2, ny = dx / l * s / 2, m = s / 2 * l / dy, ex = cx + dx * 3, ey = dy * 3;
    const up = [[cx - m, cy], [ex - nx, cy - ey - ny], [ex + nx, cy - ey + ny], [cx + m, cy]], down = up.map(([a, b]) => [a, 2 * cy - b]).reverse();
    return [stem, clip(up, x + s, y, x + w, y + h), clip(down, x + s, y, x + w, y + h)];
  }
  const polys = (c, s) => c.flatMap((q, i) => letter(i, q, s)), of = (W, H) => { const c = cells(W, H); return polys(c, weight(c)); };
  const path = p => p.map(a => 'M' + a.map(q => q.map(v => +v.toFixed(2)).join(' ')).join('L') + 'z').join('');
  const svg = (W, H) => `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Короб"><path fill="currentColor" d="${path(of(W, H))}"/></svg>`;
  function draw(e, W, H, c, s) { if (!e.firstChild) e.innerHTML = '<path fill="currentColor"/>'; e.setAttribute('viewBox', `0 0 ${W} ${H}`); e.firstChild.setAttribute('d', path(polys(c, s))); }
  return { cells, weight, draw, of, letter, path, svg, put: (e, W, H) => { const c = cells(W, H); draw(e, W, H, c, weight(c)); } };
})();
if (typeof module !== 'undefined') module.exports = KOROB;
