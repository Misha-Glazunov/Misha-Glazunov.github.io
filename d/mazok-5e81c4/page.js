// Стол художника, холст посетителя и простой каталог для устройств без 3D. От сцены не зависит.
import { WORKS } from './works.js';
const $ = s => document.querySelector(s);
import { calm } from './smooth.js';
export { calm };
const coarse = matchMedia('(pointer:coarse)').matches;

// каталог без 3D: рисуется, только если сцена не запустилась
const flatList = () => { if (!document.body.classList.contains('flat') || $('#grid').children.length) return;
  $('#grid').innerHTML = WORKS.map(w => `<li><img src="${w.img.replace('works/', 'works/m/')}" alt="${w.t}" loading="lazy" width="${w.w * 10}" height="${w.h * 10}"><b>${w.t}</b><span>${w.w} × ${w.h} см, ${w.y}</span></li>`).join(''); };
new MutationObserver(flatList).observe(document.body, { attributes: true, attributeFilter: ['class'] });

// стол: вещи съезжаются при появлении, мышью их можно двигать
const table = $('#about'); let z = 10;
new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { table.classList.add('in'); o.disconnect(); } }, { threshold: .18 }).observe(table);
if (!coarse) table.querySelectorAll('.th').forEach(el => { let x = 0, y = 0;
  const drop = () => { el.onpointermove = null; el.classList.remove('held'); };
  el.addEventListener('pointerdown', e => { if (e.button || e.target.closest('.t')) return; const sx = e.clientX - x, sy = e.clientY - y; el.setPointerCapture(e.pointerId); el.style.zIndex = ++z; el.classList.add('held');
    el.onpointermove = m => { x = m.clientX - sx; y = m.clientY - sy; el.style.translate = `${x}px ${y}px`; }; });
  el.addEventListener('pointerup', drop); el.addEventListener('pointercancel', drop); });

// холст посетителя грузится, когда до него недалеко
new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); import('./easel.js').then(m => m.start($('#contact'), $('#play'), WORKS, { calm, coarse })); } }, { rootMargin: '60% 0px' }).observe($('#contact'));
