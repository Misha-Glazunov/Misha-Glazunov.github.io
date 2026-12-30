/* Картинки: цвета групп, рендеры товаров и поддона (исходники в 3d/). */
const C={Стаканы:'var(--group-cups,#1f7a8c)',Крышки:'var(--group-lids,#6b5ca5)',Коробки:'var(--group-boxes,#c0803a)',Пакеты:'var(--group-bags,#8a6d3b)',Салфетки:'var(--group-napkins,#d1495b)',Сиропы:'var(--group-syrups,#5b8c3a)',Разобрать:'var(--color-error-text,#a93010)'};
const IMG=document.currentScript.src.replace(/[^/]*$/,'')+'img/'; // рендеры лежат рядом с прототипом, откуда бы его ни подключили
const LOGO=KOROB.svg(150,27);
// внутри группы один масштаб: стакан 100 мл заметно меньше стакана 450 мл
const glyph=(p,small)=>`<img class="pr" src="${IMG}${p.sku}${small?'_s':''}.webp" width="${small?132:400}" height="${small?132:400}" alt="" decoding="async" style="--c:${C[p.group]}">`;
// число на картинке равно числу коробок в заказе; белые рамки — свободные места в верхнем слое
function pallet(t){const n=t&&t%Order.PALLET===0?Order.PALLET:t%Order.PALLET;return `<div class="stage"><img src="${IMG}pal_${String(n).padStart(2,'0')}.webp" width="600" height="600" alt="На поддоне ${n} коробок из ${Order.PALLET}"></div>`}
