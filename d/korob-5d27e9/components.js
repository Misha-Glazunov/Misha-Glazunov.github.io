/* Компоненты «Короба». Каждый — функция, которая возвращает разметку. Стили в system.css, рисунки в graphics.js, расчёты в logic.js.
   Действия размечены data-act, обработку подключает экран. */
const UI = (() => {
  const O = Order, NB = '\u00a0';
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const num = n => n.toLocaleString('ru-RU'), rub = k => (k / 100).toLocaleString('ru-RU', { minimumFractionDigits: 2 }) + NB + '₽', rub0 = k => num(Math.round(k / 100)) + NB + '₽';
  const plural = (n, a, b, c) => num(n) + NB + (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? b : c);
  const btn = (text, act, o = {}) => `<button type="button" class="btn ${o.cls || ''}" data-act="${act}" ${o.data || ''} ${o.label ? `aria-label="${esc(o.label)}"` : ''}>${esc(text)}</button>`;
  // недоступная кнопка остаётся в обходе Tab и объясняет причину
  let uid = 0;
  const Disabled = (text, why, cls = '') => { const id = 'why' + ++uid; return `<span class="with-reason"><button type="button" class="btn ${cls}" aria-disabled="true" aria-describedby="${id}">${esc(text)}</button><small id="${id}">${esc(why)}</small></span>`; };

  const ProductSilhouette = (p, small) => p ? glyph(p, small) : '';

  // Доплата — сколько денег добавить к заказу. Экономия — сколько сберегла новая цена на всём объёме. Это разные числа.
  const saving = (r, n) => (O.price(r) - n.price) * n.to;
  function PriceTierHint(r, { full = false } = {}) {
    if (O.issue(r)) return '';
    const n = O.next(r), u = O.get(r.sku).unit;
    if (!n) return full ? '<p class="meta">Лучшая цена, следующей ступени нет.</p>' : '<span class="hint">Лучшая цена</span>';
    const gain = n.extra < 0;
    if (full) return `<dl class="facts"><dt>Сейчас</dt><dd>${num(r.qty)} ${u} по ${rub(O.price(r))}</dd><dt>Следующая ступень</dt><dd>от ${num(n.from)} ${u}</dd><dt>Нужно добавить</dt><dd>${num(n.add)} ${u}</dd><dt>Новая цена</dt><dd>${rub(n.price)}/${u}</dd><dt>Доплата за закупку</dt><dd>${gain ? 'не нужна' : rub0(n.extra)}</dd><dt>Экономия на цене</dt><dd>${rub0(saving(r, n))}</dd>${gain ? `<dt class="gain">Заказ станет дешевле</dt><dd class="gain">на ${rub0(-n.extra)}</dd>` : ''}</dl>`;
    if (!n.near) return `<span class="hint">От ${num(n.from)} ${u}: ${rub(n.price)}</span>`;
    return `<span class="hint ${gain ? 'hint--gain' : ''}"><b>${num(r.qty)} → ${num(n.to)} ${u} по ${rub(n.price)}</b>+${num(n.add)} ${u}: ${gain ? `заказ дешевле на ${rub0(-n.extra)}` : `доплата ${rub0(n.extra)}, экономия ${rub0(saving(r, n))}`}</span>`;
  }

  const FLAG = { unknown: 'Не нашли товар', out: 'Нет в наличии', multiple: 'Не та упаковка', qty: 'Нет количества' };
  const COLS = '<colgroup><col class="c-g"><col><col class="c-q"><col class="c-p"><col class="c-s"><col class="c-t"><col class="c-a"></colgroup>';
  const HEAD = '<thead role="rowgroup"><tr role="row"><th role="columnheader" colspan="2">Товар</th><th role="columnheader" class="n">Количество</th><th role="columnheader" class="n">Цена</th><th role="columnheader" class="n">Сумма</th><th role="columnheader">Следующая цена</th><th role="columnheader" class="n">Действие</th></tr></thead>';
  /* r: { id, sku, qty, raw, prev, said — слова директора, was — количество до правок, loading } */
  function OrderRow(r, { flash = false } = {}) {
    const p = O.get(r.sku), is = r.loading ? null : O.issue(r), name = p ? p.name : `«${r.raw}»`, d = `data-id="${r.id}"`, old = !is && !r.loading && O.oldPrice(r), n = !is && !r.loading && O.next(r), cut = r.was > r.qty;
    let cls = '', flag = '', hint = '', act = '', price = '—', sum = '—';
    if (r.loading) { flag = 'Считаем цену'; price = sum = '<span class="bone"></span>'; hint = '<span class="bone" style="--w:240px"></span>'; }
    else if (is) {
      cls = 'is-bad'; flag = FLAG[is];
      if (is === 'out') { hint = `<span class="hint">Поступит ${esc(p.eta)}</span>`; act = btn('Подобрать замену', 'subs', { cls: 'btn--sm', data: d, label: 'Подобрать замену: ' + name }); }
      if (is === 'multiple' || is === 'qty') { hint = `<span class="hint">Продаётся по ${p.pack} ${p.unit}. Выберите количество</span>`; act = O.multiples({ ...r, qty: r.qty || 0 }).map(q => btn(num(q), 'qty', { cls: 'btn--sm', data: `${d} data-q="${q}"`, label: `Поставить ${q}: ${name}` })).join(''); }
      if (is === 'unknown') { hint = '<span class="hint">Выберите похожий товар или удалите строку</span>'; act = `<select class="select" data-pick="${r.id}" aria-label="Похожие товары для ${esc(name)}"><option value="">Похожие товары</option>${O.guess(r.raw).map(x => `<option value="${x.sku}">${esc(x.name)}</option>`).join('')}</select>`; }
    } else {
      price = (old ? `<s><span class="vh">Было&nbsp;</span>${rub(old)}</s>` : '') + rub(O.price(r)); sum = rub0(O.sum(r));
      if (r.said) { cls = 'is-said'; flag = 'Директор просит правку'; hint = `<span class="said">${esc(r.said)}</span>`; act = btn('Ответить', 'reply', { cls: 'btn--sm', data: d, label: 'Ответить директору: ' + name }); }
      else if (r.reply) { flag = 'Вы ответили директору'; hint = `<span class="said">${esc(r.reply)}</span>`; act = btn('Изменить ответ', 'reply', { cls: 'btn--sm quiet', data: d, label: 'Изменить ответ: ' + name }); }
      else {
        if (old) flag = `Цена ${O.price(r) > old ? 'выросла' : 'снизилась'} на ${rub(Math.abs(O.price(r) - old))}`;
        if (r.was) flag = `Было ${num(r.was)}, стало ${num(r.qty)}`;
        // не советуем вернуть то, что убрали по просьбе директора
        if (cut) { hint = '<span class="hint">Уменьшено по просьбе директора</span>'; act = btn('Вернуть ' + num(r.was), 'undo', { cls: 'btn--sm quiet', data: d, label: `Вернуть ${r.was}: ${name}` }); }
        else { hint = PriceTierHint(r); if (n && n.near) act = btn('Добавить ' + num(n.add), 'qty', { cls: 'btn--sm ' + (n.extra < 0 ? '' : 'quiet'), data: `${d} data-q="${n.to}"`, label: `Добавить ${n.add}: ${name}` }); }
      }
    }
    const err = `e${r.id}`;
    return `<tr role="row" data-row="${r.id}" class="${cls} ${flash ? 'flash' : ''}" ${r.loading ? 'aria-busy="true"' : ''}><td role="cell" class="g">${ProductSilhouette(p, true)}</td><td role="cell" class="name"><b title="${esc(name)}">${p ? `<button type="button" class="nm" data-act="card" ${d}>${esc(name)}</button>` : esc(name)}</b>${flag ? `<span class="flag" id="${err}">${flag}</span>` : ''}</td><td role="cell" class="n q"><input class="qty" inputmode="numeric" data-qty="${r.id}" value="${r.qty ? num(r.qty) : ''}" aria-label="Количество: ${esc(name)}" ${is ? 'aria-invalid="true"' : ''} ${flag ? `aria-describedby="${err}"` : ''}></td><td role="cell" class="n p">${price}</td><td role="cell" class="n sum">${sum}</td><td role="cell" class="t">${hint}</td><td role="cell" class="act"><div>${act || '<span></span>'}<button type="button" class="icon" data-act="del" ${d} aria-label="Удалить: ${esc(name)}">✕</button></div></td></tr>`;
  }
  const OrderTable = (rows, { group, flash, skip } = {}) => `<div class="order">${skip ? '<button type="button" class="btn vh skip" data-act="end">Сразу к итогу</button>' : ''}<section class="shelf" ${group ? `id="g-${group}" style="--c:${C[group]}"` : ''}>${group ? `<h2>${group} <small>${rows.length} поз., ${rub0(O.total(rows))}</small></h2>` : ''}<table class="tbl" role="table">${COLS}${HEAD}<tbody role="rowgroup">${rows.map(r => OrderRow(r, { flash: flash === r.id })).join('')}</tbody></table></section></div>`;

  const groupOf = r => r.sku ? O.get(r.sku).group : 'Разобрать';
  const GroupNavigation = rows => `<nav class="groups" aria-label="Группы товаров">${Object.keys(C).map(g => { const a = rows.filter(r => groupOf(r) === g), e = a.filter(O.issue).length; return a.length ? `<button type="button" data-act="group" data-group="${g}" style="--c:${C[g]}"><i></i><span>${g}</span><span>${a.length}<span class="vh">&nbsp;поз.</span></span><small>${rub0(O.total(a))}${e ? ` <em>исправить: ${e}</em>` : ''}</small></button>` : ''; }).join('')}</nav>`;

  const STATUS = { draft: 'Черновик', sent: 'На согласовании', fix: 'Нужны правки', ok: 'Согласовано', no: 'Отклонено', old: 'Срок цен истёк' };
  const StatusBadge = s => `<span class="badge badge--${s}">${STATUS[s]}</span>`;

  /* type: offline | errors | director | approved | expired; links: [{id, text}] — строки, к которым можно перейти */
  function SystemMessage(type, { n = 0, links = [], note = '' } = {}) {
    const rows = plural(n, 'строка', 'строки', 'строк');
    const [text, acts] = {
      offline: ['Нет связи. Черновик сохранён на этом устройстве', btn('Повторить', 'retry', { cls: 'btn--sm' })],
      errors: [`Исправить строк: ${n}`, links.slice(0, 5).map(l => btn(l.text, 'go', { cls: 'btn--link', data: `data-id="${l.id}"` })).join('') + (links.length > 5 ? `<span>и ещё ${links.length - 5}</span>` : '')],
      director: [n ? `Директор просит правки: ${rows}` : 'Директор просит правки', (note ? `<span>«${esc(note)}»</span>` : '') + (links.length || !note ? btn('Перейти к первой', 'go', { cls: 'btn--link', data: links[0] ? `data-id="${links[0].id}"` : '' }) : '')],
      approved: ['КП согласовано', btn('Открыть КП', 'offer', { cls: 'btn--link' })],
      expired: ['Срок цен истёк. Пересчитайте, чтобы согласовать', btn('Пересчитать цены', 'recalc', { cls: 'btn--sm' })],
    }[type];
    return `<div class="msg msg--${type} ${type === 'offline' ? 'on-dark' : ''}" role="${type === 'offline' || type === 'errors' ? 'alert' : 'status'}"><b>${text}</b>${acts}</div>`;
  }

  // вид: корзина целиком или закреплённая полоса внизу рабочего заказа
  function OrderSummary(rows, { bar = false, main: own = '', extra = '' } = {}) {
    const bad = rows.filter(O.issue), t = O.total(rows), box = rows.reduce((s, r) => s + O.cartons(r), 0), pal = Math.ceil(box / O.PALLET), on = box && box % O.PALLET === 0 ? O.PALLET : box % O.PALLET, free = O.PALLET - on;
    const main = own ? own : rows.length ? bad.length ? btn('К первой ошибке', 'go', { cls: 'btn--main', data: `data-id="${bad[0].id}"` }) : bar ? btn('В корзину', 'cart', { cls: 'btn--main' }) : btn('Создать КП', 'make', { cls: 'btn--main' }) : Disabled(bar ? 'В корзину' : 'Создать КП', 'Добавьте хотя бы один товар', 'btn--main');
    if (bar) return `<div class="bar on-dark"><span>${num(rows.length)} поз., ${num(box)} кор.</span><b>${rub0(t)}</b>${bad.length ? `<span>без ${bad.length} с ошибкой</span>` : ''}${main}</div>`;
    return `<section class="cart" aria-label="Итог заказа">${pallet(box)}<div><div><h2>${box ? `Поддон ${pal}: ${plural(on, 'коробка', 'коробки', 'коробок')} из ${O.PALLET}` : 'Поддон пуст'}</h2>${free && box ? `<p class="meta">Влезет ещё ${free} в ту же доставку</p>` : '<p class="meta">Поддон заполнен</p>'}</div>${free && box ? `<div>${btn('Добавить в эту доставку', 'fill', { cls: '' })}</div>` : ''}<dl class="facts"><dt>Позиций</dt><dd>${num(rows.length)}</dd><dt>Коробок</dt><dd>${num(box)}</dd><dt>Поддонов</dt><dd>${pal}</dd><dt>С ошибкой</dt><dd>${bad.length || 'нет'}</dd></dl><div><small>Итого${bad.length ? `, без ${bad.length} с ошибкой` : ''}</small><div class="sum-main">${rub0(t)}</div></div>${extra}${main}</div></section>`;
  }

  // Панель директора. Одна главная кнопка, остальные вторичны
  const ApprovalPanel = ({ total, lines, status = 'sent', expired = false, delta = '', note = '', error = '', link = '', body = '' }) => `${total === undefined ? '' : `<section class="approve" aria-label="Сумма КП"><div>${StatusBadge(expired ? 'old' : status)}</div><div><small>${plural(lines, 'позиция', 'позиции', 'позиций')}</small><div class="sum-main">${rub0(total)}</div>${link}${delta ? `<p class="meta">${delta}</p>` : ''}</div></section>`}${body}<section class="approve" aria-label="Решение по КП">${expired ? SystemMessage('expired') : ''}<label><small>Комментарий для закупщика</small><textarea class="field" data-note ${error ? 'aria-invalid="true" aria-describedby="ap-err"' : ''}>${esc(note)}</textarea></label>${error ? `<p class="flag flag--bad" id="ap-err" role="alert">${esc(error)}</p>` : ''}<div class="row">${expired ? Disabled('Согласовать', 'Сначала пересчитайте цены', 'btn--main') : btn('Согласовать', 'approve', { cls: 'btn--main' })}${btn('Попросить правки', 'askfix')}${btn('Отклонить', 'reject', { cls: 'btn--bad' })}</div></section>`;

  const drawerHead = t => `<header><h2 id="dh">${esc(t)}</h2><button type="button" class="icon" data-act="close" aria-label="Закрыть">✕</button></header>`;
  function ProductDrawer(r, footer = '') {
    const p = O.get(r.sku), u = p.unit;
    return `${drawerHead(p.name)}${ProductSilhouette(p)}<dl class="facts"><dt>Артикул</dt><dd>${p.sku}</dd>${Object.entries(p.attrs).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}<dt>В упаковке</dt><dd>${p.pack} ${u}</dd><dt>Наличие</dt><dd>${p.stock === 'in' ? 'есть' : 'поступит ' + esc(p.eta)}</dd></dl><h3>Цена за ${u}</h3><dl class="facts">${p.tiers.map(t => `<dt>от ${num(t.from)} ${u}</dt><dd>${rub(t.price)}</dd>`).join('')}</dl>${O.issue(r) ? '' : `<h3>До следующей цены</h3>${PriceTierHint(r, { full: true })}`}${footer ? `<footer>${footer}</footer>` : ''}`;
  }
  // choice — выбранный, но ещё не подтверждённый товар
  // have(sku) — сколько такого товара уже в заказе: строки сложатся, поэтому цена считается на общее количество
  function SubstitutionDrawer(r, choice = null, have = () => 0) {
    const a = O.get(r.sku), list = O.subs(r.sku).slice(0, 2), q = r.qty || a.pack, pr = p => O.price({ sku: p.sku, qty: q + have(p.sku) });
    const line = (k, f, orig) => `<tr><th scope="row">${k}</th><td>${orig}</td>${list.map(p => { const v = f(p); return `<td class="${v === orig ? 'same' : 'diff'}">${v}</td>`; }).join('')}</tr>`;
    const delta = p => { const h = have(p.sku), d = O.sum({ sku: p.sku, qty: q + h }) - (h ? O.sum({ sku: p.sku, qty: h }) : 0) - O.price({ sku: a.sku, qty: q }) * q; return d ? `${d > 0 ? 'дороже' : 'дешевле'} на ${rub0(Math.abs(d))}` : 'без разницы'; };
    return `${drawerHead('Замена')}<p>${esc(a.name)}, ${num(q)} ${a.unit}. ${a.stock === 'out' ? 'Нет в наличии.' : ''}</p><table class="cmp"><thead><tr><th scope="col"><span class="vh">Характеристика</span></th>${[a, ...list].map((p, i) => `<th scope="col">${ProductSilhouette(p)}${esc(p.name)}${i ? `<label><input type="radio" name="sub" value="${p.sku}" ${p.sku === choice ? 'checked' : ''}><span>Выбрать<span class="vh">&nbsp;${esc(p.name)}</span></span></label>` : ''}</th>`).join('')}</tr></thead><tbody>${Object.keys(a.attrs).map(k => line(k, p => esc(p.attrs[k] ?? '—'), esc(a.attrs[k]))).join('')}${line('Срок поступления', () => 'в наличии', a.eta || 'в наличии')}${line('Цена', p => rub(pr(p)), rub(O.price({ sku: a.sku, qty: q })))}${line('Разница в заказе', delta, '—')}${list.some(p => have(p.sku)) ? line('Уже в заказе', p => have(p.sku) ? `${num(have(p.sku))}, сложим: ${num(have(p.sku) + q)}` : 'нет', '—') : ''}</tbody></table><footer>${choice ? btn('Подтвердить замену', 'confirm', { cls: 'btn--main' }) : Disabled('Подтвердить замену', 'Сначала выберите товар', 'btn--main')}${btn('Оставить как есть', 'close')}</footer>`;
  }
  return { drawerHead, FLAG, esc, num, rub, rub0, plural, btn, Disabled, ProductSilhouette, PriceTierHint, OrderRow, OrderTable, GroupNavigation, StatusBadge, SystemMessage, OrderSummary, ApprovalPanel, ProductDrawer, SubstitutionDrawer };
})();
