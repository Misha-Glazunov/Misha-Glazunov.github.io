// «Вкусы»: карточка «открывается» — цвет заливает её кругом из точки входа курсора, бутылка тянется к мыши.
// Телефон: открыта та карточка, что в середине экрана.
(() => {
const sec = document.getElementById('tastes'); if (!sec) return;
const cards = [...sec.querySelectorAll('.tc')];
const FINE = matchMedia('(pointer:fine)').matches;

new IntersectionObserver(([e], o) => { if (e.isIntersecting) { sec.classList.add('in'); o.disconnect();
  if (FINE) setTimeout(() => { if (!cards.some(c => c.classList.contains('on'))) open(cards[0]); }, 900); } },
  { threshold: .25 }).observe(sec);

function open(c, x, y) {
  if (x != null) { c.style.setProperty('--x', x + '%'); c.style.setProperty('--y', y + '%'); }
  cards.forEach(k => k.classList.toggle('on', k === c));
}
const at = (c, e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 100, (e.clientY - r.top) / r.height * 100]; };

cards.forEach(c => {
  const bt = c.querySelector('.bt');
  if (FINE) {
    c.addEventListener('pointerenter', e => open(c, ...at(c, e)));
    c.addEventListener('pointermove', e => { const [x, y] = at(c, e);
      bt.style.setProperty('--rot', ((x - 50) * .22).toFixed(1) + 'deg'); bt.style.setProperty('--fy', ((y - 45) * .2).toFixed(1) + 'px'); });
    c.addEventListener('pointerleave', () => { bt.style.setProperty('--rot', '0deg'); bt.style.setProperty('--fy', '0px'); });
  }
  c.addEventListener('click', e => { if (!e.target.closest('a')) open(c, ...at(c, e)); });
  c.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(c); } });
  c.addEventListener('focus', () => open(c));
});

if (!FINE) {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) open(e.target, 50, 40); }), { rootMargin: '-45% 0px -45% 0px' });
  cards.forEach(c => io.observe(c));
}
})();

// пузырьки в открытой карточке: 14 штук на CSS, разброс задаём один раз
document.querySelectorAll('.tc').forEach(card => {
  const f = document.createElement('div'); f.className = 'fz'; f.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 14; i++) {
    const b = document.createElement('i');
    b.style.cssText = `--x:${(8 + Math.random() * 84).toFixed(1)}%;--s:${(5 + Math.random() * 12).toFixed(0)}px;--d:${(2.4 + Math.random() * 3).toFixed(2)}s;--w:${(-1 - Math.random() * 5).toFixed(2)}s`;
    f.append(b);
  }
  card.querySelector('.blob').after(f);
});
