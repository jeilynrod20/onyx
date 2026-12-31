/* Estado, guardado automático y fusión entre dispositivos (gana el cambio más reciente). */
'use strict';
const KEY = 'onyx.v1';
const LISTS = ['games', 'gym', 'categories', 'links', 'tasks', 'events', 'notes', 'countdowns', 'habits', 'tx', 'bills', 'debts', 'savings', 'goals', 'memories', 'dates', 'prompts', 'favorites', 'checklists'];

function loadState() {
  const raw = localStorage.getItem(KEY);
  if (!raw) return seedState();
  try { return mergeStates(seedState(), JSON.parse(raw)); }
  catch (e) {
    // Nunca pisar datos ilegibles: se apartan para poder recuperarlos.
    localStorage.setItem(KEY + '.damaged.' + Date.now(), raw);
    return seedState();
  }
}

// En empate de fecha gana b.
function mergeStates(a, b) {
  const out = { version: 1 };
  out.settings = (b.settings?.t ?? 0) >= (a.settings?.t ?? 0) ? { ...a.settings, ...b.settings } : { ...b.settings, ...a.settings };
  // Se conservan también listas de versiones más nuevas que esta.
  const extra = Object.keys({ ...a, ...b }).filter(k => Array.isArray(a[k] || b[k]));
  for (const k of new Set([...LISTS, ...extra])) {
    const map = new Map((a[k] || []).map(x => [x.id, x]));
    for (const x of b[k] || []) {
      const prev = map.get(x.id);
      if (!prev || (x.t || 0) >= (prev.t || 0)) map.set(x.id, x);
    }
    out[k] = [...map.values()];
  }
  out.checks = { ...a.checks };
  for (const [k, v] of Object.entries(b.checks || {})) {
    if (!out.checks[k] || v.t >= out.checks[k].t) out.checks[k] = v;
  }
  return out;
}

let S = loadState();
const listeners = [];

function save(notify = true) {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { alert('No se pudo guardar: el almacenamiento del navegador está lleno o bloqueado.'); }
  if (notify) listeners.forEach(f => f());
}
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const alive = k => S[k].filter(x => !x.deleted);
const byId = (k, id) => S[k].find(x => x.id === id);

function upsert(kind, obj) {
  const item = { id: uid(), ...obj, t: Date.now() };
  const i = S[kind].findIndex(x => x.id === item.id);
  if (i < 0) S[kind].push(item); else S[kind][i] = { ...S[kind][i], ...item };
  save();
  return item;
}
// Borrado lógico: así el borrado también se sincroniza.
function remove(kind, id) { upsert(kind, { id, deleted: true }); }
function setCheck(key, v) { S.checks[key] = { v, t: Date.now() }; save(); }
const check = key => S.checks[key]?.v || 0;
function setSettings(patch) { S.settings = { ...S.settings, ...patch, t: Date.now() }; save(); }
