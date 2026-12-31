/* Google Tasks en dos direcciones (ver, completar, crear y editar). Nunca borra nada en Google.
   La copia local es solo de este dispositivo: no entra en el estado, los respaldos ni Drive. */
'use strict';
const GT_KEY = 'onyx.gtasks';
const GT = { token: null, expires: 0, busy: false, items: [], lists: [], at: 0 };
try { Object.assign(GT, JSON.parse(localStorage.getItem(GT_KEY) || '{}')); } catch (e) { /* copia ilegible: se vuelve a descargar */ }
const gtConnected = () => GT.token && Date.now() < GT.expires;
const gtCache = () => localStorage.setItem(GT_KEY, JSON.stringify({ items: GT.items, lists: GT.lists, at: GT.at }));
const gtDue = () => GT.items.filter(x => !x.done && x.date && x.date <= today());

async function gtApi(path, method = 'GET', body) {
  const r = await fetch('https://tasks.googleapis.com/tasks/v1/' + path, {
    method, headers: { Authorization: 'Bearer ' + GT.token, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body)
  });
  if (r.status === 401) { GT.token = null; throw new Error('La sesión venció; vuelve a conectar'); }
  if (!r.ok) throw new Error(r.status === 403 ? 'Sin permiso: revisa que la Google Tasks API esté habilitada' : 'Google Tasks respondió ' + r.status);
  return r.json();
}
async function gtAll(path) {
  const out = []; let page = '';
  do {
    const data = await gtApi(path + (page ? '&pageToken=' + encodeURIComponent(page) : ''));
    out.push(...(data.items || [])); page = data.nextPageToken;
  } while (page);
  return out;
}
async function gtAuthorize() {
  if (gtConnected()) return;
  if (!Drive.clientId()) throw new Error('Falta el Client ID de Google');
  await Drive.loadGis();
  await new Promise((ok, fail) => {
    google.accounts.oauth2.initTokenClient({
      client_id: Drive.clientId(), scope: 'https://www.googleapis.com/auth/tasks', include_granted_scopes: false,
      callback: r => { if (r.error) return fail(new Error(r.error)); GT.token = r.access_token; GT.expires = Date.now() + (r.expires_in - 60) * 1000; ok(); },
      error_callback: e => fail(new Error(e.type || 'No se autorizó'))
    }).requestAccessToken();
  });
}
async function gtLoad() {
  GT.lists = (await gtAll('users/@me/lists?maxResults=100')).map(l => ({ id: l.id, title: l.title }));
  const perList = await Promise.all(GT.lists.map(async l => (await gtAll(`lists/${encodeURIComponent(l.id)}/tasks?maxResults=100&showCompleted=false`))
    .filter(t => t.title).map(t => ({ id: t.id, list: l.id, title: t.title, notes: t.notes || '', date: t.due ? t.due.slice(0, 10) : '', done: t.status === 'completed' }))));
  GT.items = perList.flat().sort((a, b) => (a.date || '9').localeCompare(b.date || '9'));
  GT.at = Date.now(); gtCache();
}
// Conecta si hace falta (siempre desde un toque), ejecuta y vuelve a leer lo que quedó en Google.
async function gtRun(job) {
  if (GT.busy) return;
  GT.busy = true;
  try { await gtAuthorize(); if (job) await job(); await gtLoad(); }
  catch (e) { toast(e.message === 'Failed to fetch' ? 'Sin conexión' : e.message); }
  finally { GT.busy = false; render(); }
}
const gtPath = x => `lists/${encodeURIComponent(x.list)}/tasks/${encodeURIComponent(x.id)}`;

function gtRow(x) {
  const list = GT.lists.find(l => l.id === x.list), late = !x.done && x.date && x.date < today();
  return `<div class="row ${x.done ? 'done' : ''}"><input type="checkbox" data-change="gt-done" data-id="${esc(x.id)}" ${x.done ? 'checked' : ''} aria-label="${esc(x.title)}">
    <div class="grow"><div class="title">${esc(x.title)}</div><div class="muted" ${late ? 'style="color:var(--bad)"' : ''}>${x.date ? nice(x.date) : 'Sin fecha'}${list ? ' · ' + esc(list.title) : ''}</div></div>
    ${btn('gt-edit', '✎', `data-id="${esc(x.id)}" aria-label="Editar"`)}</div>`;
}
function gtCard(onlyDue) {
  if (!GT.at) return card('Google Tasks', `<p class="muted">Trae tus tareas de Google para verlas y marcarlas aquí. ONYX no borra nada en Google. Las alarmas siguen siendo las de Google Tasks.</p>${btn('gt-sync', 'Conectar Google Tasks', '', 'primary')}`);
  const items = onlyDue ? gtDue() : GT.items;
  return card('Google Tasks', `${items.map(gtRow).join('') || empty(onlyDue ? 'Nada pendiente para hoy.' : 'Sin tareas pendientes.')}
    <p class="muted">Actualizado ${fmt(toZone(new Date(GT.at)), { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true })}. Google no entrega la hora de las tareas.</p>`,
    `${btn('gt-sync', GT.busy ? '…' : 'Actualizar')}${btn('gt-new', '+ En Google')}${onlyDue ? '' : btn('gt-off', 'Desconectar', '', 'danger')}`);
}

function gtForm(title, values, save) {
  form(title, [['title', 'Título'], ['date', 'Fecha', 'date'], ['notes', 'Notas', 'textarea'], ...(values.list ? [] : [['newList', 'Lista', 'select', GT.lists.map(l => [l.id, l.title])]])], values, save);
}
const gtBody = v => ({ title: v.title, notes: v.notes, due: v.date ? v.date + 'T00:00:00.000Z' : null });

Object.assign(MODULE_ACTIONS, {
  'gt-sync': () => gtRun(),
  'gt-new': () => {
    if (!GT.lists.length) return gtRun();
    gtForm('Nueva tarea en Google', { date: today(), newList: GT.lists[0].id }, v => gtRun(() => gtApi(`lists/${encodeURIComponent(v.newList)}/tasks`, 'POST', gtBody(v))));
  },
  'gt-edit': d => {
    const x = GT.items.find(i => i.id === d.id);
    gtForm('Tarea de Google', x, v => gtRun(() => gtApi(gtPath(x), 'PATCH', gtBody(v))));
  },
  'gt-off': () => {
    if (!confirm('Se quitará la copia de tus tareas de este dispositivo. En Google no se borra nada. ¿Continuar?')) return;
    Object.assign(GT, { token: null, items: [], lists: [], at: 0 }); localStorage.removeItem(GT_KEY); render();
  }
});
Object.assign(MODULE_CHANGES, {
  'gt-done': el => {
    const x = GT.items.find(i => i.id === el.dataset.id), done = el.checked;
    el.checked = x.done; // se marca cuando Google lo confirma
    gtRun(() => gtApi(gtPath(x), 'PATCH', done ? { status: 'completed' } : { status: 'needsAction', completed: null }));
  }
});
