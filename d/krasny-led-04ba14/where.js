// «Где попробовать»: бар ↔ метка на карте подсвечиваются вместе; панели влетают при появлении блока.
// Оживление: блок сам перебирает бары, пока его не трогают; между метками пробегает капля по чернильному
// маршруту и разбрызгивается; на баре выскакивает звук; у каждого бара живой статус «открыто / закроется через».
(() => {
const sec = document.getElementById('where'); if (!sec) return;
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const bars = [...sec.querySelectorAll('.bar')], pins = [...sec.querySelectorAll('.pin')];
const svg = sec.querySelector('.map svg'), NS = 'http://www.w3.org/2000/svg';
const at = i => { const m = pins[i].getAttribute('transform').match(/[-\d.]+/g); return [+m[0], +m[1]]; };
const mk = (tag, attrs, parent = svg) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent.append(e); return e; };
const SFX = ['ПШШ!', 'ДЗЫНЬ!', 'БУЛЬ!', 'ХРУСТЬ!', 'ВЖУХ!', 'ЧПОК!'];
let cur = -1;

function route(a, b) {            // чернильный маршрут от метки к метке + капля по нему + брызги в конце
  const [x1, y1] = at(a), [x2, y2] = at(b), mx = (x1 + x2) / 2 + (y2 - y1) * .35, my = (y1 + y2) / 2 - (x2 - x1) * .35;
  const d = `M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}`;
  const g = mk('g', { class: 'rt' }); svg.insertBefore(g, pins[0]);
  mk('path', { d, pathLength: 1, class: 'rt-l' }, g);
  const drop = mk('circle', { r: 6, class: 'rt-d' }, g);
  const mo = mk('animateMotion', { dur: '.6s', path: d, fill: 'freeze', begin: 'indefinite' }, drop);
  mo.beginElement();
  setTimeout(() => {              // брызги
    for (let k = 0; k < 7; k++) { const a2 = k / 7 * 6.28 + Math.random() * .5, r = 16 + Math.random() * 16;
      const s = mk('circle', { cx: x2, cy: y2, r: 2.5 + Math.random() * 3, class: 'rt-s' }, g);
      s.style.setProperty('--dx', `${Math.cos(a2) * r}px`); s.style.setProperty('--dy', `${Math.sin(a2) * r}px`); }
  }, 560);
  setTimeout(() => g.classList.add('out'), 1500); setTimeout(() => g.remove(), 2200);
}
function pop(bar) {               // звукоподражание выскакивает из угла панели
  bar.querySelector('.pop')?.remove();
  const b = document.createElement('b'); b.className = 'pop'; b.setAttribute('aria-hidden', 'true');
  b.textContent = SFX[Math.random() * SFX.length | 0]; b.style.setProperty('--r', `${(Math.random() * 16 - 8).toFixed(1)}deg`);
  bar.append(b); setTimeout(() => b.remove(), 1300);
}
const pick = i => {
  if (i === cur) return;
  if (cur >= 0 && !RM) route(cur, i);
  cur = i;
  bars.forEach(b => b.classList.toggle('on', +b.dataset.i === i)); pins.forEach(p => p.classList.toggle('on', +p.dataset.i === i));
  if (!RM) pop(bars.find(b => +b.dataset.i === i));
};

// сам перебирает бары, пока блок на экране и его не трогали последние 8 секунд
let seen = false, touched = 0;
new IntersectionObserver(([e]) => {
  seen = e.isIntersecting;
  if (seen && !sec.classList.contains('in')) { sec.classList.add('in'); setTimeout(() => pick(0), 900); }
}, { threshold: .2 }).observe(sec);
if (!RM) setInterval(() => { if (seen && cur >= 0 && Date.now() - touched > 8000) pick((cur + 1) % bars.length); }, 3200);
for (const el of [...bars, ...pins]) {
  const i = +el.dataset.i, go = () => { touched = Date.now(); pick(i); };
  el.addEventListener('pointerenter', go); el.addEventListener('click', go); el.addEventListener('focus', go);
}

// живой статус по текущему времени: бары открываются в 12:00, закрываются по «до ЧЧ:ММ»; «24/7» — всегда открыто
const live = bars.map(b => { const s = document.createElement('span'); s.className = 'live'; b.querySelector('.n').after(s);
  const m = b.querySelector('.n').textContent.match(/до (\d\d):(\d\d)/); return { s, close: m ? +m[1] * 60 + +m[2] : -1 }; });   // без «до ЧЧ:ММ» — круглосуточно
function tickLive() {
  const d = new Date(), now = d.getHours() * 60 + d.getMinutes(), open = 12 * 60;
  for (const { s, close } of live) {
    if (close < 0) { s.textContent = 'открыто · круглосуточно'; continue; }
    const c = close <= open ? close + 1440 : close, m = now < open && now + 1440 < c ? now + 1440 : now;
    const isOpen = m >= open && m < c, left = isOpen ? c - m : (open - now + 1440) % 1440;
    const t = left >= 60 ? `${left / 60 | 0} ч ${left % 60} мин` : `${left} мин`;
    s.classList.toggle('off', !isOpen);
    s.textContent = isOpen ? `открыто · закроется через ${t}` : 'закрыто · откроется в 12:00';
  }
}
tickLive(); setInterval(tickLive, 30000);
})();
