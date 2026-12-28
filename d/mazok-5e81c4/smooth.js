// Плавная прокрутка: колесо и переходы по ссылкам. На тачскринах остаётся родная инерция.
export const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
let cur = 0, goal = 0, tween = null, run = false, last = 0, set = 0;
const max = () => document.documentElement.scrollHeight - innerHeight, fit = v => Math.max(0, Math.min(max(), v));
function step(n) {
  if (!run) return; if (Math.abs(scrollY - set) > 3) { run = false; tween = null; return; }          // страницу двигает кто-то ещё: клавиши, полоса прокрутки
  const dt = Math.min(.05, (n - last) / 1000); last = n;
  if (tween) { const t = Math.min(1, (n - tween.t) / tween.ms), e = t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2; cur = tween.a + (goal - tween.a) * e; if (t === 1) tween = null; }
  else cur += (goal - cur) * (1 - Math.exp(-dt * 6.5));
  if (!tween && Math.abs(goal - cur) < .4) { cur = goal; run = false; }
  scrollTo({ top: cur, behavior: 'instant' }); set = scrollY; if (run) requestAnimationFrame(step);
}
const start = () => { if (run) return; run = true; set = scrollY; last = performance.now(); requestAnimationFrame(step); };
export function glide(y, ms) {
  y = fit(y); if (calm) return scrollTo({ top: y, behavior: 'instant' });
  cur = scrollY; goal = y; tween = { a: cur, t: performance.now(), ms: ms ?? Math.min(1900, 650 + Math.abs(y - cur) * .22) }; start();
}
export const stop = () => { run = false; tween = null; };
if (!calm) addEventListener('wheel', e => {
  if (e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; e.preventDefault();
  if (!run || tween) { cur = goal = scrollY; tween = null; } goal = fit(goal + e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerHeight : 1)); start();
}, { passive: false });
addEventListener('pointerdown', e => { if (e.pointerType === 'touch') stop(); });
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]:not([data-go])'), el = a && a.hash.length > 1 && document.querySelector(a.hash); if (el && !e.defaultPrevented) { e.preventDefault(); glide(el.getBoundingClientRect().top + scrollY); } });
