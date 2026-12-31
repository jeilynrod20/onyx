/* Interfaz de ONYX. Todo texto del usuario o importado pasa por esc(). */
'use strict';
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const today = () => iso(ahora());
const fmt = (d, o) => new Intl.DateTimeFormat(locale(), o).format(d);
// Las horas se guardan como HH:mm y se muestran en formato de 12 horas.
const hora = t => t ? fmt(new Date(2000, 0, 1, ...t.split(':').map(Number)), { hour: 'numeric', minute: '2-digit', hour12: true }) : '';
const nice = s => fmt(parse(s), { weekday: 'short', day: 'numeric', month: 'short' });
const monday = d => addDays(d, -((d.getDay() + 6) % 7));
const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const PRIORITY = { alta: ['Alta', 'var(--bad)'], media: ['Media', 'var(--warn)'], baja: ['Baja', 'var(--ok)'] };
const REPEAT = [['', 'No se repite'], ['daily', 'Cada día'], ['weekly', 'Cada semana'], ['monthly', 'Cada mes'], ['yearly', 'Cada año']];

const ui = { view: 'inicio', taskFilter: 'hoy', calView: 'mes', calDate: today(), gymDay: null, habitMonth: today().slice(0, 7), financeMonth: today().slice(0, 7), goalFilter: 'todas', memoryFilter: 'todos', prompt: '', chat: [], aiBusy: false, password: '', openList: '', tool: { ip: '', size: '', unit: 'GB', gb: '', mbps: '', len: '16', symbols: true } };

/* ---------- recurrencia ---------- */
function monthsLater(d, n) {
  const last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate();
  return new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), last));
}
function nextDate(s, repeat) {
  const d = parse(s);
  return iso(repeat === 'daily' ? addDays(d, 1) : repeat === 'weekly' ? addDays(d, 7) : monthsLater(d, repeat === 'yearly' ? 12 : 1));
}
function occursOn(e, day) {
  if (day < e.date) return false;
  if (day === e.date) return true;
  const a = parse(e.date), b = parse(day);
  if (e.until && day > e.until) return false;
  if (e.repeat === 'daily') return true;
  if (e.repeat === 'weekly') return a.getDay() === b.getDay();
  if (e.repeat === 'monthly') return a.getDate() === b.getDate();
  if (e.repeat === 'yearly') return a.getDate() === b.getDate() && a.getMonth() === b.getMonth();
  return false;
}
function itemsOn(day) {
  const ev = alive('events').filter(e => occursOn(e, day)).map(e => ({ ...e, kind: 'events' }));
  const tk = alive('tasks').filter(t => t.date === day).map(t => ({ ...t, kind: 'tasks', color: byId('categories', t.cat)?.color }));
  const pay = duePayments().filter(x => x.date === day).map(x => ({ ...x, kind: x.kind, color: '#fbbf24', title: `💳 ${x.title}` }));
  const gl = alive('goals').filter(g => g.date === day && !g.done).map(g => ({ id: g.id, date: g.date, kind: 'goals', color: '#22d3ee', title: `🎯 ${g.title}` }));
  const sp = alive('dates').filter(d => fallsOn(d, day)).map(d => ({ id: d.id, kind: 'dates', color: '#f472b6', title: `${dateIcon(d)} ${d.name}` }));
  return [...ev, ...tk, ...pay, ...gl, ...sp].sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
}

/* ---------- diarias y gym ---------- */
// El "día de juego" cambia a la hora de reinicio de cada juego.
function gameDay(g, now = ahora()) {
  const [h, m] = (g.reset || '00:00').split(':').map(Number);
  return iso(new Date(now.getTime() - (h * 60 + m) * 60000));
}
const gameKey = (g, day = gameDay(g)) => `g|${g.id}|${day}`;
const dailyGames = () => alive('games').filter(g => g.daily);
function streak(g) {
  let d = parse(gameDay(g)), n = 0;
  if (!check(gameKey(g, iso(d)))) d = addDays(d, -1); // hoy aún pendiente no rompe la racha
  while (check(gameKey(g, iso(d)))) { n++; d = addDays(d, -1); }
  return n;
}
const exKey = (date, ex) => `x|${date}|${ex.id}`;
const gymFor = date => alive('gym').find(d => d.weekday === parse(date).getDay());
function gymProgress(day, date) {
  const total = day.ex.reduce((n, e) => n + e.sets, 0);
  const done = day.ex.reduce((n, e) => n + Math.min(check(exKey(date, e)), e.sets), 0);
  return { done, total, pct: total ? Math.round(done * 100 / total) : 0 };
}
// Fecha de esta semana (lunes a domingo) que corresponde al día de la rutina.
const dateOfWeekday = wd => iso(addDays(monday(ahora()), (wd + 6) % 7));

/* ---------- piezas de UI ---------- */
const bar = p => `<div class="bar"><i style="width:${p}%"></i></div>`;
const card = (title, body, actions = '') => `<section class="card"><div class="head"><h2>${title}</h2><div class="wrap">${actions}</div></div>${body}</section>`;
const empty = t => `<p class="muted">${t}</p>`;
const btn = (act, label, data = '', cls = '') => `<button class="${cls}" data-act="${act}" ${data}>${label}</button>`;

function taskRow(t) {
  const c = byId('categories', t.cat), p = PRIORITY[t.priority] || PRIORITY.media;
  const late = !t.done && t.date && t.date < today();
  return `<div class="row ${t.done ? 'done' : ''}">
    <input type="checkbox" data-change="task-done" data-id="${t.id}" ${t.done ? 'checked' : ''} aria-label="Completar ${esc(t.title)}">
    <div class="grow"><div class="title">${esc(t.title)}</div>
      <div class="muted">${c ? `<span class="dot" style="background:${esc(c.color)}"></span>${esc(c.name)} · ` : ''}<span style="color:${p[1]}">${p[0]}</span>
      ${t.date ? ` · <span style="${late ? 'color:var(--bad)' : ''}">${nice(t.date)} ${esc(hora(t.time))}${late ? ' (vencida)' : ''}</span>` : ''}${t.repeat ? ' · ↻' : ''}</div></div>
    ${btn('edit-task', '✎', `data-id="${t.id}" aria-label="Editar"`)}</div>`;
}
function gameRow(g) {
  const done = check(gameKey(g));
  return `<div class="row ${done ? 'done' : ''}">
    <input type="checkbox" data-change="game" data-id="${g.id}" ${done ? 'checked' : ''} aria-label="${esc(g.name)}">
    <div class="grow"><div class="title"><span class="dot" style="background:${esc(g.color)}"></span>${esc(g.name)}</div>
    <div class="muted">${esc(g.slot)} · reinicia ${esc(hora(g.reset))} · 🔥 ${streak(g)}</div></div>
    ${btn('edit-game', '✎', `data-id="${g.id}" aria-label="Editar"`)}</div>`;
}

function miniCal(anchor, big = false) {
  const d = parse(anchor), first = monday(new Date(d.getFullYear(), d.getMonth(), 1));
  let out = ['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(x => `<span class="dow">${x}</span>`).join('');
  for (let i = 0; i < 42; i++) {
    const x = addDays(first, i), s = iso(x), items = itemsOn(s);
    const marks = big
      ? items.slice(0, 3).map(e => `<span class="ev" style="border-color:${esc(e.color || '#8b5cf6')}">${esc(e.title)}</span>`).join('')
      : items.length ? `<span class="dot" style="background:${esc(items[0].color || '#8b5cf6')}"></span>` : '';
    out += `<button data-act="pick-day" data-date="${s}" class="${x.getMonth() !== d.getMonth() ? 'other' : ''} ${s === today() ? 'today' : ''}" aria-label="${s}"><span>${x.getDate()}</span>${marks}</button>`;
  }
  return `<div class="cal ${big ? 'big' : ''}">${out}</div>`;
}

function upcoming(days = 14) {
  const out = [];
  for (let i = 0; i < days; i++) {
    const s = iso(addDays(ahora(), i));
    itemsOn(s).filter(x => !x.done).forEach(x => out.push({ ...x, on: s }));
  }
  return out;
}

function notifications() {
  const out = [], now = ahora(), t = today();
  alive('tasks').filter(x => !x.done && x.date && x.date < t).forEach(x => out.push(`⚠ Vencida: ${x.title}`));
  itemsOn(t).filter(x => !x.done).forEach(x => out.push(`📌 Hoy ${hora(x.time)}: ${x.title}`));
  dailyGames().forEach(g => {
    if (check(gameKey(g))) return;
    if ((g.slot === 'Mañana' && now.getHours() >= 6) || (g.slot === 'Noche' && now.getHours() >= 20)) out.push(`🎮 Diarias pendientes: ${g.name}`);
  });
  gtDue().forEach(x => out.push(`✔ Google Tasks: ${x.title}`));
  duePayments().filter(x => x.date > t && x.date <= iso(addDays(ahora(), 3))).forEach(x => out.push(`💳 Vence ${nice(x.date)}: ${x.title}`));
  const habits = habitsToday().filter(h => !check(habitKey(h, t)));
  if (habits.length && now.getHours() >= 18) out.push(`🌱 Hábitos pendientes: ${habits.length}`);
  const gym = gymFor(t);
  if (gym && gymProgress(gym, t).pct < 100) out.push(`💪 Hoy toca ${gym.name}`);
  return out;
}

/* ---------- vistas ---------- */
const hidden = id => S.settings.hidden.includes(id);
const VIEWS = {
  habitos: habitsView,
  finanzas: financeView,
  metas: goalsView,
  personal: personalView,
  ia: assistantView,
  tec: techView,
  correo: mailView,
  inicio() {
    const h = ahora().getHours(), t = today();
    const greet = h < 5 ? 'Buenas noches' : h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
    const tasks = alive('tasks'), pending = tasks.filter(x => !x.done);
    const doneToday = tasks.filter(x => x.done && x.doneOn === t).length;
    const dueToday = pending.filter(x => x.date && x.date <= t);
    const games = dailyGames(), gDone = games.filter(g => check(gameKey(g))).length;
    const gym = gymFor(t), gp = gym && gymProgress(gym, t);
    const stat = (label, value, pct) => `<div class="stat"><span class="muted">${label}</span><b>${value}</b>${pct === undefined ? '' : bar(pct)}</div>`;
    const chart = [...Array(7)].map((_, i) => {
      const d = addDays(ahora(), i - 6), n = tasks.filter(x => x.done && x.doneOn === iso(d)).length;
      return { d, n };
    });
    const max = Math.max(1, ...chart.map(c => c.n));
    const counts = alive('countdowns').sort((a, b) => a.date.localeCompare(b.date)).map(c => {
      const n = Math.round((parse(c.date) - parse(t)) / 86400000);
      return `<div class="row"><div class="grow">${esc(c.title)}<div class="muted">${nice(c.date)}</div></div><b>${n > 0 ? n + ' días' : n === 0 ? '¡Hoy!' : 'hace ' + -n + ' días'}</b>${btn('edit-countdown', '✎', `data-id="${c.id}" aria-label="Editar"`)}</div>`;
    }).join('');
    const next = upcoming().slice(0, 6).map(x => `<div class="row"><span class="dot" style="background:${esc(x.color || '#8b5cf6')}"></span><div class="grow">${esc(x.title)}<div class="muted">${nice(x.on)} ${esc(hora(x.time))}</div></div></div>`).join('');
    return `<section class="card hero"><div><h1>${greet}${S.settings.name ? ', ' + esc(S.settings.name) : ''}</h1><div class="muted">${fmt(ahora(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
        <p>${dueToday.length} tareas para hoy · ${games.length - gDone} diarias por hacer · ${gym ? esc(gym.name) : 'descanso de gym'}</p></div>
        <div class="wrap">${artImg()}<div class="clock" id="clock"></div></div></section>
      <div class="stats">${stat('Pendientes', pending.length + (games.length - gDone) + (gym && gp.pct < 100 ? 1 : 0) + habitsToday().filter(h => !check(habitKey(h, t))).length + gtDue().length)}${stat('Completadas hoy', doneToday)}${stat('Diarias', `${gDone}/${games.length}`, games.length ? gDone * 100 / games.length : 0)}${stat('Gym de hoy', gym ? gp.pct + '%' : 'Descanso', gym ? gp.pct : undefined)}</div>
      <div class="grid">
        ${card('Diarias', games.map(gameRow).join('') || empty('Sin juegos.'))}
        ${hidden('habitos') ? '' : card('Hábitos de hoy', habitsToday().map(habitRow).join('') || empty('Sin hábitos para hoy.'), btn('new-habit', '+ Hábito'))}
        ${hidden('finanzas') ? '' : card('Próximos pagos', duePayments().slice(0, 4).map(payRow).join('') || empty('Sin vencimientos.'), btn('edit-bills', '+ Pago'))}
        ${hidden('metas') ? '' : card('Mis metas', alive('goals').filter(g => !g.done).slice(0, 4).map(g => `<div class="row"><div class="grow">${esc(g.title)}${bar(goalProgress(g))}</div><b>${goalProgress(g)}%</b></div>`).join('') || empty('Sin metas activas.'), btn('edit-goals', '+ Meta'))}
        ${hidden('tareas') ? '' : gtCard(true)}
        ${card('Para hoy', dueToday.map(taskRow).join('') || empty('Nada pendiente para hoy.'), btn('new-task', '+ Tarea', '', 'primary'))}
        ${card('Calendario', miniCal(t))}
        ${card('Próximos 14 días', next || empty('Sin eventos ni vencimientos.'), btn('new-event', '+ Evento'))}
        ${card('Post-its', `<div class="posts">${alive('notes').map(n => `<div class="post"><textarea data-change="note" data-id="${n.id}" aria-label="Nota">${esc(n.text)}</textarea>${btn('del-note', '×', `data-id="${n.id}" aria-label="Borrar nota"`)}</div>`).join('')}</div>${alive('notes').length ? '' : empty('Sin notas.')}`, btn('new-note', '+ Nota'))}
        ${card('Cuenta regresiva', counts || empty('Agrega un viaje, estreno o meta.'), btn('new-countdown', '+ Fecha'))}
        ${card('Tareas completadas (7 días)', `<div class="chart">${chart.map(c => `<div><span>${c.n}</span><i style="height:${c.n * 70 / max}%"></i>${fmt(c.d, { weekday: 'narrow' })}</div>`).join('')}</div>`)}
        ${card('Accesos directos', `<div class="wrap">${alive('links').map(l => `<span class="wrap"><a href="${esc(/^https?:\/\//i.test(l.url) ? l.url : '#')}" target="_blank" rel="noopener noreferrer">${esc(l.name)}</a>${btn('edit-link', '✎', `data-id="${l.id}" aria-label="Editar acceso"`)}</span>`).join('')}</div>`, btn('new-link', '+ Acceso'))}
      </div>`;
  },

  tareas() {
    const t = today(), ws = iso(monday(ahora())), we = iso(addDays(monday(ahora()), 6)), f = ui.taskFilter;
    const filters = [['hoy', 'Hoy'], ['semana', 'Semana'], ['mes', 'Mes'], ['todas', 'Pendientes'], ['historial', 'Historial']];
    const list = alive('tasks').filter(x => {
      if (f === 'historial') return x.done;
      if (x.done) return false;
      if (f === 'hoy') return x.date && x.date <= t;
      if (f === 'semana') return x.date && x.date <= we;
      if (f === 'mes') return x.date && x.date.slice(0, 7) <= t.slice(0, 7);
      return true;
    }).sort((a, b) => f === 'historial' ? (b.doneOn || '').localeCompare(a.doneOn || '') : ((a.date || '9') + (a.time || '')).localeCompare((b.date || '9') + (b.time || '')));
    const week = alive('tasks').filter(x => x.date >= ws && x.date <= we), pct = week.length ? Math.round(week.filter(x => x.done).length * 100 / week.length) : 0;
    return card('Tareas', `<div class="wrap">${filters.map(([k, l]) => btn('filter', l, `data-f="${k}"`, f === k ? 'on' : '')).join('')}</div>
      <p class="muted">Progreso de la semana: ${pct}%</p>${bar(pct)}
      ${list.map(taskRow).join('') || empty('No hay tareas en esta vista.')}`, btn('new-task', '+ Tarea', '', 'primary'))
      + gtCard(false)
      + card('Categorías', `<div class="wrap">${alive('categories').map(c => btn('edit-category', `<span class="dot" style="background:${esc(c.color)}"></span>${esc(c.name)}`, `data-id="${c.id}"`)).join('')}</div>`, btn('new-category', '+ Categoría'));
  },

  diarias() {
    const games = alive('games');
    const hist = games.filter(g => g.daily).map(g => {
      const days = [...Array(30)].map((_, i) => iso(addDays(parse(gameDay(g)), i - 29)));
      const n = days.filter(d => check(gameKey(g, d))).length;
      const week = days.slice(-7).map(d => `<span title="${d}">${check(gameKey(g, d)) ? '🟪' : '⬛'}</span>`).join('');
      return `<div class="row"><div class="grow">${esc(g.name)}<div>${week}</div><div class="muted">Últimos 30 días: ${n} (${Math.round(n * 100 / 30)}%)</div>${bar(n * 100 / 30)}</div><b>🔥 ${streak(g)}</b></div>`;
    }).join('');
    return `<div class="grid">${['Mañana', 'Noche', 'Libre'].map(slot => {
      const list = games.filter(g => g.slot === slot);
      return list.length ? card(slot, list.map(gameRow).join('')) : '';
    }).join('')}${card('Rachas y estadísticas', hist || empty('Sin juegos diarios.'))}</div>
    <p>${btn('new-game', '+ Juego', '', 'primary')}</p>`;
  },

  gym() {
    const days = alive('gym').sort((a, b) => (a.weekday + 6) % 7 - (b.weekday + 6) % 7);
    const day = days.find(d => d.id === ui.gymDay) || gymFor(today()) || days[0];
    if (!day) return card('Gym', empty('Sin rutinas.'), btn('new-gymday', '+ Día'));
    const date = dateOfWeekday(day.weekday), p = gymProgress(day, date);
    const rows = day.ex.map(e => {
      const n = check(exKey(date, e));
      const sets = [...Array(e.sets)].map((_, i) => btn('set', n > i ? '✓' : i + 1, `data-ex="${e.id}" data-n="${i + 1}" data-date="${date}" aria-label="Serie ${i + 1}" aria-pressed="${n > i}"`, n > i ? 'on' : '')).join('');
      const w = S.checks['w|' + e.name]?.v || '';
      return `<div class="row ${n >= e.sets ? 'done' : ''}"><div class="grow"><div class="title">${esc(e.name)}</div>
        <div class="muted">${e.sets > 1 ? e.sets + ' × ' : ''}${esc(e.reps)}${e.rest ? ' · descanso ' + esc(e.rest) : ''}</div>
        <div class="wrap sets">${sets}${e.sets > 1 ? `<input class="weight" inputmode="decimal" placeholder="peso" aria-label="Peso de ${esc(e.name)}" data-change="weight" data-name="${esc(e.name)}" value="${esc(w)}">` : ''}${e.rest ? btn('rest', '⏱', `data-rest="${esc(e.rest)}" aria-label="Iniciar descanso"`) : ''}</div></div>
        ${btn('edit-ex', '✎', `data-day="${day.id}" data-ex="${e.id}" aria-label="Editar ejercicio"`)}</div>`;
    }).join('');
    const history = [...Array(28)].map((_, i) => addDays(ahora(), i - 27)).map(d => {
      const g = gymFor(iso(d)); return g ? { d: iso(d), name: g.name, ...gymProgress(g, iso(d)) } : null;
    }).filter(x => x && x.done).reverse();
    return `<div class="days">${days.map(d => btn('gym-day', `${WEEKDAYS[d.weekday].slice(0, 3)} · ${esc(d.name)}`, `data-id="${d.id}"`, d.id === day.id ? 'on' : '')).join('')}</div>
      <p class="muted" id="rest-timer" aria-live="polite"></p>
      ${card(esc(day.name), `<p class="muted">${fmt(parse(date), { weekday: 'long', day: 'numeric', month: 'short' })} ·${p.done}/${p.total} series (${p.pct}%)</p>${bar(p.pct)}${rows}`,
        btn('edit-gymday', 'Cambiar día', `data-id="${day.id}"`) + btn('new-ex', '+ Ejercicio', `data-day="${day.id}"`) + btn('new-gymday', '+ Rutina'))}
      ${card('Historial (4 semanas)', history.map(h => `<div class="row"><div class="grow">${esc(h.name)}<div class="muted">${nice(h.d)}</div></div><b>${h.pct}%</b></div>`).join('') || empty('Aún no hay entrenamientos marcados.'))}
      <p class="muted">Samsung Health no se conecta automáticamente: registra el reloj allí y marca las series aquí.</p>`;
  },

  calendario() {
    const d = parse(ui.calDate), v = ui.calView;
    const list = s => itemsOn(s).map(x => `<div class="row"><span class="dot" style="background:${esc(x.color || '#8b5cf6')}"></span><div class="grow ${x.done ? 'muted' : ''}">${esc(x.title)}<div class="muted">${esc(hora(x.time) || 'Todo el día')}${x.repeat ? ' · ↻' : ''}</div></div>${btn(x.kind === 'events' ? 'edit-event' : x.kind === 'tasks' ? 'edit-task' : 'edit-' + x.kind, '✎', `data-id="${x.id}" aria-label="Editar"`)}</div>`).join('') || empty('Libre.');
    let body, title;
    if (v === 'mes') { title = fmt(d, { month: 'long', year: 'numeric' }); body = miniCal(ui.calDate, true); }
    else if (v === 'semana') {
      const m = monday(d); title = `Semana del ${fmt(m, { day: 'numeric', month: 'long' })}`;
      body = [...Array(7)].map((_, i) => { const s = iso(addDays(m, i)); return `<h3>${nice(s)}</h3>${list(s)}`; }).join('');
    } else { title = fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }); body = list(ui.calDate); }
    return card(esc(title), `<div class="wrap">${btn('cal-move', '‹', 'data-n="-1" aria-label="Anterior"')}${btn('cal-today', 'Hoy')}${btn('cal-move', '›', 'data-n="1" aria-label="Siguiente"')}
      ${[['mes', 'Mes'], ['semana', 'Semana'], ['dia', 'Día']].map(([k, l]) => btn('cal-view', l, `data-v="${k}"`, v === k ? 'on' : '')).join('')}</div><br>${body}`, btn('new-event', '+ Evento', '', 'primary'))
      + card('Importar y exportar (.ics)', `<div class="wrap">${btn('ics-export', 'Exportar mis eventos')}<label>Importar: <input type="file" accept=".ics,text/calendar" data-change="ics-import"></label></div>
        <p class="muted">Funciona con Google Calendar, Apple y Outlook. No es sincronización automática. No importes el calendario de la empresa.</p>`);
  },

  ajustes() {
    const s = S.settings;
    const sel = (k, opts) => `<select data-change="setting" data-k="${k}">${opts.map(([v, l]) => `<option value="${v}" ${(s[k] ?? { art: 'pantera', lang: 'es', timezone: '' }[k]) === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
    const inp = (k, type, extra = '') => `<input type="${type}" data-change="setting" data-k="${k}" value="${esc(s[k])}" ${extra}>`;
    const row = (l, c) => `<div class="row"><div class="grow">${l}</div>${c}</div>`;
    return `<div class="grid">
      ${card('Apariencia', row('Tema', sel('theme', [['dark', 'Oscuro'], ['light', 'Claro']])) + row('Fondo', sel('pattern', [['hex', 'Hexagonal'], ['dots', 'Punteado'], ['grid', 'Cuadriculado'], ['plain', 'Liso']])) + row('Intensidad del patrón', inp('intensity', 'range', 'min="0" max="100"')) + row('Tamaño del patrón', inp('psize', 'range', 'min="28" max="110"')) + row('Tipografía', sel('font', [['ejecutiva', 'Ejecutiva'], ['clasica', 'Clásica'], ['tech', 'Tech']])))}
      ${card('Ilustración, idioma y hora', row('Ilustración', sel('art', [['pantera', 'Pantera'], ['circuito', 'Circuito'], ['orbita', 'Órbita'], ['propia', 'Imagen propia'], ['ninguna', 'Ninguna']])) + row('Imagen propia', '<input type="file" accept="image/*" data-change="art-image" aria-label="Imagen propia">') + row('Idioma', sel('lang', [['es', 'Español'], ['en', 'English']])) + row('Zona horaria', sel('timezone', [['', 'La del dispositivo'], ...(Intl.supportedValuesOf?.('timeZone') || ['America/Santo_Domingo', 'America/New_York', 'Europe/Madrid']).map(z => [z, z])])) + '<p class="muted">El inglés traduce menús, títulos y botones; algunos textos explicativos siguen en español.</p>')}
      ${card('Identidad y módulos', row('Tu nombre', inp('name', 'text')) + row('Proyecto', inp('project', 'text')) + row('Frase', inp('motto', 'text')) + MODULES.filter(m => m.optional).map(m => row('Mostrar ' + m.label, `<input type="checkbox" data-change="module" data-k="${m.id}" ${s.hidden.includes(m.id) ? '' : 'checked'}>`)).join(''))}
      ${card('Respaldo', `<div class="wrap">${btn('export', 'Descargar respaldo', '', 'primary')}<label>Restaurar: <input type="file" accept=".json,application/json" data-change="import"></label></div>
        <p class="muted">Restaurar combina el archivo con lo que ya tienes; gana el cambio más reciente.</p>${btn('wipe', 'Borrar los datos de este dispositivo', '', 'danger')}`)}
      ${card('Google Drive', `<p class="muted">Pega el Client ID de tu proyecto de Google Cloud (ver LEEME.md). Usa tu Drive personal, no el de la empresa.</p>
        <div class="wrap"><input id="cid" placeholder="xxxx.apps.googleusercontent.com" value="${esc(Drive.clientId())}" aria-label="Client ID">${btn('save-cid', 'Guardar')}${btn('drive', 'Conectar y sincronizar', '', 'primary')}</div>`)}
      ${card('Avisos', `<p class="muted">Recordatorios del navegador; solo suenan con la app abierta.</p>${btn('ask-notify', 'Activar avisos')}`)}
    </div>`;
  }
};

const MODULES = [
  { id: 'inicio', label: 'Inicio', icon: '◈', group: 'Mi día' },
  { id: 'tareas', label: 'Tareas', icon: '✓', group: 'Mi día', optional: true },
  { id: 'calendario', label: 'Calendario', icon: '▦', group: 'Mi día', optional: true },
  { id: 'diarias', label: 'Diarias', icon: '🎮', group: 'Personal', optional: true },
  { id: 'gym', label: 'Gym', icon: '💪', group: 'Personal', optional: true },
  { id: 'habitos', label: 'Hábitos', icon: '🌱', group: 'Personal', optional: true },
  { id: 'finanzas', label: 'Finanzas', icon: '💰', group: 'Personal', optional: true },
  { id: 'metas', label: 'Metas', icon: '🎯', group: 'Personal', optional: true },
  { id: 'personal', label: 'Mi espacio', icon: '💜', group: 'Personal', optional: true },
  { id: 'ia', label: 'Asistente IA', icon: '✨', group: 'Herramientas', optional: true },
  { id: 'tec', label: 'Tecnología', icon: '🛠', group: 'Herramientas', optional: true },
  { id: 'correo', label: 'Correo', icon: '📨', group: 'Herramientas', optional: true },
  { id: 'ajustes', label: 'Ajustes', icon: '⚙', group: 'Sistema' }
];
const FONTS = {
  ejecutiva: ['"Segoe UI Variable Text","Segoe UI",Roboto,sans-serif', '"Bahnschrift","Segoe UI",Roboto,sans-serif'],
  clasica: ['Georgia,"Noto Serif",serif', 'Georgia,"Noto Serif",serif'],
  tech: ['"Cascadia Code",Consolas,"Roboto Mono",monospace', '"Cascadia Code",Consolas,"Roboto Mono",monospace']
};

/* ---------- render ---------- */
function applyLook() {
  const s = S.settings, r = document.documentElement;
  r.dataset.theme = s.theme;
  document.body.dataset.pattern = s.pattern;
  r.style.setProperty('--psize', s.psize + 'px');
  r.style.setProperty('--font', FONTS[s.font][0]);
  r.style.setProperty('--display', FONTS[s.font][1]);
  // La intensidad se controla con un velo del color de fondo sobre el patrón.
  let veil = $('#bg-veil');
  if (!veil) { veil = document.createElement('div'); veil.id = 'bg-veil'; document.body.append(veil); }
  veil.style.opacity = 1 - s.intensity / 100;
  document.title = s.name ? `${s.project} — Panel de ${s.name}` : s.project;
}

function render() {
  applyLook();
  if (hidden(ui.view)) ui.view = 'inicio';
  const groups = [...new Set(MODULES.map(m => m.group))];
  $('#side').innerHTML = `<div class="brand"><img src="icon.svg" alt=""><b>${esc(S.settings.project)}</b></div>`
    + groups.map(g => `<details open><summary>${g}</summary>${MODULES.filter(m => m.group === g && !hidden(m.id)).map(m => `<a href="#${m.id}" class="${m.id === ui.view ? 'active' : ''}"><span>${m.icon}</span>${m.label}</a>`).join('')}</details>`).join('')
    + (S.settings.motto ? `<p class="motto">“${esc(S.settings.motto)}”</p>` : '');
  $('#view').innerHTML = VIEWS[ui.view]();
  const n = notifications().length;
  $('#bell-count').textContent = n || '';
  tick();
}

function tick() {
  const c = $('#clock');
  if (c) c.textContent = ahora().toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true });
}

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('show'), 2600);
}

/* ---------- formularios ---------- */
function form(title, fields, values, onSave, onDelete) {
  const m = $('#modal');
  const field = ([k, label, type = 'text', opts]) => {
    const v = values[k] ?? '';
    const control = type === 'file' ? `<input name="${k}" type="file" accept="image/*">`
      : type === 'select' ? `<select name="${k}">${opts.map(([o, l]) => `<option value="${esc(o)}" ${String(o) === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`
      : type === 'textarea' ? `<textarea name="${k}" rows="3">${esc(v)}</textarea>`
      : `<input name="${k}" type="${type}" ${type === 'number' ? 'step="any" min="0"' : ''} value="${esc(v)}" ${k === 'title' || k === 'name' ? 'required' : ''} ${opts?.required ? 'required' : ''}>`;
    return `<label>${label}${control}</label>`;
  };
  m.innerHTML = `<form><h2>${title}</h2>${fields.map(field).join('')}<div class="wrap"><button class="primary">Guardar</button><button type="button" id="m-cancel">Cancelar</button>${onDelete ? '<button type="button" class="danger" id="m-del">Eliminar</button>' : ''}</div></form>`;
  m.querySelector('form').onsubmit = e => { e.preventDefault(); m.close(); onSave(Object.fromEntries(new FormData(e.target))); };
  $('#m-cancel').onclick = () => m.close();
  if (onDelete) $('#m-del').onclick = () => { if (confirm('¿Eliminar este registro?')) { m.close(); onDelete(); } };
  m.showModal();
}

function editor(kind, title, fields, defaults, id, map = v => v) {
  const item = id ? byId(kind, id) : defaults;
  form(title, fields, item, v => upsert(kind, map({ ...item, ...v })), id && (() => remove(kind, id)));
}
const catOptions = () => alive('categories').map(c => [c.id, c.name]);
const EDIT = {
  task: id => editor('tasks', 'Tarea', [['title', 'Título'], ['date', 'Fecha', 'date'], ['time', 'Hora', 'time'], ['priority', 'Prioridad', 'select', [['alta', 'Alta'], ['media', 'Media'], ['baja', 'Baja']]], ['cat', 'Categoría', 'select', catOptions()], ['repeat', 'Repetición', 'select', REPEAT]],
    { date: today(), priority: 'media', cat: 'personal', done: false }, id, v => ({ ...v, date: v.repeat && !v.date ? today() : v.date })),
  event: id => editor('events', 'Evento', [['title', 'Título'], ['date', 'Fecha', 'date', { required: true }], ['time', 'Hora', 'time'], ['color', 'Color', 'color'], ['repeat', 'Repetición', 'select', REPEAT], ['remind', 'Recordatorio', 'select', [['', 'Sin aviso'], ['0', 'A la hora'], ['10', '10 minutos antes'], ['60', '1 hora antes'], ['1440', '1 día antes']]]],
    { date: ui.view === 'calendario' ? ui.calDate : today(), color: '#8b5cf6' }, id),
  game: id => {
    const item = id ? byId('games', id) : { slot: 'Mañana', reset: '00:00', color: '#8b5cf6', daily: true };
    form('Juego', [['name', 'Nombre'], ['slot', 'Momento', 'select', [['Mañana', 'Mañana'], ['Noche', 'Noche'], ['Libre', 'Libre']]], ['reset', 'Hora de reinicio', 'time'], ['color', 'Color', 'color'], ['daily', 'Cuenta como diaria', 'select', [['si', 'Sí'], ['no', 'No']]]],
      { ...item, daily: item.daily ? 'si' : 'no' },
      v => upsert('games', { ...item, ...v, daily: v.daily === 'si' }), id && (() => remove('games', id)));
  },
  category: id => editor('categories', 'Categoría', [['name', 'Nombre'], ['color', 'Color', 'color']], { color: '#8b5cf6' }, id),
  countdown: id => editor('countdowns', 'Cuenta regresiva', [['title', 'Qué esperas'], ['date', 'Fecha', 'date', { required: true }]], { date: today() }, id),
  link: id => editor('links', 'Acceso directo', [['name', 'Nombre'], ['url', 'Dirección (https://…)', 'url', { required: true }]], { url: 'https://' }, id),
  gymday: id => editor('gym', 'Rutina', [['name', 'Nombre'], ['weekday', 'Día de la semana', 'select', WEEKDAYS.map((d, i) => [i, d])]], { weekday: 1, ex: [] }, id, v => ({ ...v, weekday: Number(v.weekday) }))
};
function editExercise(dayId, exId) {
  const day = byId('gym', dayId), ex = day.ex.find(e => e.id === exId) || { sets: 3, reps: '12 reps', rest: '01:30' };
  const write = list => upsert('gym', { ...day, ex: list });
  form('Ejercicio', [['name', 'Nombre'], ['sets', 'Series', 'number'], ['reps', 'Repeticiones o duración'], ['rest', 'Descanso (mm:ss)']], ex, v => {
    const item = { ...ex, ...v, sets: Math.min(20, Math.max(1, parseInt(v.sets, 10) || 1)), id: ex.id || uid() };
    write(exId ? day.ex.map(e => e.id === exId ? item : e) : [...day.ex, item]);
  }, exId && (() => write(day.ex.filter(e => e.id !== exId))));
}

/* ---------- ICS y archivos ---------- */
function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const icsText = s => String(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
function toICS() {
  const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '');
  const body = alive('events').map(e => {
    const d = e.date.replace(/-/g, '');
    const start = e.time ? `DTSTART:${d}T${e.time.replace(':', '')}00` : `DTSTART;VALUE=DATE:${d}`;
    const rule = e.repeat ? `RRULE:FREQ=${e.repeat.toUpperCase()}${e.until ? ';UNTIL=' + e.until.replace(/-/g, '') + (e.time ? 'T235959' : '') : ''}\r\n` : '';
    const alarm = e.remind ? `BEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:Recordatorio\r\nTRIGGER:-PT${Number(e.remind)}M\r\nEND:VALARM\r\n` : '';
    return `BEGIN:VEVENT\r\nUID:${e.uid || e.id + '@onyx'}\r\nDTSTAMP:${stamp}\r\n${start}\r\nSUMMARY:${icsText(e.title)}\r\n${rule}${alarm}END:VEVENT\r\n`;
  }).join('');
  return `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//ONYX//ES\r\n${body}END:VCALENDAR\r\n`;
}
// Devuelve eventos nuevos o actualizados; los reconoce por UID para no duplicar.
function importICS(text) {
  const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
  let cur = null, nested = 0, added = 0, updated = 0, partial = 0;
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') { cur = {}; continue; }
    if (!cur) continue;
    if (line.startsWith('BEGIN:')) { nested++; continue; }
    if (line.startsWith('END:') && line !== 'END:VEVENT') { nested--; continue; }
    if (line === 'END:VEVENT') {
      if (cur.date && cur.title) {
        const uidv = cur.uid || `${cur.date}|${cur.time}|${cur.title}`;
        const found = S.events.find(e => (e.uid || e.id + '@onyx') === uidv);
        if (found) updated++; else added++;
        upsert('events', { ...(found || { color: '#22d3ee' }), ...cur, uid: uidv, deleted: false });
      }
      cur = null; continue;
    }
    if (nested) continue;
    const i = line.indexOf(':'); if (i < 0) continue;
    const key = line.slice(0, i).split(';')[0], val = line.slice(i + 1);
    if (key === 'SUMMARY') cur.title = val.replace(/\\n/gi, ' ').replace(/\\(.)/g, '$1');
    if (key === 'UID') cur.uid = val;
    if (key === 'RECURRENCE-ID') cur.skip = true;
    if (key === 'DTSTART') {
      const m = val.match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)\d\d(Z)?)?/);
      if (!m) continue;
      if (m[6]) { const d = toZone(new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5]))); cur.date = iso(d); cur.time = `${pad(d.getHours())}:${pad(d.getMinutes())}`; }
      else { cur.date = `${m[1]}-${m[2]}-${m[3]}`; cur.time = m[4] ? `${m[4]}:${m[5]}` : ''; }
    }
    if (key === 'RRULE') {
      const r = Object.fromEntries(val.split(';').map(p => p.split('=')));
      const freq = (r.FREQ || '').toLowerCase();
      // Solo reglas simples; las complejas se importan como evento único y se informa.
      if (REPEAT.some(([k]) => k === freq) && !r.COUNT && !r.INTERVAL && !(r.BYDAY && r.BYDAY.includes(','))) {
        cur.repeat = freq;
        if (r.UNTIL) cur.until = `${r.UNTIL.slice(0, 4)}-${r.UNTIL.slice(4, 6)}-${r.UNTIL.slice(6, 8)}`;
      } else partial++;
    }
  }
  return { added, updated, partial };
}

/* ---------- acciones ---------- */
const ACTIONS = {
  'toggle-side': () => document.body.classList.toggle(innerWidth <= 760 ? 'mobile-open' : 'collapsed'),
  theme: () => setSettings({ theme: S.settings.theme === 'dark' ? 'light' : 'dark' }),
  notifications: () => {
    const m = $('#modal');
    m.innerHTML = `<h2>Notificaciones</h2>${notifications().map(n => `<div class="row">${esc(n)}</div>`).join('') || empty('Todo al día.')}<form method="dialog"><button>Cerrar</button></form>`;
    m.showModal();
  },
  'new-task': () => EDIT.task(), 'edit-task': d => EDIT.task(d.id),
  'new-event': () => EDIT.event(), 'edit-event': d => EDIT.event(d.id),
  'new-game': () => EDIT.game(), 'edit-game': d => EDIT.game(d.id),
  'new-category': () => EDIT.category(), 'edit-category': d => EDIT.category(d.id),
  'new-countdown': () => EDIT.countdown(), 'edit-countdown': d => EDIT.countdown(d.id),
  'new-link': () => EDIT.link(), 'edit-link': d => EDIT.link(d.id),
  'new-gymday': () => EDIT.gymday(), 'edit-gymday': d => EDIT.gymday(d.id),
  'new-ex': d => editExercise(d.day), 'edit-ex': d => editExercise(d.day, d.ex),
  'new-note': () => upsert('notes', { text: '' }),
  'del-note': d => { if (confirm('¿Borrar esta nota?')) remove('notes', d.id); },
  filter: d => { ui.taskFilter = d.f; render(); },
  'gym-day': d => { ui.gymDay = d.id; render(); },
  set: d => { const k = `x|${d.date}|${d.ex}`; setCheck(k, check(k) === +d.n ? d.n - 1 : +d.n); },
  rest: d => {
    const [m, s] = d.rest.split(':').map(Number);
    const end = Date.now() + ((m || 0) * 60 + (s || 0)) * 1000;
    clearInterval(ACTIONS.timer);
    const paint = () => {
      const left = Math.max(0, Math.round((end - Date.now()) / 1000)), el = $('#rest-timer');
      const text = left ? `⏱ Descanso: ${pad(Math.floor(left / 60))}:${pad(left % 60)}` : '✅ ¡Siguiente serie!';
      if (el) el.textContent = text;
      if (!left) { clearInterval(ACTIONS.timer); navigator.vibrate?.(400); toast(text); }
    };
    ACTIONS.timer = setInterval(paint, 500); paint();
  },
  'pick-day': d => { ui.calDate = d.date; ui.calView = 'dia'; if (ui.view !== 'calendario') location.hash = 'calendario'; else render(); },
  'cal-view': d => { ui.calView = d.v; render(); },
  'cal-today': () => { ui.calDate = today(); render(); },
  'cal-move': d => {
    const x = parse(ui.calDate), n = +d.n;
    ui.calDate = iso(ui.calView === 'mes' ? monthsLater(x, n) : addDays(x, n * (ui.calView === 'semana' ? 7 : 1)));
    render();
  },
  'ics-export': () => download('onyx-eventos.ics', toICS(), 'text/calendar'),
  export: () => download(`onyx-respaldo-${today()}.json`, JSON.stringify(S, null, 2), 'application/json'),
  wipe: () => {
    if (!confirm('Se borrarán los datos guardados en ESTE dispositivo. Descarga un respaldo antes. No se borra la copia de Drive. ¿Continuar?')) return;
    localStorage.removeItem(KEY); localStorage.removeItem(AI_KEY); localStorage.removeItem(GT_KEY); Object.assign(GT, { token: null, items: [], lists: [], at: 0 }); ui.chat = []; S = seedState(); render();
  },
  'save-cid': () => { Drive.setClientId($('#cid').value); toast('Client ID guardado en este dispositivo'); },
  drive: () => Drive.connect().then(() => { render(); toast('Sincronizado con Drive'); }).catch(e => toast(e.message)),
  'ask-notify': async () => {
    if (!('Notification' in window)) return toast('Este navegador no admite avisos');
    toast(await Notification.requestPermission() === 'granted' ? 'Avisos activados' : 'Permiso no concedido');
  },
  go: d => { $('#search').value = ''; $('#results').hidden = true; location.hash = d.to; }
};

const CHANGES = {
  'task-done': el => {
    const t = byId('tasks', el.dataset.id);
    // Una tarea repetida genera la siguiente con id estable, así no se duplica al remarcar o sincronizar.
    if (el.checked && t.repeat && t.date) {
      const date = nextDate(t.date, t.repeat), id = `${t.series || t.id}-${date}`;
      if (!byId('tasks', id)) upsert('tasks', { ...t, id, series: t.series || t.id, date, done: false, doneOn: '' });
    }
    upsert('tasks', { id: t.id, done: el.checked, doneOn: el.checked ? today() : '' });
  },
  game: el => { const g = byId('games', el.dataset.id); setCheck(gameKey(g), el.checked ? 1 : 0); },
  weight: el => setCheck('w|' + el.dataset.name, el.value.trim()),
  note: el => upsert('notes', { id: el.dataset.id, text: el.value }),
  setting: el => {
    setSettings({ [el.dataset.k]: el.type === 'range' ? +el.value : el.value });
    if (el.dataset.k === 'lang') location.reload();
  },
  'art-image': async el => {
    const f = el.files[0]; if (!f) return;
    try { setSettings({ artImage: await shrinkImage(f), art: 'propia' }); toast('Ilustración actualizada'); }
    catch (e) { toast('No pude leer esa imagen'); }
  },
  module: el => setSettings({ hidden: el.checked ? S.settings.hidden.filter(x => x !== el.dataset.k) : [...S.settings.hidden, el.dataset.k] }),
  'ics-import': async el => {
    const f = el.files[0]; if (!f) return;
    const r = importICS(await f.text()); el.value = '';
    toast(`${r.added} nuevos, ${r.updated} actualizados${r.partial ? `, ${r.partial} repeticiones complejas sin repetir` : ''}`);
  },
  import: async el => {
    const f = el.files[0]; if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (data.version !== 1 || !data.settings || !LISTS.every(k => data[k] === undefined || Array.isArray(data[k]))) throw new Error();
      S = mergeStates(S, data); save(); toast('Respaldo restaurado');
    } catch (e) { toast('Ese archivo no es un respaldo de ONYX'); }
    el.value = '';
  }
};

Object.assign(ACTIONS, MODULE_ACTIONS);
Object.assign(CHANGES, MODULE_CHANGES);

document.addEventListener('click', e => {
  if (e.target.closest('#side a')) document.body.classList.remove('mobile-open');
  const el = e.target.closest('[data-act]');
  if (el) ACTIONS[el.dataset.act]?.(el.dataset);
});
document.addEventListener('change', e => { const k = e.target.dataset.change; if (k) CHANGES[k](e.target); });

$('#search').addEventListener('input', e => {
  const q = e.target.value.trim().toLowerCase(), box = $('#results');
  box.hidden = !q;
  if (!q) return;
  const hit = s => String(s || '').toLowerCase().includes(q);
  const found = [
    ...alive('tasks').filter(x => hit(x.title)).map(x => ['tareas', 'Tarea', x.title]),
    ...alive('events').filter(x => hit(x.title)).map(x => ['calendario', 'Evento', x.title]),
    ...alive('notes').filter(x => hit(x.text)).map(x => ['inicio', 'Nota', x.text]),
    ...alive('games').filter(x => hit(x.name)).map(x => ['diarias', 'Juego', x.name]),
    ...alive('dates').filter(x => hit(x.name)).map(x => ['personal', 'Fecha', x.name]),
    ...alive('memories').filter(x => hit(x.title) || hit(x.text)).map(x => ['personal', 'Recuerdo', x.title]),
    ...alive('goals').filter(x => hit(x.title) || hit(x.notes)).map(x => ['metas', 'Meta', x.title]),
    ...alive('habits').filter(x => hit(x.name)).map(x => ['habitos', 'Hábito', x.name]),
    ...alive('tx').filter(x => hit(x.desc) || hit(x.cat)).map(x => ['finanzas', 'Movimiento', x.desc || x.cat]),
    ...alive('gym').flatMap(d => d.ex.filter(x => hit(x.name)).map(x => ['gym', d.name, x.name]))
  ];
  box.innerHTML = found.slice(0, 15).map(([to, type, text]) => `<div class="row">${btn('go', 'Ver', `data-to="${to}"`)}<div class="grow">${esc(text)}<div class="muted">${esc(type)}</div></div></div>`).join('') || empty('Sin resultados.');
});

function route() {
  const v = location.hash.slice(1);
  ui.view = VIEWS[v] ? v : 'inicio';
  render(); scrollTo(0, 0);
}
addEventListener('hashchange', route);
addEventListener('onyx-synced', () => { if (!typing()) render(); });
// Otra pestaña guardó: recargar para no pisar sus cambios.
addEventListener('storage', e => { if (e.key === KEY) { S = loadState(); if (!typing()) render(); } });
const typing = () => $('#modal').open || /^(TEXTAREA|INPUT)$/.test(document.activeElement?.tagName) && document.activeElement.type !== 'checkbox';
listeners.push(() => { render(); Drive.queue(); });

/* ---------- reloj, recordatorios y refresco ---------- */
let lastMinute = '';
function reminders() {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const now = ahora().getTime();
  for (let i = 0; i <= 1; i++) {
    const day = iso(addDays(ahora(), i));
    alive('events').filter(e => e.remind !== undefined && e.remind !== '' && occursOn(e, day)).forEach(e => {
      const at = new Date(`${day}T${e.time || '09:00'}`).getTime() - e.remind * 60000;
      const key = `onyx.rem.${e.id}.${day}`;
      if (now >= at && now - at < 600000 && !localStorage.getItem(key)) {
        localStorage.setItem(key, '1');
        const opts = { body: `${nice(day)} ${hora(e.time)}`, icon: 'icon-192.png' };
        navigator.serviceWorker?.getRegistration().then(r => r ? r.showNotification(e.title, opts) : new Notification(e.title, opts)).catch(() => {});
      }
    });
  }
}
setInterval(() => {
  tick();
  const minute = ahora().toTimeString().slice(0, 5);
  if (minute === lastMinute) return;
  lastMinute = minute;
  reminders();
  if (!typing()) render(); // cambia saludo, día y reinicio de diarias
}, 1000);

startLanguage();
route();
Drive.status(Drive.clientId() ? '○ Drive sin conectar' : '');
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
