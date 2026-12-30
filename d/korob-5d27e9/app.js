/* Экраны прототипа и обработка действий. Данные меняет только Model, разметку блоков даёт только UI. */
const O = Order, M = Model, { esc, num, rub, rub0, plural, btn, Disabled, StatusBadge, SystemMessage } = UI;
const $ = (s, r = document) => r.querySelector(s), D = $('#drawer'), TEST = new URLSearchParams(location.search).get('test'), KEY = TEST === null ? 'polka-v1' : 'polka-test';
const ui = { loading: false, note: '', undo: null, group: true, cat: { q: '', group: '', stock: false }, find: { opt: [], i: 0, qty: null }, sub: null, version: null, err: '', lineErr: '', saved: null, fail: false };
let s = TEST !== null && !sessionStorage.getItem('test') ? fresh() : load();
// встреча с участником: index.html?test, ?test=order, ?test=review. Новая вкладка — новый заказ, без служебных кнопок
function fresh() {
  const x = M.seed(); sessionStorage.setItem('test', '1');
  if (TEST) { const o = M.repeat(x); if (TEST === 'review') { M.swap(o, o.rows.find(r => r.sku === 'ST-350K'), 'ST-350C'); M.offer(x, o); M.send(x, o); } location.hash = '#/' + TEST; }
  localStorage.setItem(KEY, JSON.stringify(x)); return x;
}
function load() { try { const x = JSON.parse(localStorage.getItem(KEY)); if (x && x.v === 1) { M.applyPrices(x); return x; } } catch { } return M.seed(); }
let syncT;
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(s)); ui.fail = false; } catch { ui.fail = true; }
  ui.saved = Date.now(); s.dirty = true; clearTimeout(syncT); if (!s.offline) syncT = setTimeout(sync, 500);
}
// сервера нет: «отправка» — отметка, что локальная копия принята
function sync() { s.dirty = false; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { } const e = $('#saved'); if (e) e.textContent = savedText(); }
const clock = t => new Date(t).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }), day = t => new Date(t).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }), when = t => `${day(t)}, ${clock(t)}`;
const savedText = () => ui.fail ? 'Не удалось сохранить: в браузере нет места' : s.offline ? 'Сохранено на этом устройстве' : s.dirty ? 'Сохраняем…' : ui.saved ? 'Сохранено в ' + clock(ui.saved) : '';
const say = t => { $('#live').textContent = ''; setTimeout(() => { $('#live').textContent = t; }, 30); };

/* ---------- экраны ---------- */
const route = () => { const [a, b] = location.hash.slice(2).split('/'); return { name: SCREENS[a] ? a : 'home', id: b }; };
const go = (name, id) => { const h = `#/${name}${id ? '/' + id : ''}`; ui.err = ''; if (location.hash === h) render(); else location.hash = h; };
const rowName = r => M.nameOf(r), cur = () => M.cur(s);
const deltaText = (d, what) => d === 0 ? `Столько же, сколько в ${what[0]}` : `На ${rub0(Math.abs(d))} ${d > 0 ? 'больше' : 'меньше'} ${what[1]}`;

function Home() {
  const b = M.lastOk(s), lines = M.last(b).lines, now = lines.map(l => ({ sku: l.sku, qty: l.qty, prev: true })), up = now.filter(r => O.oldPrice(r)).length, out = now.filter(r => O.issue(r) === 'out').length, d = M.draft(s), pics = o => Object.keys(C).map(g => (M.editable(o) ? o.rows : M.last(o).lines).find(r => r.sku && O.get(r.sku).group === g)).filter(Boolean).map(r => UI.ProductSilhouette(O.get(r.sku), true)).join('');
  const act = { draft: ['Продолжить', 'open'], fix: ['Исправить', 'open'], sent: ['Посмотреть КП', 'kp'], ok: ['Посмотреть КП', 'kp'], no: ['Создать копию', 'copy'] };
  return `<section class="hero on-dark"><div><h1 tabindex="-1">Пополнить склад</h1><div><h2>Заказ №${b.no}</h2><div class="sum-main">${rub0(M.last(b).total)}</div><p class="meta">${plural(lines.length, 'позиция', 'позиции', 'позиций')}, ${day(b.at)}</p></div><p>${[up && `Цена изменилась у ${plural(up, 'товара', 'товаров', 'товаров')}`, out && `нет в наличии: ${out}`].filter(Boolean).join(', ') || 'Цены и наличие прежние'}. Отметим в списке.</p>${btn('Повторить заказ', 'repeat', { cls: 'btn--main' })}</div><img src="img/hero.webp" width="2000" height="1125" alt=""></section>
  <div class="ways"><button type="button" data-act="paste-new" style="--c:var(--group-cups)"><b>Вставить из&nbsp;Excel</b><span class="meta">Артикул или название и количество</span><span class="xls" aria-hidden="true"><i>ST-250K</i><i>1 000</i><i>KR-80C</i><i>1 000</i><i>SI-KA</i><i>12</i></span></button><button type="button" data-act="blank" style="--c:var(--group-boxes)"><b>Набрать по&nbsp;названию</b><span class="meta">«стакан 250 крафт 1000»</span>${UI.ProductSilhouette(O.get('ST-250K'))}</button><button type="button" data-act="nav" data-to="catalog" style="--c:var(--group-syrups)"><b>Выбрать в&nbsp;каталоге</b><span class="meta">${plural(O.products.length, 'товар', 'товара', 'товаров')} с ценами по объёму</span>${UI.ProductSilhouette(O.get('PK-R'))}</button></div>
  <h2 style="margin-top:var(--s40)">Заказы</h2><ul class="orders">${s.orders.map(o => { const v = M.last(o), old = o.status === 'sent' && M.expired(v), sum = M.editable(o) ? O.total(o.rows) : v.total, e = M.editable(o) ? M.errors(o).length : 0, rem = M.remarks(o).length;
    const info = o.status === 'no' ? `Причина: ${v.note}` : o.status === 'fix' ? (rem ? `Замечаний: ${rem}` : o.note || 'Замечания закрыты') : e ? `Исправить строк: ${e}` : o.status === 'draft' && v && !v.sent ? 'КП готово, не отправлено' : day(o.at); const [t, a] = act[o.status];
    return `<li><div class="pics" aria-hidden="true">${pics(o)}</div><div><b>Заказ №${o.no}</b><small>${esc(info)}</small></div><div>${StatusBadge(old ? 'old' : o.status)}</div><div class="n">${rub0(sum)}</div>${btn(t, a, { data: `data-order="${o.id}"`, label: `${t}: заказ №${o.no}` })}</li>`; }).join('')}</ul>${d ? '' : '<p class="meta">Черновика пока нет. Он появится, как только вы начнёте заказ.</p>'}`;
}

function Catalog() {
  const c = ui.cat, o = cur() && M.editable(cur()) ? cur() : M.draft(s), t = c.q.trim(), found = (t ? O.find(t) : O.products).filter(p => (!c.group || p.group === c.group) && (!c.stock || p.stock === 'in')), groups = Object.keys(C).filter(g => g !== 'Разобрать');
  return `<div class="top"><h1 tabindex="-1">Каталог</h1></div><div class="filters"><input class="field" id="cq" type="search" value="${esc(c.q)}" placeholder="Название или артикул" aria-label="Поиск в каталоге"><label class="check"><input type="checkbox" id="cs" ${c.stock ? 'checked' : ''}>Только в наличии</label><div class="seg" role="group" aria-label="Группа товаров">${['', ...groups].map(g => `<button type="button" data-act="cat" data-group="${g}" aria-pressed="${c.group === g}">${g || 'Все'}</button>`).join('')}</div></div><p class="meta" role="status">${plural(found.length, 'товар', 'товара', 'товаров')}</p>
  <div class="stack">${groups.map(g => { const l = found.filter(p => p.group === g); return l.length ? `<section class="shelf" style="--c:${C[g]};border:0"><h2>${g} <small>по ${l[0].pack} ${l[0].unit} в упаковке</small></h2><ul class="goods">${l.map(p => { const r = o && o.rows.find(x => x.sku === p.sku); return `<li><div class="pic">${UI.ProductSilhouette(p)}</div><button type="button" class="nm" data-act="card" data-sku="${p.sku}">${esc(p.name)}</button><dl>${p.tiers.map(x => `<dt>от ${num(x.from)} ${p.unit}</dt><dd>${rub(x.price)}</dd>`).join('')}</dl>${p.stock === 'out' ? Disabled('В заказ', 'Поступит ' + p.eta, 'btn--sm') : r ? btn(`В заказе ${num(r.qty || 0)} ${p.unit}`, 'see', { cls: 'btn--sm', data: `data-id="${r.id}" data-order="${o.id}"`, label: `В заказе ${r.qty} ${p.unit}, перейти к строке: ${p.name}` }) : btn('В заказ', 'add', { cls: 'btn--sm', data: `data-sku="${p.sku}"`, label: 'В заказ: ' + p.name })}</li>`; }).join('')}</ul></section>` : ''; }).join('') || `<div class="empty"><h2>Ничего не нашли</h2><p>Попробуйте короче: «стакан 250» или «сироп».</p>${btn('Сбросить фильтры', 'cat-reset')}</div>`}</div>`;
}

const FIND = 'Добавить: стакан 250 крафт 1000';
function Work() {
  const o = cur(); if (!o) return `<h1 tabindex="-1">Рабочий заказ</h1><div class="empty"><h2>Заказ ещё не начат</h2><p>Повторите прошлый, вставьте список из Excel или начните с пустого.</p><div class="row">${btn('Повторить прошлый', 'repeat', { cls: 'btn--main' })}${btn('Вставить из Excel', 'paste-new')}${btn('Начать с пустого', 'blank')}</div></div>`;
  const open = M.editable(o), bad = open ? M.errors(o) : [], rem = M.remarks(o), rows = o.rows.map(r => ui.loading ? { ...r, loading: true } : r), v = M.last(o);
  const groups = ui.group ? Object.keys(C).map(g => [g, rows.filter(r => (r.sku ? O.get(r.sku).group : 'Разобрать') === g)]).filter(x => x[1].length) : null;
  const lock = o.status === 'sent' ? ['КП на согласовании, версия ' + v.n + '. Чтобы менять заказ, отзовите КП.', btn('Отозвать КП', 'withdraw', { cls: 'btn--sm' })] : o.status === 'no' ? ['КП отклонено: ' + v.note, btn('Создать копию', 'copy', { cls: 'btn--sm', data: `data-order="${o.id}"` })] : null;
  const main = ui.loading ? Disabled('В корзину', 'Считаем цены', 'btn--main') : !open ? btn('Открыть КП', 'offer', { cls: 'btn--main' }) : !bad.length && rem.length ? btn('К первому замечанию', 'go', { cls: 'btn--main', data: `data-id="${rem[0].id}"` }) : '';
  return `<div class="top"><h1 tabindex="-1">Заказ №${o.no}</h1>${StatusBadge(o.status)}<div class="acts">${o.status === 'draft' ? btn('Повторить прошлый', 'repeat') : ''}${open ? btn('Вставить из Excel', 'paste') : ''}${btn('История', 'history')}</div></div>
  ${lock ? `<div class="msg msg--expired"><b>${esc(lock[0])}</b>${lock[1]}</div>` : ''}${o.status === 'ok' ? SystemMessage('approved') : ''}
  ${open && !ui.loading && bad.length ? SystemMessage('errors', { n: bad.length, links: bad.map(r => ({ id: r.id, text: `${rowName(r)}: ${UI.FLAG[O.issue(r)].toLowerCase()}` })) }) : ''}${o.status === 'fix' && (rem.length || o.note) ? SystemMessage('director', { n: rem.length, links: rem, note: o.note }) : ''}
  <div class="tools note">${open ? `<div class="find"><input class="field" id="find" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="ol" aria-label="${FIND}" placeholder="${FIND}"><ul id="ol" role="listbox" aria-label="Подходящие товары" hidden></ul></div>` : ''}${rows.length ? `<div class="seg" role="group" aria-label="Порядок строк"><button type="button" data-act="view" data-v="1" aria-pressed="${ui.group}">По группам</button><button type="button" data-act="view" data-v="" aria-pressed="${!ui.group}">Как в списке</button></div>` : ''}</div>
  ${rows.length ? `${ui.note || ui.undo ? `<div class="note"><span>${esc(ui.note || '')}</span>${ui.undo ? btn('Вернуть', 'undo-rows', { cls: 'btn--link' }) : ''}</div>` : ''}
  <fieldset ${open ? '' : 'disabled'} aria-label="Строки заказа">${groups ? `<div class="with-nav">${UI.GroupNavigation(o.rows)}<div class="stack">${groups.map(([g, a]) => UI.OrderTable(a, { group: g, flash: ui.flash, skip: open })).join('')}</div></div>` : UI.OrderTable(rows, { flash: ui.flash, skip: open })}</fieldset>` : `${ui.note ? `<div class="note"><span>${esc(ui.note)}</span>${ui.undo ? btn('Вернуть', 'undo-rows', { cls: 'btn--link' }) : ''}</div>` : ''}<div class="empty"><h2>Вставьте список или найдите товар</h2><p>Например: «стакан 250 крафт 1000». Количество можно указать сразу.</p>${btn('Выбрать в каталоге', 'nav', { data: 'data-to="catalog"' })}</div>`}
  <div class="stick">${UI.OrderSummary(open ? o.rows : v.lines, { bar: true, main })}</div>`;
}

function Cart() {
  const o = cur(); if (!o || !o.rows.length) return `<h1 tabindex="-1">Корзина</h1><div class="empty"><h2>Корзина пуста</h2><p>Добавьте товары в заказ.</p>${btn('К заказу', 'nav', { cls: 'btn--main', data: 'data-to="order"' })}</div>`;
  if (!M.editable(o)) { return `<h1 tabindex="-1">Корзина</h1><div class="empty"><h2>По этому заказу уже есть КП</h2>${btn('Открыть КП', 'offer', { cls: 'btn--main' })}</div>`; }
  const sv = M.saved(o), why = M.block(o), rem = M.remarks(o), packs = o.rows.reduce((a, r) => a + (O.issue(r) ? 0 : r.qty / O.get(r.sku).pack), 0), pr = o.rows.filter(r => !O.issue(r) && O.oldPrice(r));
  const pd = pr.reduce((a, r) => a + (O.price(r) - O.oldPrice(r)) * r.qty, 0);
  const extra = `${sv > 0 ? `<p class="gain-line">Скидка за объём уже в сумме: <b>${rub0(sv)}</b></p>` : ''}<p class="meta">Упаковок: ${num(packs)}.${pr.length ? ` Цена изменилась у ${plural(pr.length, 'товара', 'товаров', 'товаров')}: ${pd > 0 ? '+' : '−'}${rub0(Math.abs(pd))} к сумме.` : ''}</p>${why ? '' : `<label class="check"><span>Цены в КП действуют, дней</span><input class="qty days" id="days" inputmode="numeric" value="${s.days}" aria-describedby="days-h"></label><small id="days-h">Срок условный, для примера. Его задаёт поставщик.</small>`}`;
  const main = !M.errors(o).length && rem.length ? btn('К первому замечанию', 'go', { cls: 'btn--main', data: `data-id="${rem[0].id}"` }) : s.offline && !why ? Disabled('Создать КП', 'Нет связи. Черновик сохранён', 'btn--main') : '';
  return `<div class="top"><h1 tabindex="-1">Корзина, заказ №${o.no}</h1>${btn('Вернуться к строкам', 'nav', { data: 'data-to="order"' })}</div>${UI.OrderSummary(o.rows, { extra, main })}`;
}

const changeText = d => !d ? '' : ({ new: () => 'Новая позиция', qty: () => `Было ${num(d.q0)}, стало ${num(d.q1 ?? 0)}`, price: () => `Цена ${rub(d.p0 || 0)} → ${rub(d.p1 || 0)}`, swap: () => `Замена: было «${esc(d.from)}», ${num(d.q0 || 0)}`, merge: () => `Было ${num(d.q0)}, стало ${num(d.q1)}. Заменяет «${esc(d.from)}», ${num(d.qs)}`, gone: () => `Убрали, было ${num(d.q0 || 0)}` })[d.kind]();
const signed = d => `${d > 0 ? '+' : d < 0 ? '−' : ''}${rub0(Math.abs(d))}`;
function Line(l, d, { comment } = {}) {
  const p = O.get(l.sku), gone = d && d.kind === 'gone';
  return `<li class="${gone ? 'gone' : ''}"><span>${UI.ProductSilhouette(p, true)}</span><div><span>${esc(l.name || p.name)}</span>${d ? `<small>${changeText(d)}</small>` : ''}</div>${gone ? '<span></span>' : `<span class="act">${comment ? btn(comment.text === undefined ? 'Комментарий' : 'Убрать', 'comment', { cls: 'btn--sm', data: `data-sku="${l.sku}"`, label: `${comment.text === undefined ? 'Комментарий' : 'Убрать комментарий'}: ${p.name}` }) : ''}</span>`}<div class="n">${gone ? signed(d.d) : `<b>${rub0(l.sum)}</b><small>${num(l.qty)} × ${rub(l.price)}</small>`}</div>${l.reply ? `<div class="full"><small>Вы писали: ${esc(l.said)}</small><span>Закупщик: ${esc(l.reply)}</span></div>` : ''}${comment && comment.text !== undefined ? `<label class="full"><small>Что поправить в этой строке</small><textarea class="field" data-line="${l.sku}">${esc(comment.text)}</textarea></label>` : comment === undefined && l.remark ? `<div class="full"><div class="say"><b>Директор:</b> ${esc(l.remark)}</div></div>` : ''}</li>`;
}
// изменённые позиции сверху, остальные свёрнуты: сорок строк никто не читает подряд
function Lines(v, diffs, title, commentOf) {
  const by = new Map(diffs.map(d => [d.sku, d])), ls = v.lines.map(l => ({ ...l, remark: v.said && v.said[l.sku] })), important = l => by.has(l.sku) || l.remark || l.reply || (commentOf && commentOf(l.sku).text !== undefined);
  const a = ls.filter(important), rest = ls.filter(l => !important(l)), gone = diffs.filter(d => d.kind === 'gone'), f = l => Line(l, by.get(l.sku), commentOf ? { comment: commentOf(l.sku) } : {});
  return `<section class="block changes"><h2>${a.length + gone.length ? `${title}: ${a.length + gone.length}` : 'Изменений нет'}</h2><ul class="lines">${a.map(f).join('')}${gone.map(d => Line({ sku: d.sku, name: d.name }, d)).join('')}</ul></section>${rest.length ? `<section class="block"><details ${a.length + gone.length ? '' : 'open'} id="rest"><summary>Без изменений: ${rest.length}</summary><ul class="lines">${rest.map(f).join('')}</ul></details><div class="wall no-print" aria-hidden="true">${rest.map(l => UI.ProductSilhouette(O.get(l.sku), true)).join('')}</div></section>` : ''}`;
}

// шапка КП одна для закупщика и директора: что, сколько стоит и как это выглядит на поддоне
const DocHead = (title, badge, v, { more = '', delta = '', tools = '' } = {}) => `<section class="doc on-dark"><div><div class="row">${badge}${tools}</div><h1 tabindex="-1">${title}</h1><div><small>${plural(v.lines.length, 'позиция', 'позиции', 'позиций')}, версия ${v.n}</small><div class="sum-main">${rub0(v.total)}</div>${more}${delta ? `<p>${delta}</p>` : ''}</div><p class="meta">Создано ${when(v.at)}.<br>Цены действуют до ${when(v.until)}, срок условный.</p></div>${pallet(v.lines.reduce((a, l) => a + O.cartons(l), 0))}</section>`;

function Offer(id) {
  const o = M.find(s, id) || cur(), v0 = o && M.last(o); if (!v0) return `<h1 tabindex="-1">КП</h1><div class="empty"><h2>КП ещё не создано</h2><p>Соберите заказ, и КП появится сразу, без звонка менеджеру.</p>${btn('К заказу', 'nav', { cls: 'btn--main', data: 'data-to="order"' })}</div>`;
  const v = o.versions.find(x => x.n === ui.version) || v0, latest = v === v0, old = latest && M.expired(v) && o.status !== 'fix', diffs = v.n > 1 ? v.diff : v.diffBase || [], base = M.sumOf(o.base || []), st = !latest ? null : old ? 'old' : o.status, d = `data-order="${o.id}"`;
  const vs = v.n > 1 ? o.versions[o.versions.indexOf(v) - 1] : null, delta = vs ? deltaText(v.total - vs.total, ['версии ' + vs.n, 'версии ' + vs.n]) : base ? deltaText(v.total - base, ['прошлом заказе', 'прошлого заказа']) : '';
  const main = !latest ? btn('К последней версии', 'version', { cls: 'btn--main', data: `data-n="${v0.n}"` }) : old ? '' : o.status === 'draft' ? v.sent ? btn('Вернуться к заказу', 'open', { cls: 'btn--main', data: d }) : s.offline ? Disabled('Отправить директору', 'Нет связи. КП сохранено на этом устройстве', 'btn--main') : btn('Отправить директору', 'send', { cls: 'btn--main', data: d }) : o.status === 'fix' ? btn('Исправить заказ', 'open', { cls: 'btn--main', data: d }) : o.status === 'no' ? btn('Создать копию', 'copy', { cls: 'btn--main', data: d }) : o.status === 'ok' ? btn('Сохранить PDF', 'print', { cls: 'btn--main' }) : btn('Открыть заказ', 'open', { cls: 'btn--main', data: d });
  const text = { draft: v.sent ? 'КП отозвано. Измените заказ и создайте новую версию.' : 'Проверьте и отправьте. После отправки заказ закроется для правок.', sent: 'Ждём решения директора. Он увидит КП сразу, без входа в кабинет.', fix: v.note ? `Директор: ${v.note}` : 'Замечания стоят у строк, они же ждут в заказе.', ok: 'Согласовано. Можно передавать поставщику.', no: `Причина: ${v.note}` }[o.status];
  return `${DocHead(`КП к заказу №${o.no}`, st ? StatusBadge(st) : `<span class="badge">Прежняя версия</span>`, v, { delta, tools: o.versions.length > 1 ? `<div class="seg" role="group" aria-label="Версии КП">${o.versions.map(x => `<button type="button" data-act="version" data-n="${x.n}" aria-pressed="${x === v}">Версия ${x.n}</button>`).join('')}</div>` : '' })}
  <div class="deal"><div class="stack">${Lines(v, diffs, v.n > 1 ? `Изменения к версии ${vs ? vs.n : v.n - 1}` : 'Изменения к прошлому заказу')}</div><aside><section class="approve no-print">${old ? SystemMessage('expired') : latest ? `<p class="no-print">${esc(text)}</p>` : ''}${main}<div class="row">${o.status === 'ok' && latest ? '' : btn('Сохранить PDF', 'print')}${btn('История', 'history', { data: d })}</div></section></aside></div>`;
}

const narrow = matchMedia('(max-width:1100px)'); narrow.addEventListener('change', () => { if (route().name === 'review') render(); });
function Review(id) {
  const o = M.find(s, id) || s.orders.find(x => x.status === 'sent') || s.orders.find(x => M.last(x)), v = o && M.last(o); if (!v || !v.sent) return `<div class="solo"><h1 tabindex="-1">Согласование</h1><div class="empty"><h2>Сейчас согласовывать нечего</h2><p>Когда закупщик отправит КП, оно откроется здесь.</p></div></div>`;
  const wait = o.status === 'sent', old = wait && M.expired(v), rv = s.review[o.id] || { lines: {}, note: '' }, base = M.sumOf(o.base || []), vs = o.versions[o.versions.indexOf(v) - 1];
  const delta = [base && deltaText(v.total - base, ['прошлом заказе', 'прошлого заказа']), vs && deltaText(v.total - vs.total, ['версии ' + vs.n, 'версии ' + vs.n])].filter(Boolean).join('.<br>');
  const done = { ok: ['КП согласовано', 'Закупщик уже видит решение.'], no: ['КП отклонено', v.note], fix: ['Замечания отправлены', 'Закупщик исправит заказ и пришлёт новую версию.'], draft: ['Закупщик отозвал КП', 'Он пришлёт новую версию.'] }[o.status];
  const diffs = v.n > 1 ? v.diff : v.diffBase || [];
  const lines = `<div class="stack">${Lines(v, diffs, v.n > 1 ? 'Изменилось после ваших правок' : 'Изменения к прошлому заказу', wait ? sku => ({ text: rv.lines[sku] }) : null)}</div>`;
  return `<div class="solo stack">${DocHead(`КП к заказу №${o.no}`, StatusBadge(old ? 'old' : o.status), v, { delta, more: wait && narrow.matches && diffs.length ? btn(`Посмотреть изменения: ${diffs.length}`, 'changes', { cls: 'btn--link' }) : '' })}<div class="deal">${lines}<aside class="decide">${wait ? UI.ApprovalPanel({ expired: old, note: rv.note, error: ui.err }) : `<section class="approve"><h2>${done[0]}</h2><p>${esc(done[1])}</p></section>`}</aside></div></div>`;
}

const SCREENS = { home: [Home, 'Главная'], catalog: [Catalog, 'Каталог'], order: [Work, 'Рабочий заказ'], cart: [Cart, 'Корзина'], offer: [Offer, 'КП'], review: [Review, 'Согласование'] };
const STATES = [['empty', 'Пусто'], ['loading', 'Загрузка'], ['offline', 'Нет связи'], ['out', 'Нет в наличии'], ['multiple', 'Не та упаковка'], ['price', 'Цена изменилась'], ['import', 'Ошибки импорта'], ['fix', 'Нужны правки'], ['no', 'КП отклонено'], ['expired', 'Срок цен истёк']];
function render(focus) {
  const r = route(), dir = r.name === 'review', o = cur(), y = scrollY, openRest = $('#rest')?.open, demoOpen = $('.demo details')?.open;
  document.title = SCREENS[r.name][1] + ' — Короб';
  $('#app').innerHTML = `<div class="demo"><span>Прототип. Товары, цены и сроки условные.</span>${TEST === null ? `<button type="button" data-act="nav" data-to="${dir ? 'order' : r.name}" aria-pressed="${!dir}">Закупщик</button><button type="button" data-act="nav" data-to="review" aria-pressed="${dir}">Директор</button><details ${demoOpen ? 'open' : ''}><summary>Состояния</summary><div>${STATES.map(([k, t]) => `<button type="button" data-act="state" data-k="${k}">${k === 'offline' && s.offline ? 'Вернуть связь' : t}</button>`).join('')}<button type="button" data-act="state" data-k="reset">Начать сначала</button></div></details>` : ''}</div>
  <header class="head">${dir ? '<span class="logo">'+LOGO+'</span>' : `<a class="logo" href="#/home" aria-label="Короб, на главную">${LOGO}</a><nav aria-label="Разделы">${[['home', 'Главная'], ['catalog', 'Каталог'], ['order', 'Заказ']].map(([k, t]) => `<a href="#/${k}" ${r.name === k ? 'aria-current="page"' : ''}>${t}${k === 'order' && o && o.rows.length ? ` · ${o.rows.length}` : ''}</a>`).join('')}</nav>`}<span class="meta" id="saved">${savedText()}</span></header>
  <main>${s.offline ? SystemMessage('offline') : ''}${SCREENS[r.name][0](r.id)}</main>`;
  if (openRest !== undefined && $('#rest')) $('#rest').open = openRest || $('#rest').open;
  ui.flash = null; scrollTo(0, y); if (focus) focusOn(focus);
}
function focusOn(sel) { const e = $(sel); if (!e) return; e.focus({ preventScroll: true }); if (e.select) e.select(); const b = e.getBoundingClientRect(); if (b.top < 60 || b.bottom > innerHeight - 110) e.scrollIntoView({ block: 'center' }); }
const qtySel = id => `[data-qty="${id}"]`;
const change = (focus, note = '', undo = null) => { ui.note = note; ui.undo = undo; save(); render(focus); if (note) say(note); };
addEventListener('hashchange', () => { ui.note = ui.pendingNote || ''; ui.pendingNote = ''; if (!ui.keepUndo) ui.undo = null; ui.keepUndo = false; ui.version = null; ui.err = ''; if (D.open) D.close(); render(); scrollTo(0, 0); if (ui.pendingRow) { focusOn(qtySel(ui.pendingRow)); ui.pendingRow = null; } else $('h1')?.focus({ preventScroll: true }); });
addEventListener('storage', e => { if (e.key === KEY && e.newValue) { s = load(); render(); } });
addEventListener('offline', () => { s.offline = true; save(); render(); }); addEventListener('online', () => { s.offline = false; save(); render(); });

/* ---------- панели ---------- */
let back = null; // куда вернуть фокус, когда панель закроется
function panel(html, ret) { if (ret !== undefined) back = ret; D.innerHTML = html; if (!D.open) D.showModal(); }
D.addEventListener('close', () => { D.innerHTML = ''; if (back) focusOn(back); back = null; });
const have = r => sku => cur().rows.find(x => x.sku === sku && x !== r)?.qty || 0;
const PastePanel = (err = '', v = '') => `${UI.drawerHead('Вставить из Excel')}<label for="pt">Скопируйте столбцы «артикул или название» и «количество».</label><textarea class="field" id="pt" ${err ? 'aria-invalid="true" aria-describedby="pe"' : ''}>${esc(v)}</textarea>${err ? `<p class="flag flag--bad" id="pe" role="alert">${err}</p>` : ''}<footer>${btn('Добавить строки', 'import', { cls: 'btn--main' })}${btn('Подставить пример', 'sample')}${btn('Отмена', 'close')}</footer>`;
const SAMPLE = 'Артикул\tТовар\tКоличество\nST-250K\tСтакан 250 крафт\t1 000\n\tКрышка d80 чёрная\t1 000\nSI-KA\tСироп карамель\t8\n\tкрышечка для супа\t200\nSF-24\tСалфетки\t36\nST-350K\tСтакан 350 крафт\t500';
const ReplaceDraft = d => `${UI.drawerHead('Черновик уже есть')}<p>В заказе №${d.rows.length ? d.no : ''} ${plural(d.rows.length, 'позиция', 'позиции', 'позиций')}. Повтор заменит его строки. Замену можно будет отменить.</p><footer>${btn('Продолжить черновик', 'open', { cls: 'btn--main', data: `data-order="${d.id}"` })}${btn('Заменить строки', 'repeat-yes')}</footer>`;
const ReplyPanel = (r, err) => `${UI.drawerHead('Ответ директору')}<p>${esc(rowName(r))}, ${num(r.qty || 0)} ${O.get(r.sku).unit}</p><p class="said" style="display:block;margin-top:var(--s12)">${esc(r.said || r.replyTo)}</p><label style="display:block;margin-top:var(--s16)">Почему оставляете как есть<textarea class="field" id="rt" ${err ? 'aria-invalid="true" aria-describedby="re"' : ''}>${esc(r.reply || '')}</textarea></label>${err ? '<p class="flag flag--bad" id="re" role="alert">Напишите ответ или измените количество в строке</p>' : ''}<footer>${btn('Сохранить ответ', 'reply-save', { cls: 'btn--main', data: `data-id="${r.id}"` })}${btn('Отмена', 'close')}</footer>`;
const FillPanel = o => { const f = M.fits(o); return `${UI.drawerHead('Добавить в эту доставку')}<p>Товары из заказа, которым немного не хватает до следующей цены. Новый поддон не понадобится.</p><ul class="fill">${f.map(({ r, n, boxes }) => `<li>${UI.ProductSilhouette(O.get(r.sku), true)}<div><b>${esc(rowName(r))}</b>${UI.PriceTierHint(r)}<small>${boxes ? `Займёт ещё ${plural(boxes, 'коробку', 'коробки', 'коробок')}` : 'Войдёт в те же коробки'}</small></div>${btn('Добавить ' + num(n.add), 'fill-add', { cls: 'btn--sm', data: `data-id="${r.id}" data-q="${n.to}"`, label: `Добавить ${n.add}: ${rowName(r)}` })}</li>`).join('')}</ul>${f.length ? '' : '<p>Подходящих товаров нет.</p>'}<footer>${btn('Готово', 'close')}</footer>`; };
const HistoryPanel = o => `${UI.drawerHead(`История заказа №${o.no}`)}${o.log.length ? `<ol class="log">${o.log.map(l => `<li><time datetime="${new Date(l.at).toISOString()}">${day(l.at)}, ${clock(l.at)}</time><span>${esc(l.text)}</span></li>`).join('')}</ol>` : '<p>Изменений пока не было.</p>'}`;
const Card = r => { const o = cur(), p = O.get(r.sku), mine = o && o.rows.find(x => x.sku === p.sku); return UI.ProductDrawer(r, p.stock === 'out' && mine && M.editable(o) ? btn('Подобрать замену', 'subs', { cls: 'btn--main', data: `data-id="${mine.id}"` }) : !mine && p.stock === 'in' ? btn('Добавить в заказ', 'add', { cls: 'btn--main', data: `data-sku="${p.sku}"` }) : ''); };

/* ---------- действия ---------- */
const loadRows = () => { ui.loading = true; render(); setTimeout(() => { ui.loading = false; const a = document.activeElement?.dataset?.qty, v = a && document.activeElement.value; render(a && qtySel(a)); if (a && $(qtySel(a))) $(qtySel(a)).value = v; }, 600); };
function doRepeat() { const d = M.draft(s), had = d && d.rows.length ? JSON.parse(JSON.stringify(d.rows)) : null; const o = M.repeat(s); ui.pendingNote = ui.note = `Взяли строки из прошлого заказа. Изменившиеся цены отмечены.`; ui.undo = had; ui.keepUndo = true; save(); if (D.open) { back = null; D.close(); } if (route().name !== 'order') go('order'); loadRows(); return o; }
function addTo(sku, qty) { const o = cur() && M.editable(cur()) ? cur() : M.startDraft(s), x = M.add(s, o, sku, qty), p = O.get(sku); return { ...x, note: x.dup ? `${p.name}: уже в заказе. Количество не меняли.` : `Добавили: ${p.name}, ${num(x.row.qty)} ${p.unit}` }; }
const pasteNote = p => `Добавили строк: ${p.added}.${p.merged ? ` Повторы сложили: ${p.merged}.` : ''}${p.skip ? ` Уже были в заказе, не меняли: ${p.skip}.` : ''}`;
const ACT = {
  changes: () => { const h = $('.block h2'); h.tabIndex = -1; h.focus({ preventScroll: true }); h.scrollIntoView(); }, nav: d => go(d.to), cart: () => go('cart'), print: () => { document.querySelectorAll('details').forEach(x => { if (x.id === 'rest') x.open = true; }); print(); },
  close: () => D.close(),
  repeat: () => { const d = M.draft(s); if (d && d.rows.length) panel(ReplaceDraft(d), null); else doRepeat(); }, 'repeat-yes': doRepeat,
  blank: () => { M.startDraft(s); save(); go('order'); setTimeout(() => $('#find')?.focus(), 60); },
  paste: () => panel(PastePanel(), '[data-act="paste"]'), 'paste-new': () => { panel(PastePanel(), '[data-act="paste-new"]'); },
  sample: () => { $('#pt').value = SAMPLE; $('#pt').focus(); },
  import: () => { const v = $('#pt').value; if (!O.parsePaste(v).rows.length) return panel(PastePanel('Вставьте хотя бы одну строку', v)), $('#pt').focus(); const o = cur() && M.editable(cur()) && route().name === 'order' ? cur() : M.startDraft(s), p = M.paste(s, o, v); back = null; D.close(); ui.note = ui.pendingNote = pasteNote(p); save(); if (route().name !== 'order') go('order'); loadRows(); say(ui.note); },
  open: d => { s.cur = +d.order; save(); if (D.open) { back = null; D.close(); } go('order'); }, kp: d => { s.cur = +d.order; save(); go('offer', d.order); },
  copy: d => { const old = M.find(s, d.order), dr = M.draft(s), had = dr && dr.rows.length ? JSON.parse(JSON.stringify(dr.rows)) : null; M.copy(s, old); ui.undo = had; ui.keepUndo = true; ui.pendingNote = ui.note = had ? 'Строки черновика заменили копией отклонённого заказа.' : 'Скопировали отклонённый заказ. Можно менять и отправлять снова.'; save(); go('order'); },
  add: d => { const x = addTo(d.sku); if (D.open) { back = null; D.close(); } change(route().name === 'order' ? qtySel(x.row.id) : `[data-act="see"][data-id="${x.row.id}"]`, x.note); },
  see: d => { s.cur = +d.order; ui.pendingRow = d.id; save(); go('order'); },
  cat: d => { ui.cat.group = d.group; render(`[data-act="cat"][data-group="${d.group}"]`); }, 'cat-reset': () => { ui.cat = { q: '', group: '', stock: false }; render('#cq'); },
  view: d => { ui.group = !!d.v; render(`[data-act="view"][data-v="${d.v}"]`); },
  group: d => { const e = document.getElementById('g-' + d.group); if (e) e.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); },
  end: () => document.querySelector('.stick .btn, .stick button')?.focus(),
  go: d => { if (route().name !== 'order') { ui.pendingRow = d.id; go('order'); } else focusOn(qtySel(d.id)); },
  card: d => { const r = d.sku ? { sku: d.sku, qty: O.get(d.sku).pack } : cur().rows.find(x => x.id == d.id); panel(Card(r), d.sku ? `[data-act="card"][data-sku="${d.sku}"]` : `[data-act="card"][data-id="${d.id}"]`); },
  subs: d => { const r = cur().rows.find(x => x.id == d.id); ui.sub = { r, choice: null }; panel(UI.SubstitutionDrawer(r, null, have(r)), `[data-act="subs"][data-id="${d.id}"]`); },
  confirm: () => { const { r, choice } = ui.sub, was = rowName(r), merged = M.swap(cur(), r, choice); back = null; D.close(); ui.flash = r.id; change(qtySel(r.id), `Вместо «${was}» теперь «${rowName(r)}».${merged ? ` Сложили с такой же строкой: ${num(r.qty)} ${O.get(r.sku).unit}.` : ''}`); },
  qty: d => setRow(d.id, +d.q), undo: d => { const r = cur().rows.find(x => x.id == d.id); setRow(d.id, r.was); },
  del: d => { const o = cur(), r = o.rows.find(x => x.id == d.id), i = o.rows.indexOf(r), had = JSON.parse(JSON.stringify(o.rows)); M.remove(o, r); const n = o.rows[i] || o.rows[i - 1]; change(n ? qtySel(n.id) : '#find', `Удалили: ${rowName(r)}.`, had); },
  'undo-rows': () => { const o = cur(); o.rows = ui.undo; change('#find', 'Вернули строки.'); },
  reply: d => panel(ReplyPanel(cur().rows.find(x => x.id == d.id)), `[data-act="reply"][data-id="${d.id}"]`),
  'reply-save': d => { const r = cur().rows.find(x => x.id == d.id), t = $('#rt').value; if (!t.trim()) return panel(ReplyPanel(r, true)), $('#rt').focus(); if (r.reply) r.said = r.replyTo; M.reply(cur(), r, t); back = null; D.close(); change(qtySel(r.id), 'Ответ сохранили. Директор увидит его в новой версии КП.'); },
  history: d => panel(HistoryPanel(d.order ? M.find(s, d.order) : cur()), '[data-act="history"]'),
  fill: () => panel(FillPanel(cur()), '[data-act="fill"]'), 'fill-add': d => { M.setQty(cur(), cur().rows.find(x => x.id == d.id), +d.q); save(); render(); panel(FillPanel(cur())); D.querySelector('.btn')?.focus(); say('Добавили в доставку'); },
  make: () => { const x = M.offer(s, cur()); if (x.error) return change(null, x.error); save(); go('offer', cur().id); },
  offer: () => go('offer', cur().id), send: d => { const x = M.send(s, M.find(s, d.order)); save(); render('h1'); say(x.error || 'КП отправили директору'); },
  withdraw: () => { M.withdraw(cur()); change('h1', 'КП отозвали. Заказ снова можно менять.'); }, version: d => { ui.version = +d.n; render(`[data-act="version"][data-n="${d.n}"]`); },
  recalc: () => { const o = M.find(s, route().id) || (route().name === 'review' ? s.orders.find(x => x.status === 'sent') : cur()), x = M.recalc(s, o); if (x.error) { ui.err = x.error; return render(); } save(); render('h1'); say(`Цены пересчитали. ${deltaText(x.d, ['прошлой версии', 'прошлой версии'])}`); },
  retry: () => { if (!navigator.onLine) return say('Связи всё ещё нет'); s.offline = false; save(); render('h1'); say('Связь есть. Черновик отправили.'); },
  comment: d => { const o = reviewed(), rv = s.review[o.id] = s.review[o.id] || { lines: {}, note: '' }; if (d.sku in rv.lines) { delete rv.lines[d.sku]; save(); render(`[data-act="comment"][data-sku="${d.sku}"]`); } else { rv.lines[d.sku] = ''; save(); render(`[data-line="${d.sku}"]`); } },
  approve: () => decide('ok'), askfix: () => decide('fix'), reject: () => decide('no'), state: d => showState(d.k),
};
const reviewed = () => M.find(s, route().id) || s.orders.find(x => x.status === 'sent');
function decide(k) { const o = reviewed(), x = M.decide(s, o, k, s.review[o.id]); if (x.error) { ui.err = x.error; return render('[data-note]'); } ui.err = ''; save(); if (route().id) render('h1'); else go('review', o.id); say('Решение отправили'); }
function setRow(id, q) { const r = cur().rows.find(x => x.id == id); M.setQty(cur(), r, q); ui.flash = r.id; change(qtySel(r.id), ''); say(O.issue(r) ? UI.FLAG[O.issue(r)] : `Сумма строки ${rub0(O.sum(r))}, итого ${rub0(O.total(cur().rows))}`); }

// каждое состояние получаем теми же действиями, что и человек
function showState(k) {
  if (k === 'offline') { s.offline = !s.offline; save(); $('.demo details').open = false; return render('.demo summary'); }
  if (k === 'loading') { $('.demo details').open = false; if (!cur() || !cur().rows.length || !M.editable(cur())) { s = M.seed(); M.repeat(s); save(); } go('order'); ui.loading = true; render(); clearTimeout(ui.lt); ui.lt = setTimeout(() => { ui.loading = false; render(); }, 4000); return; }
  s = M.seed(); ui.undo = null; ui.note = ''; ui.loading = false; ui.cat = { q: '', group: '', stock: false }; let to = 'order', id = '', row = null, o;
  const ready = () => { o = M.repeat(s); M.swap(o, o.rows.find(r => r.sku === 'ST-350K'), 'ST-350C'); }, sent = () => { ready(); M.offer(s, o); M.send(s, o); };
  if (k === 'reset') to = 'home'; if (k === 'empty') M.startDraft(s);
  if (k === 'out') { o = M.repeat(s); row = o.rows.find(r => r.sku === 'ST-350K').id; }
  if (k === 'multiple') { ready(); const r = o.rows.find(x => x.sku === 'SI-VA'); M.setQty(o, r, 8); row = r.id; }
  if (k === 'price') { ready(); row = o.rows.find(x => x.sku === 'KR-80B').id; }
  if (k === 'import') { o = M.startDraft(s); ui.pendingNote = pasteNote(M.paste(s, o, SAMPLE)); }
  if (k === 'fix') { sent(); M.decide(s, o, 'fix', { lines: { 'KO-30': 'Возьмите вдвое меньше, на складе ещё есть.', 'SF-24': 'Зачем столько салфеток?' } }); row = o.rows.find(x => x.said).id; }
  if (k === 'no') { sent(); M.decide(s, o, 'no', { note: 'Подождём до следующей недели, склад ещё полный.' }); to = 'offer'; id = o.id; }
  if (k === 'expired') { sent(); M.reprice(s); M.last(o).until = Date.now() - 6e4; to = 'review'; id = o.id; }
  ui.pendingRow = row; save(); const h = location.hash; $('.demo details').open = false; go(to, id); if (location.hash === h) { ui.note = ui.pendingNote || ''; ui.pendingNote = ''; render(); if (row) focusOn(qtySel(row)); ui.pendingRow = null; }
}

/* ---------- ввод ---------- */
// пока кнопка мыши нажата, экран не перерисовываем: иначе клик по кнопке после правки количества потеряется
let down = false, queued = null, pend = null;
addEventListener('pointerdown', () => { down = true; }, true); ['pointerup', 'pointercancel'].forEach(t => addEventListener(t, () => setTimeout(() => { down = false; if (queued) { const f = queued; queued = null; f(); } }, 30), true));
const later = f => { if (down) queued = f; else setTimeout(f); };
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b || b.disabled) { const l = e.target.closest('[data-opt]'); if (l) pick(+l.dataset.opt); else if (!e.target.closest('.demo details')) { const m = $('.demo details'); if (m) m.open = false; } return; } if (ACT[b.dataset.act]) { queued = null; ACT[b.dataset.act](b.dataset); } });
document.addEventListener('change', e => {
  const t = e.target, d = t.dataset;
  if (d.qty) { const r = cur().rows.find(x => x.id == d.qty), q = O.toQty(t.value); if (q === r.qty && !O.issue(r)) return; M.setQty(cur(), r, q); ui.flash = r.id; ui.note = ''; ui.undo = null; save(); say(O.issue(r) ? UI.FLAG[O.issue(r)] : `Сумма строки ${rub0(O.sum(r))}`); later(() => { const a = pend || document.activeElement?.dataset?.qty; pend = null; const el = document.activeElement, k = !a && el?.dataset?.act ? `[data-act="${el.dataset.act}"]${el.dataset.id ? `[data-id="${el.dataset.id}"]` : ''}` : null; render(a ? qtySel(a) : k); }); }
  else if (d.pick && t.value) { const r = cur().rows.find(x => x.id == d.pick), was = rowName(r), m = M.swap(cur(), r, t.value); ui.flash = r.id; change(qtySel(r.id), `Вместо ${was} теперь «${rowName(r)}».${m ? ` Сложили с такой же строкой: ${num(r.qty)}.` : ''}`); }
  else if (t.name === 'sub') { ui.sub.choice = t.value; panel(UI.SubstitutionDrawer(ui.sub.r, t.value, have(ui.sub.r))); D.querySelector('input:checked').focus(); }
  else if (t.id === 'cs') { ui.cat.stock = t.checked; render('#cs'); }
  else if (t.id === 'days') { const n = O.toQty(t.value); if (n && n <= 365) s.days = n; save(); later(() => render()); }
});
document.addEventListener('input', e => {
  const t = e.target; if (t.id === 'find') { ui.find.i = 0; suggest(); }
  else if (t.id === 'cq') { ui.cat.q = t.value; const p = t.selectionStart; render(); const n = $('#cq'); n.focus(); n.setSelectionRange(p, p); }
  else if ('note' in t.dataset || t.dataset.line) { const o = reviewed(), rv = s.review[o.id] = s.review[o.id] || { lines: {}, note: '' }; if (t.dataset.line) rv.lines[t.dataset.line] = t.value; else rv.note = t.value; save(); }
});
function suggest() {
  const i = $('#find'), l = $('#ol'), f = ui.find, v = i.value.trim(), r = v ? O.parseLine(v) : { items: [], qty: null }; f.opt = r.items.slice(0, 6); f.qty = r.qty; f.i = Math.max(0, Math.min(f.i, f.opt.length - 1)); l.hidden = !v; i.setAttribute('aria-expanded', !!v); if (v && f.opt.length) i.setAttribute('aria-activedescendant', 'opt' + f.i); else i.removeAttribute('aria-activedescendant');
  l.innerHTML = f.opt.length ? f.opt.map((p, k) => `<li role="option" id="opt${k}" aria-selected="${k === f.i}" data-opt="${k}"><span>${esc(p.name)}${f.qty ? ` · ${num(f.qty)} ${p.unit}` : ''}</span><span class="meta">${p.stock === 'out' ? 'нет в наличии' : rub(O.price({ sku: p.sku, qty: f.qty || p.pack }))}</span></li>`).join('') : '<li role="option" aria-disabled="true">Ничего не нашли. Попробуйте короче: «стакан 250»</li>';
}
function pick(i) { const p = ui.find.opt[i]; if (!p) return; const x = addTo(p.sku, ui.find.qty); ui.flash = x.row.id; change(x.dup ? qtySel(x.row.id) : '#find', x.note); }
document.addEventListener('keydown', e => {
  const t = e.target, f = ui.find;
  if (t.dataset?.qty && ['Enter', 'ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); const a = [...document.querySelectorAll('[data-qty]')], n = a[a.indexOf(t) + (e.key === 'ArrowUp' ? -1 : 1)]; if (n) { const id = n.dataset.qty; pend = id; t.blur(); setTimeout(() => { if (pend) { pend = null; focusOn(qtySel(id)); } }, 5); } else t.blur(); }
  else if (t.id === 'find') { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); f.i += e.key === 'ArrowDown' ? 1 : -1; suggest(); } else if (e.key === 'Enter') { e.preventDefault(); pick(f.i); } else if (e.key === 'Escape') { t.value = ''; suggest(); } }
});
document.addEventListener('paste', e => { const v = e.clipboardData.getData('text'); if (e.target.id === 'find' && /[\n\t]/.test(v)) { e.preventDefault(); const p = M.paste(s, cur(), v); change('#find', pasteNote(p)); } });
render();
