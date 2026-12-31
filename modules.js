/* Hábitos y finanzas personales. Usa las utilidades de app.js en tiempo de ejecución. */
'use strict';

/* ================= Hábitos ================= */
const HABIT_DAYS = { todos: [0, 1, 2, 3, 4, 5, 6], laborables: [1, 2, 3, 4, 5], lunsab: [1, 2, 3, 4, 5, 6], finde: [0, 6] };
const habitKey = (h, d) => `h|${h.id}|${d}`;
const habitDue = (h, d) => d >= (h.start || d) && (HABIT_DAYS[h.days] || HABIT_DAYS.todos).includes(parse(d).getDay());
const habitsToday = () => alive('habits').filter(h => habitDue(h, today()));

function habitStreak(h) {
  let d = parse(today()), n = 0;
  if (!check(habitKey(h, iso(d)))) d = addDays(d, -1); // hoy pendiente no rompe la racha
  for (; iso(d) >= (h.start || today()); d = addDays(d, -1)) {
    const s = iso(d);
    if (check(habitKey(h, s))) n++;
    else if (habitDue(h, s)) break;
  }
  return n;
}
// Porcentaje sobre los días que tocaban, desde que existe el hábito.
function habitRate(h, days = 30) {
  let due = 0, done = 0;
  for (let i = 0; i < days; i++) {
    const s = iso(addDays(new Date(), -i));
    if (!habitDue(h, s)) continue;
    due++; if (check(habitKey(h, s))) done++;
  }
  return due ? Math.round(done * 100 / due) : 0;
}

function habitRow(h) {
  const done = check(habitKey(h, today()));
  return `<div class="row ${done ? 'done' : ''}">
    <input type="checkbox" data-change="habit" data-id="${h.id}" data-date="${today()}" ${done ? 'checked' : ''} aria-label="${esc(h.name)}">
    <div class="grow"><div class="title"><span class="dot" style="background:${esc(h.color)}"></span>${esc(h.name)}</div>
    <div class="muted">🔥 ${habitStreak(h)} · ${habitRate(h)}% en 30 días</div></div>
    ${btn('edit-habit', '✎', `data-id="${h.id}" aria-label="Editar"`)}</div>`;
}

function habitsView() {
  const all = alive('habits');
  if (!all.length) return card('Hábitos', empty('Crea tu primer hábito: agua, lectura, dormir temprano…'), btn('new-habit', '+ Hábito', '', 'primary'));
  const week = [...Array(7)].map((_, i) => iso(addDays(monday(new Date()), i)));
  const month = parse(ui.habitMonth + '-01');
  const dates = [...Array(new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate())].map((_, i) => `${ui.habitMonth}-${pad(i + 1)}`);
  const cell = (h, d, label) => {
    const on = check(habitKey(h, d)), off = d > today() || (!on && !habitDue(h, d));
    return `<button class="hcell ${on ? 'on' : ''}" data-act="habit-day" data-id="${h.id}" data-date="${d}" ${off ? 'disabled' : ''} aria-pressed="${!!on}" aria-label="${esc(h.name)} ${d}" title="${nice(d)}">${label}</button>`;
  };
  const last7 = [...Array(7)].map((_, i) => {
    const s = iso(addDays(new Date(), i - 6)), due = all.filter(h => habitDue(h, s));
    return { s, pct: due.length ? Math.round(due.filter(h => check(habitKey(h, s))).length * 100 / due.length) : 0 };
  });
  return `<div class="grid">
    ${card('Hoy', habitsToday().map(habitRow).join('') || empty('Hoy no toca ningún hábito.'), btn('new-habit', '+ Hábito', '', 'primary'))}
    ${card('Cumplimiento (7 días)', `<div class="chart">${last7.map(x => `<div title="${nice(x.s)}: ${x.pct}%"><span>${x.pct}%</span><i style="height:${x.pct * 0.65}%"></i>${fmt(parse(x.s), { weekday: 'narrow' })}</div>`).join('')}</div>`)}
  </div><br>
  ${card('Semana', all.map(h => `<div class="row"><div class="grow">${esc(h.name)}</div><div class="hweek">${week.map((d, i) => cell(h, d, 'LMXJVSD'[i])).join('')}</div>${btn('edit-habit', '✎', `data-id="${h.id}" aria-label="Editar"`)}</div>`).join(''))}
  ${card('Mes e historial', `<div class="wrap">${btn('habit-month', '‹', 'data-n="-1" aria-label="Mes anterior"')}<b>${fmt(month, { month: 'long', year: 'numeric' })}</b>${btn('habit-month', '›', 'data-n="1" aria-label="Mes siguiente"')}</div>
    ${all.map(h => {
      const due = dates.filter(d => d <= today() && habitDue(h, d)), done = dates.filter(d => check(habitKey(h, d))).length;
      return `<h3><span class="dot" style="background:${esc(h.color)}"></span>${esc(h.name)}</h3><p class="muted">${done} cumplidos de ${due.length} días${due.length ? ` (${Math.min(100, Math.round(done * 100 / due.length))}%)` : ''}</p><div class="hmonth">${dates.map(d => cell(h, d, +d.slice(8))).join('')}</div>`;
    }).join('')}`)}`;
}

/* ================= Finanzas ================= */
const money = n => new Intl.NumberFormat('es-DO', { style: 'currency', currency: 'DOP' }).format(n || 0);
const amount = v => Math.max(0, Math.round((parseFloat(v) || 0) * 100) / 100);
const sum = list => list.reduce((n, x) => n + Math.round((x.amount || 0) * 100), 0) / 100;
const TX_CATS = ['Comida', 'Transporte', 'Vivienda', 'Servicios', 'Salud', 'Gym', 'Juegos', 'Ocio', 'Deudas', 'Salario', 'Extra', 'Otros'];
const TX_TYPES = [['gasto', 'Gasto'], ['ingreso', 'Ingreso'], ['ahorro', 'Ahorro']];

// Saldos y próximos vencimientos se calculan a partir de los movimientos: borrar un pago lo revierte todo.
const paymentsOf = id => alive('tx').filter(t => t.ref === id);
const debtPaid = d => Math.min(d.total, (d.initial || 0) + sum(paymentsOf(d.id)));
const savedFor = g => (g.initial || 0) + sum(paymentsOf(g.id));
function nextDue(kind, x) {
  const n = paymentsOf(x.id).length;
  if (kind === 'bills') return x.repeat ? iso(monthsLater(parse(x.date), n)) : n ? null : x.date;
  return debtPaid(x) < x.total ? iso(monthsLater(parse(x.date), n)) : null;
}
function duePayments() {
  return ['bills', 'debts'].flatMap(kind => alive(kind).map(x => ({ kind, id: x.id, title: x.name, date: nextDue(kind, x), amount: kind === 'bills' ? x.amount : Math.min(x.installment, x.total - debtPaid(x)) })))
    .filter(x => x.date).sort((a, b) => a.date.localeCompare(b.date));
}
function payRow(p) {
  const late = p.date < today();
  return `<div class="row"><div class="grow">${esc(p.title)}<div class="muted" ${late ? 'style="color:var(--bad)"' : ''}>${nice(p.date)}${late ? ' (vencido)' : ''} · ${money(p.amount)}</div></div>
    ${btn('pay', 'Pagar', `data-kind="${p.kind}" data-id="${p.id}"`, 'primary')}${btn('edit-' + p.kind, '✎', `data-id="${p.id}" aria-label="Editar"`)}</div>`;
}
const monthTotals = m => {
  const list = alive('tx').filter(t => t.date.startsWith(m));
  const of = type => sum(list.filter(t => t.type === type));
  return { list, income: of('ingreso'), expense: of('gasto'), saving: of('ahorro') };
};

function financeView() {
  const m = ui.financeMonth, month = parse(m + '-01'), t = monthTotals(m);
  const budget = +S.settings.budget || 0, used = budget ? Math.round(t.expense * 100 / budget) : 0;
  const stat = (label, value) => `<div class="stat"><span class="muted">${label}</span><b class="amt">${value}</b></div>`;
  const expenses = t.list.filter(x => x.type === 'gasto');
  const cats = TX_CATS.map(c => [c, sum(expenses.filter(x => x.cat === c))]).filter(x => x[1]).sort((a, b) => b[1] - a[1]);
  const fixed = sum(expenses.filter(x => x.nature === 'fijo'));
  const six = [...Array(6)].map((_, i) => { const d = monthsLater(month, i - 5); return { d, ...monthTotals(iso(d).slice(0, 7)) }; });
  const top = Math.max(1, ...six.flatMap(x => [x.income, x.expense]));
  const hbar = (label, value, max) => `<div class="hbar"><div class="wrap"><span class="grow">${label}</span><b>${money(value)}</b></div>${bar(max ? Math.round(value * 100 / max) : 0)}</div>`;
  const pays = duePayments();
  const debts = alive('debts').map(d => `<div class="row"><div class="grow">${esc(d.name)}<div class="muted">Pagado ${money(debtPaid(d))} de ${money(d.total)} · cuota ${money(d.installment)}</div>${bar(Math.round(debtPaid(d) * 100 / (d.total || 1)))}</div>${btn('edit-debts', '✎', `data-id="${d.id}" aria-label="Editar"`)}</div>`).join('');
  const goals = alive('savings').map(g => {
    const saved = savedFor(g), pct = Math.min(100, Math.round(saved * 100 / (g.target || 1)));
    return `<div class="row"><div class="grow">${esc(g.name)}<div class="muted">${money(saved)} de ${money(g.target)} (${pct}%)${g.date ? ' · meta ' + nice(g.date) : ''}</div>${bar(pct)}</div>${btn('save-goal', 'Abonar', `data-id="${g.id}"`)}${btn('edit-savings', '✎', `data-id="${g.id}" aria-label="Editar"`)}</div>`;
  }).join('');
  return `<div class="wrap">${btn('finance-month', '‹', 'data-n="-1" aria-label="Mes anterior"')}<h2>${fmt(month, { month: 'long', year: 'numeric' })}</h2>${btn('finance-month', '›', 'data-n="1" aria-label="Mes siguiente"')}${btn('new-tx', '+ Movimiento', '', 'primary')}</div><br>
    <div class="stats">${stat('Ingresos', money(t.income))}${stat('Gastos', money(t.expense))}${stat('Ahorro', money(t.saving))}${stat('Disponible', money(t.income - t.expense - t.saving))}</div>
    <div class="grid">
      ${card('Presupuesto mensual', budget ? `<p>${money(t.expense)} de ${money(budget)} (${used}%)</p>${bar(Math.min(100, used))}<p class="muted">${used > 100 ? '⚠ Te pasaste por ' + money(t.expense - budget) : 'Te quedan ' + money(budget - t.expense)}</p>` : empty('Define cuánto quieres gastar al mes.'), btn('budget', budget ? 'Cambiar' : 'Definir'))}
      ${card('Próximos pagos', pays.map(payRow).join('') || empty('Sin vencimientos.'), btn('edit-bills', '+ Pago') + btn('edit-debts', '+ Deuda'))}
      ${card('Gastos por categoría', cats.map(([c, v]) => hbar(c, v, cats[0][1])).join('') || empty('Sin gastos este mes.'))}
      ${card('Fijos y variables', t.expense ? hbar('Fijos', fixed, t.expense) + hbar('Variables', t.expense - fixed, t.expense) : empty('Sin gastos este mes.'))}
      ${card('Ingresos y gastos (6 meses)', `<p class="muted legend"><span class="dot s-in"></span>Ingresos <span class="dot s-out"></span>Gastos</p>
        <div class="chart">${six.map(x => `<div title="${fmt(x.d, { month: 'long' })}: ingresos ${money(x.income)}, gastos ${money(x.expense)}"><span class="pair"><i class="s-in" style="height:${x.income * 100 / top}%"></i><i class="s-out" style="height:${x.expense * 100 / top}%"></i></span>${fmt(x.d, { month: 'short' })}</div>`).join('')}</div>
        <details><summary class="muted">Ver cifras</summary><table>${six.map(x => `<tr><th>${fmt(x.d, { month: 'short', year: '2-digit' })}</th><td>${money(x.income)}</td><td>${money(x.expense)}</td></tr>`).join('')}</table></details>`)}
      ${card('Metas de ahorro', goals || empty('Sin metas todavía.'), btn('edit-savings', '+ Meta'))}
      ${card('Deudas y cuotas', debts || empty('Sin deudas registradas.'), btn('edit-debts', '+ Deuda'))}
    </div><br>
    ${card('Movimientos del mes', t.list.sort((a, b) => b.date.localeCompare(a.date)).map(x => `<div class="row"><div class="grow">${esc(x.desc || x.cat)}<div class="muted">${nice(x.date)} · ${esc(x.cat)}${x.type === 'gasto' ? ' · ' + esc(x.nature) : ''}</div></div><b>${x.type === 'ingreso' ? '+' : '−'} ${money(x.amount)}</b>${btn('edit-tx', '✎', `data-id="${x.id}" aria-label="Editar"`)}</div>`).join('') || empty('Sin movimientos.'), btn('csv', 'Exportar CSV'))}`;
}

// Un texto que empieza con = + - @ se ejecutaría como fórmula al abrir el CSV en Excel.
const csvCell = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
const toCSV = () => '\ufeff' + [['Fecha', 'Tipo', 'Categoría', 'Fijo o variable', 'Descripción', 'Monto'],
  ...alive('tx').sort((a, b) => a.date.localeCompare(b.date)).map(t => [t.date, t.type, t.cat, t.type === 'gasto' ? t.nature : '', t.desc, t.amount])]
  .map(r => r.map(csvCell).join(',')).join('\r\n');

/* ---------- formularios y acciones ---------- */
function moneyForm(kind, title, fields, defaults, id, numbers) {
  const item = id ? byId(kind, id) : defaults;
  form(title, fields, item, v => {
    numbers.forEach(k => { v[k] = amount(v[k]); });
    upsert(kind, { ...item, ...v });
  }, id && (() => remove(kind, id)));
}
const required = { required: true };
const MODULE_ACTIONS = {
  'new-habit': () => ACTIONS['edit-habit']({}),
  'edit-habit': d => editor('habits', 'Hábito', [['name', 'Nombre'], ['days', 'Qué días', 'select', [['todos', 'Todos los días'], ['laborables', 'Lunes a viernes'], ['lunsab', 'Lunes a sábado'], ['finde', 'Fines de semana']]], ['color', 'Color', 'color'], ['start', 'Desde', 'date', required]],
    { days: 'todos', color: '#8b5cf6', start: today() }, d.id),
  'habit-day': d => { const h = byId('habits', d.id), k = habitKey(h, d.date); setCheck(k, check(k) ? 0 : 1); },
  'habit-month': d => { ui.habitMonth = iso(monthsLater(parse(ui.habitMonth + '-01'), +d.n)).slice(0, 7); render(); },
  'finance-month': d => { ui.financeMonth = iso(monthsLater(parse(ui.financeMonth + '-01'), +d.n)).slice(0, 7); render(); },
  'new-tx': () => ACTIONS['edit-tx']({}),
  'edit-tx': d => moneyForm('tx', 'Movimiento', [['type', 'Tipo', 'select', TX_TYPES], ['amount', 'Monto (RD$)', 'number', required], ['date', 'Fecha', 'date', required], ['cat', 'Categoría', 'select', TX_CATS.map(c => [c, c])], ['nature', 'Si es gasto', 'select', [['variable', 'Variable'], ['fijo', 'Fijo']]], ['desc', 'Descripción']],
    { type: 'gasto', date: today(), cat: 'Comida', nature: 'variable' }, d.id, ['amount']),
  'edit-bills': d => moneyForm('bills', 'Pago con vencimiento', [['name', 'Nombre'], ['amount', 'Monto (RD$)', 'number', required], ['date', 'Primer vencimiento', 'date', required], ['repeat', 'Se repite', 'select', [['monthly', 'Cada mes'], ['', 'Una sola vez']]]],
    { date: today(), repeat: 'monthly' }, d.id, ['amount']),
  'edit-debts': d => moneyForm('debts', 'Deuda', [['name', 'Nombre'], ['total', 'Total de la deuda (RD$)', 'number', required], ['initial', 'Ya pagado antes de registrarla', 'number'], ['installment', 'Cuota mensual', 'number', required], ['date', 'Próxima cuota', 'date', required]],
    { date: today(), initial: 0 }, d.id, ['total', 'initial', 'installment']),
  'edit-savings': d => moneyForm('savings', 'Meta de ahorro', [['name', 'Nombre'], ['target', 'Meta (RD$)', 'number', required], ['initial', 'Ya ahorrado', 'number'], ['date', 'Fecha objetivo', 'date']],
    { initial: 0 }, d.id, ['target', 'initial']),
  'save-goal': d => {
    const g = byId('savings', d.id);
    form('Abonar a ' + esc(g.name), [['amount', 'Monto (RD$)', 'number', required], ['date', 'Fecha', 'date', required]], { date: today() },
      v => { if (amount(v.amount)) upsert('tx', { type: 'ahorro', amount: amount(v.amount), date: v.date, cat: 'Otros', desc: 'Ahorro: ' + g.name, ref: g.id }); });
  },
  pay: d => {
    const p = duePayments().find(x => x.kind === d.kind && x.id === d.id);
    if (!p || !confirm(`¿Registrar el pago de ${p.title} por ${money(p.amount)}?`)) return;
    // Id estable por vencimiento: pagar en dos dispositivos no duplica el gasto.
    upsert('tx', { id: `pay-${p.id}-${p.date}`, type: 'gasto', amount: p.amount, date: today(), cat: p.kind === 'debts' ? 'Deudas' : 'Servicios', nature: 'fijo', desc: p.title, ref: p.id, deleted: false });
  },
  budget: () => form('Presupuesto mensual', [['budget', 'Máximo de gastos al mes (RD$)', 'number']], { budget: S.settings.budget || '' }, v => setSettings({ budget: amount(v.budget) })),
  csv: () => download(`onyx-finanzas-${today()}.csv`, toCSV(), 'text/csv;charset=utf-8')
};
const MODULE_CHANGES = {
  habit: el => setCheck(habitKey(byId('habits', el.dataset.id), el.dataset.date), el.checked ? 1 : 0)
};
