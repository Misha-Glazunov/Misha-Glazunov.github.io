/* Логика заказа. Деньги — целые копейки. Все товары, цены и остатки демонстрационные. */
(function (root) {
  const P = [];
  const add = (sku, name, group, pack, unit, base, steps, attrs) =>
    P.push({ sku, name, group, pack, unit, attrs, stock: 'in',
      tiers: [[1, base], [steps[0], Math.round(base * 0.94)], [steps[1], Math.round(base * 0.89)]].map(([from, price]) => ({ from, price })) });
  const cups = [[100, 62, 160], [180, 73, 210], [250, 80, 280], [350, 90, 390], [450, 90, 460]];
  [['белый', 0, 'B'], ['крафт', 20, 'K'], ['чёрный', 40, 'C']].forEach(([c, plus, k]) => cups.forEach(([v, d, b]) =>
    add(`ST-${v}${k}`, `Стакан ${v} мл ${c}, d${d}`, 'Стаканы', 50, 'шт', b + plus, [1000, 3000], { Объём: v + ' мл', Диаметр: d + ' мм', Цвет: c })));
  [[62, 90], [73, 110], [80, 130], [90, 150]].forEach(([d, b]) => [['белая', 'B'], ['чёрная', 'C']].forEach(([c, k]) =>
    add(`KR-${d}${k}`, `Крышка d${d} ${c}`, 'Крышки', 100, 'шт', b, [1000, 3000], { Диаметр: d + ' мм', Цвет: c })));
  [['KO-15', 'Коробка для пирожных 150×100', 1150], ['KO-22', 'Коробка для торта 225×225', 2900], ['KO-30', 'Коробка для торта 300×300', 4100], ['KO-EK', 'Коробка для эклеров', 1400], ['KO-BG', 'Коробка для бургера', 980], ['SA-500', 'Салатник крафт 500 мл', 1050], ['SA-1000', 'Салатник крафт 1000 мл', 1480]]
    .forEach(([s, n, b]) => add(s, n, 'Коробки', 25, 'шт', b, [200, 500], { Материал: 'картон' }));
  [['PK-18', 'Пакет крафт 180×290', 420], ['PK-22', 'Пакет крафт 220×340', 510], ['PK-32', 'Пакет крафт 320×370', 690], ['PK-R', 'Пакет с ручками 240×280', 1250]]
    .forEach(([s, n, b]) => add(s, n, 'Пакеты', 50, 'шт', b, [500, 1500], { Материал: 'крафт' }));
  [['SF-24', 'Салфетки 24×24 белые', 3900], ['SF-33', 'Салфетки 33×33 белые', 8800], ['SF-D', 'Салфетки для диспенсера', 6100]]
    .forEach(([s, n, b]) => add(s, n, 'Салфетки', 12, 'уп', b, [48, 120], { Материал: 'бумага' }));
  [['VA', 'ваниль'], ['KA', 'карамель'], ['OR', 'лесной орех'], ['KO', 'кокос'], ['SK', 'солёная карамель'], ['MI', 'мята']]
    .forEach(([s, n]) => add('SI-' + s, `Сироп ${n}, 1 л`, 'Сиропы', 6, 'бут', 48000, [12, 24], { Объём: '1 л', Вкус: n }));

  const by = new Map(P.map(p => [p.sku, p]));
  Object.assign(by.get('ST-350K'), { stock: 'out', eta: '12 января' });
  // цены прошлого заказа, если с тех пор изменились
  [['KR-80B', 0.92], ['KO-22', 0.95], ['SI-VA', 1.04]].forEach(([s, k]) => { const p = by.get(s); p.old = p.tiers.map(t => ({ from: t.from, price: Math.round(t.price * k) })); });

  const norm = s => String(s).toLowerCase().replace(/ё/g, 'е');
  const words = s => norm(s).match(/[a-zа-я0-9]+/g) || [];
  const hit = (tok, ws) => /^\d+$/.test(tok) ? ws.includes(tok) : ws.some(w => w.startsWith(tok));
  const find = text => { const t = words(text); return t.length ? P.filter(p => { const w = words(p.name + ' ' + p.sku); return t.every(x => hit(x, w)); }) : []; };
  // похожие товары для нераспознанной строки
  // слова считаем похожими по общему началу от 4 букв: «стаканчик» ~ «стакан»
  const alike = (a, b) => a === b || (a.length > 3 && b.length > 3 && a.slice(0, 4) === b.slice(0, 4));
  const guess = text => { const t = words(text); const s = P.map(p => { const w = words(p.name + ' ' + p.sku); return [t.filter(x => w.some(y => alike(x, y))).length, p]; }).filter(x => x[0]).sort((a, b) => b[0] - a[0]).map(x => x[1]); return s.length ? s.slice(0, 15) : P; }; // ничего похожего — весь каталог
  const toQty = s => { const c = String(s).replace(/[\s\u00a0\u202f]/g, ''); return /^\d+$/.test(c) && +c > 0 && +c < 1e7 ? +c : null; };
  // «стакан 250 крафт 1000» → товары и количество
  const parseLine = text => {
    const all = find(text); if (all.length) return { items: all, qty: null };
    const m = String(text).trim().match(/^(.*\S)\s+(\d+)$/);
    return m ? { items: find(m[1]), qty: toQty(m[2]) } : { items: [], qty: null };
  };
  const parsePaste = text => {
    const rows = []; let merged = 0;
    String(text).split(/\r?\n/).filter(l => l.trim()).forEach((line, i) => {
      const cols = line.split(/\t|;/).map(s => s.trim()).filter(Boolean);
      if (i === 0 && cols.some(c => /^кол/i.test(c))) return; // строка заголовков
      let p = null, qty = null, raw = line.replace(/\t/g, ' ').trim();
      if (cols.length > 1) {
        qty = toQty(cols[cols.length - 1]); const rest = cols.slice(0, -1);
        p = rest.map(c => by.get(c.toUpperCase())).find(Boolean); raw = rest.join(' ');
        if (!p) { const f = find(raw); if (f.length === 1) p = f[0]; }
      } else { const r = parseLine(line); if (r.items.length === 1) { p = r.items[0]; qty = r.qty; } }
      const same = p && qty && rows.find(r => r.sku === p.sku && r.qty);
      if (same) { same.qty += qty; merged++; } else rows.push({ sku: p ? p.sku : null, qty, raw });
    });
    return { rows, merged };
  };

  const priceAt = (tiers, q) => tiers.reduce((a, t) => q >= t.from ? t.price : a, tiers[0].price);
  const price = r => priceAt(by.get(r.sku).tiers, r.qty || 0);
  const sum = r => price(r) * r.qty;
  const issue = r => { const p = by.get(r.sku); return !p ? 'unknown' : p.stock === 'out' ? 'out' : !r.qty ? 'qty' : r.qty % p.pack ? 'multiple' : null; };
  const multiples = r => { const n = by.get(r.sku).pack, lo = Math.floor(r.qty / n) * n; return lo ? [lo, lo + n] : [n]; };
  const oldPrice = r => { const p = by.get(r.sku); if (!r.prev || !p || !p.old) return null; const o = priceAt(p.old, r.qty || 0); return o === price(r) ? null : o; };
  const total = rows => rows.reduce((s, r) => issue(r) ? s : s + sum(r), 0);
  // near: до порога не больше, чем уже в строке. Дальше не советуем, только показываем порог.
  const next = r => {
    if (issue(r)) return null; const p = by.get(r.sku), t = p.tiers.find(t => t.from > r.qty); if (!t) return null;
    const to = Math.ceil(t.from / p.pack) * p.pack;
    return { from: t.from, to, add: to - r.qty, price: t.price, extra: to * t.price - sum(r), near: to - r.qty <= r.qty };
  };
  const subs = sku => { const a = by.get(sku); const score = p => Object.keys(a.attrs).filter(k => p.attrs[k] === a.attrs[k]).length + (p.attrs.Диаметр === a.attrs.Диаметр ? 2 : 0); return P.filter(p => p.group === a.group && p.sku !== sku && p.stock === 'in').sort((x, y) => score(y) - score(x) || Math.abs(x.tiers[0].price - a.tiers[0].price) - Math.abs(y.tiers[0].price - a.tiers[0].price)).slice(0, 4); };
  const qtyOf = p => ({ Стаканы: 800, Крышки: 900, Коробки: 150, Пакеты: 400, Салфетки: 36, Сиропы: 6 })[p.group];
  const previous = () => P.filter(p => !/^ST-(100|450)C|^KR-62C/.test(p.sku)).map((p, i) => ({ sku: p.sku, qty: p.sku === 'ST-250B' ? 2950 : qtyOf(p) + (i % 3 ? 0 : p.pack), prev: true }));
  // сколько штук в транспортной коробке и коробок на поддоне: условные числа
  const inBox = { Стаканы: 1000, Крышки: 1000, Коробки: 200, Пакеты: 500, Салфетки: 48, Сиропы: 6 }, PALLET = 48;
  const cartons = r => issue(r) ? 0 : Math.ceil(r.qty / inBox[by.get(r.sku).group]);
  const api = { cartons, PALLET, products: P, get: s => by.get(s), find, guess, parseLine, parsePaste, toQty, price, sum, issue, multiples, oldPrice, total, next, subs, previous };
  if (typeof module !== 'undefined') module.exports = api; else root.Order = api;
})(globalThis);
