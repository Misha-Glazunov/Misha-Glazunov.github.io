/* Состояние прототипа: заказы, версии КП, решения директора, срок цен, история. Без DOM, проверяется в node. */
(function (root) {
  const O = typeof module !== 'undefined' ? require('./logic.js') : root.Order, DAY = 864e5;
  // «поставщик поменял цены» — демо-событие для сценария с истёкшим сроком
  const ORIG = O.products.map(p => ({ p, tiers: p.tiers, old: p.old })), NEWS = { 'KR-80B': 1.05, 'KO-30': 1.04, 'SF-33': 0.97, 'PK-22': 1.06 };
  const applyPrices = s => ORIG.forEach(({ p, tiers, old }) => {
    const k = s.repriced && NEWS[p.sku]; p.tiers = k ? tiers.map(t => ({ from: t.from, price: Math.round(t.price * k) })) : tiers; p.old = k ? tiers : old;
  });
  const id = s => ++s.seq, last = o => o.versions[o.versions.length - 1], find = (s, i) => s.orders.find(o => o.id == i), cur = s => find(s, s.cur);
  const nameOf = r => r.sku ? O.get(r.sku).name : `«${r.raw}»`;
  const log = (o, text, at = Date.now()) => { o.log.unshift({ at, text }); o.log.length = Math.min(o.log.length, 200); };
  const line = (r, price = O.price(r)) => ({ sku: r.sku, name: nameOf(r), unit: O.get(r.sku).unit, qty: r.qty, price, sum: price * r.qty, ...(r.swapOf && { swapOf: r.swapOf }), ...(r.reply && { reply: r.reply, said: r.replyTo }) });
  const sumOf = ls => ls.reduce((a, l) => a + l.sum, 0);
  const order = (s, status = 'draft') => { const o = { id: id(s), no: s.no++, status, rows: [], base: [], versions: [], log: [], at: Date.now() }; s.orders.unshift(o); return o; };

  function seed(now = Date.now()) {
    const s = { v: 1, seq: 0, no: 1040, cur: null, orders: [], offline: false, dirty: false, repriced: false, days: 3, review: {} };
    applyPrices(s);
    const prev = O.previous(), lines = prev.map(r => line(r, O.oldPrice(r) ?? O.price(r)));
    const old = (status, ls, at, extra) => { const o = order(s, status); o.at = at; o.versions = [{ n: 1, at, until: at + 3 * DAY, sent: true, lines: ls, total: sumOf(ls), diff: [], ...extra }]; o.rows = ls.map(l => ({ id: id(s), sku: l.sku, qty: l.qty })); };
    old('no', lines.slice(0, 14), now - 13 * DAY, { decision: 'no', note: 'Стаканы ещё есть на складе. Вернёмся через неделю.' });
    old('ok', lines, now - 7 * DAY, { decision: 'ok' });
    return s;
  }
  const lastOk = s => s.orders.filter(o => o.status === 'ok').sort((a, b) => last(b).at - last(a).at)[0];
  const draft = s => s.orders.find(o => o.status === 'draft');
  // один черновик для всех способов начать заказ
  function startDraft(s) { let o = draft(s); if (!o) { o = order(s); const b = lastOk(s); o.base = b ? last(b).lines : []; } s.cur = o.id; return o; }
  function fillFrom(s, lines, why) {
    const o = startDraft(s); o.rows = lines.map(l => ({ id: id(s), sku: l.sku, qty: l.qty, prev: true })); log(o, why);
    o.rows.forEach(r => { const p = O.oldPrice(r); if (p) log(o, `${nameOf(r)}: цена ${rub(p)} → ${rub(O.price(r))}`); }); return o;
  }
  const repeat = s => { const b = lastOk(s); return fillFrom(s, last(b).lines, `Повторили заказ №${b.no}`); };
  const copy = (s, o) => fillFrom(s, last(o).lines, `Скопировали отклонённый заказ №${o.no}`);
  const rub = k => (k / 100).toLocaleString('ru-RU', { minimumFractionDigits: 2 }) + '\u00a0₽';

  const editable = o => o.status === 'draft' || o.status === 'fix';
  function add(s, o, sku, qty) { const dup = o.rows.find(r => r.sku === sku); if (dup) return { row: dup, dup: true }; const row = { id: id(s), sku, qty: qty || O.get(sku).pack }; o.rows.unshift(row); log(o, `Добавили: ${nameOf(row)}, ${row.qty}`); return { row }; }
  function paste(s, o, text) {
    const p = O.parsePaste(text), skip = []; p.rows.forEach(r => r.sku && o.rows.some(x => x.sku === r.sku) ? skip.push(r) : o.rows.push({ id: id(s), ...r }));
    const added = p.rows.length - skip.length; if (p.rows.length) log(o, `Вставили из Excel строк: ${added}`); return { added, skip: skip.length, merged: p.merged };
  }
  // замечание директора закрывает только настоящее изменение или ответ
  const closeRemark = r => { delete r.said; };
  function setQty(o, r, q) {
    if (q === r.qty) return; const was = r.qty;
    if (r.said) { r.was = r.was ?? was; closeRemark(r); } else if (r.was === q) delete r.was;
    if (r.reply) { delete r.reply; delete r.replyTo; r.was = r.was ?? was; }
    r.qty = q; log(o, `${nameOf(r)}: количество ${was ?? '—'} → ${q ?? '—'}`);
  }
  function swap(o, r, sku) {
    const from = nameOf(r), e = o.rows.find(x => x.sku === sku && x !== r); if (r.sku) r.swapOf = r.swapOf || r.sku; closeRemark(r); delete r.was; r.sku = sku; r.prev = false;
    if (e) { r.qty = (r.qty || 0) + (e.qty || 0); o.rows = o.rows.filter(x => x !== e); }
    log(o, `Замена: ${from} → ${nameOf(r)}${e ? `, сложили с такой же строкой, стало ${r.qty.toLocaleString('ru-RU')}` : ''}`); return !!e;
  }
  const remove = (o, r) => { o.rows = o.rows.filter(x => x !== r); log(o, `Удалили: ${nameOf(r)}`); };
  const reply = (o, r, text) => { r.reply = text.trim(); r.replyTo = r.said; closeRemark(r); log(o, `Ответ директору, ${nameOf(r)}: ${r.reply}`); };
  const errors = o => o.rows.filter(O.issue), remarks = o => o.rows.filter(r => r.said);
  const block = o => !o.rows.length ? 'Добавьте хотя бы один товар' : errors(o).length ? `Исправьте строк: ${errors(o).length}` : remarks(o).length ? `Ответьте на замечания: ${remarks(o).length}` : null;

  function diff(a, b) {
    const A = new Map(a.map(l => [l.sku, l])), B = new Map(b.map(l => [l.sku, l])), used = new Set(), out = [];
    b.forEach(l => { const o = A.get(l.sku), sw = l.swapOf && !B.has(l.swapOf) && A.get(l.swapOf);
      if (sw && o) { used.add(l.swapOf); out.push({ sku: l.sku, kind: 'merge', from: sw.name, qs: sw.qty, q0: o.qty, q1: l.qty, d: l.sum - o.sum - sw.sum }); }
      else if (sw) { used.add(l.swapOf); out.push({ sku: l.sku, kind: 'swap', from: sw.name, q0: sw.qty, q1: l.qty, d: l.sum - sw.sum }); }
      else if (!o) out.push({ sku: l.sku, kind: 'new', q1: l.qty, d: l.sum });
      else if (o.qty !== l.qty) out.push({ sku: l.sku, kind: 'qty', q0: o.qty, q1: l.qty, d: l.sum - o.sum });
      else if (o.price !== l.price) out.push({ sku: l.sku, kind: 'price', p0: o.price, p1: l.price, d: l.sum - o.sum }); });
    a.forEach(l => { if (!B.has(l.sku) && !used.has(l.sku)) out.push({ sku: l.sku, kind: 'gone', name: l.name, q0: l.qty, d: -l.sum }); });
    return out;
  }
  const expired = (v, now = Date.now()) => !!v && !v.decision && now > v.until;
  // КП — снимок цен. Неотправленная версия заменяется, отправленные хранятся все
  function offer(s, o, { now = Date.now(), force = false } = {}) {
    if (!force && !editable(o)) return { error: 'Заказ закрыт для правок' };
    const why = block(o); if (why) return { error: why };
    if (last(o) && !last(o).sent) o.versions.pop();
    const lines = o.rows.map(r => line(r)), p = last(o), v = { n: (p ? p.n : 0) + 1, at: now, until: now + s.days * DAY, sent: false, lines, total: sumOf(lines), diff: p ? diff(p.lines, lines) : [], diffBase: diff(o.base, lines) };
    o.versions.push(v); o.status = 'draft'; delete o.note; log(o, `Создали КП, версия ${v.n}`, now); return { v };
  }
  function send(s, o, now = Date.now()) {
    const v = last(o); if (s.offline) return { error: 'Нет связи' }; if (!v || v.sent) return { error: 'Нет новой версии КП' }; if (expired(v, now)) return { error: 'Срок цен истёк' };
    v.sent = true; o.status = 'sent'; o.rows.forEach(r => { delete r.was; delete r.reply; delete r.replyTo; }); delete s.review[o.id]; log(o, `Отправили директору, версия ${v.n}`, now); return {};
  }
  const withdraw = o => { last(o).withdrawn = true; o.status = 'draft'; log(o, 'Отозвали КП'); };
  function recalc(s, o, now = Date.now()) { const was = last(o), sent = was.sent; was.expired = true; o.rows.forEach(r => { r.prev = true; }); const x = offer(s, o, { now, force: true }); if (x.error) return x; x.v.sent = sent; if (sent) o.status = 'sent'; log(o, `Пересчитали цены, версия ${x.v.n}`, now); return { v: x.v, d: x.v.total - was.total }; }
  function decide(s, o, kind, { lines = {}, note = '' } = {}, now = Date.now()) {
    const v = last(o), said = Object.entries(lines).filter(([, t]) => t.trim()); note = note.trim();
    if (o.status !== 'sent') return { error: 'КП уже не ждёт решения' }; if (s.offline) return { error: 'Нет связи' };
    if (kind === 'ok' && expired(v, now)) return { error: 'Сначала пересчитайте цены' };
    if (kind === 'fix' && !said.length && !note) return { error: 'Напишите, что поправить' };
    if (kind === 'no' && !note) return { error: 'Напишите причину' };
    v.decision = kind; v.note = note; v.said = Object.fromEntries(said); o.status = kind; o.note = note; delete s.review[o.id];
    if (kind === 'fix') { said.forEach(([sku, t]) => { const r = o.rows.find(x => x.sku === sku); if (r) r.said = t.trim(); }); s.cur = o.id; }
    log(o, { ok: 'Директор согласовал КП', no: `Директор отклонил КП: ${note}`, fix: `Директор попросил правки, строк: ${said.length}` }[kind], now); return {};
  }
  function reprice(s) { s.repriced = true; applyPrices(s); s.orders.filter(editable).forEach(o => o.rows.forEach(r => { if (NEWS[r.sku]) r.prev = true; })); }
  // чем дополнить доставку, не открывая новый поддон
  function fits(o) {
    const box = o.rows.reduce((a, r) => a + O.cartons(r), 0), free = (O.PALLET - box % O.PALLET) % O.PALLET;
    return o.rows.map(r => ({ r, n: O.next(r) })).filter(x => x.n && x.n.near && !(x.r.was > x.r.qty)).map(x => ({ ...x, boxes: O.cartons({ ...x.r, qty: x.n.to }) - O.cartons(x.r) })).filter(x => x.boxes <= free).sort((a, b) => a.n.extra - b.n.extra).slice(0, 5);
  }
  const saved = o => o.rows.reduce((a, r) => O.issue(r) ? a : a + (O.get(r.sku).tiers[0].price - O.price(r)) * r.qty, 0);
  const api = { DAY, seed, applyPrices, find, cur, last, lastOk, draft, startDraft, repeat, copy, editable, add, paste, setQty, swap, remove, reply, errors, remarks, block, diff, expired, offer, send, withdraw, recalc, decide, reprice, fits, saved, nameOf, sumOf };
  if (typeof module !== 'undefined') module.exports = api; else root.Model = api;
})(globalThis);
