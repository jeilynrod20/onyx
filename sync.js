/* Sincronización con la carpeta privada de la app en Google Drive (permiso drive.appdata:
   la app no puede ver ningún otro archivo del Drive). El Client ID es público, no es una clave. */
'use strict';
const Drive = (() => {
  const CID = 'onyx.clientId', FILE = 'onyx-data.json';
  let token = null, expires = 0, client = null, busy = false, again = false, timer = null;
  const status = msg => { const el = document.getElementById('sync-state'); el.textContent = msg; el.title = msg; el.hidden = !msg; };
  const clientId = () => localStorage.getItem(CID) || ONYX_CLIENT_ID;
  const connected = () => token && Date.now() < expires;

  const loadGis = () => new Promise((ok, fail) => {
    if (window.google?.accounts) return ok();
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.onload = ok; s.onerror = () => { s.remove(); fail(new Error('Sin conexión con Google')); };
    document.head.append(s);
  });

  async function connect() {
    if (!clientId()) throw new Error('Primero guarda tu Client ID de Google en Ajustes');
    if (!/^https?:$/.test(location.protocol)) throw new Error('Abre la app desde http://localhost o https');
    await loadGis();
    await new Promise((ok, fail) => {
      client = google.accounts.oauth2.initTokenClient({
        client_id: clientId(), scope: 'https://www.googleapis.com/auth/drive.appdata',
        callback: r => { if (r.error) return fail(new Error(r.error)); token = r.access_token; expires = Date.now() + (r.expires_in - 60) * 1000; ok(); },
        error_callback: e => fail(new Error(e.type || 'No se autorizó'))
      });
      client.requestAccessToken();
    });
    await sync();
  }

  async function api(url, opts = {}) {
    const r = await fetch(url, { ...opts, headers: { Authorization: 'Bearer ' + token, ...opts.headers } });
    if (!r.ok) throw new Error('Drive respondió ' + r.status);
    return r;
  }

  async function sync() {
    if (!connected()) return status(clientId() ? '○ Drive sin conectar' : '');
    if (busy) { again = true; return; }
    busy = true; status('↻ Sincronizando…');
    try {
      const q = encodeURIComponent(`name='${FILE}'`);
      const list = await (await api(`https://www.googleapis.com/drive/v3/files?spaceRespectingAppData=true&spaces=appDataFolder&q=${q}&fields=files(id)&orderBy=createdTime`)).json();
      const id = list.files[0]?.id;
      if (id) {
        const remote = await (await api(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`)).json();
        S = mergeStates(remote, S);
        save(false);
      }
      const body = JSON.stringify(S);
      if (id) {
        await api(`https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body });
      } else {
        const form = new FormData();
        form.append('metadata', new Blob([JSON.stringify({ name: FILE, parents: ['appDataFolder'] })], { type: 'application/json' }));
        form.append('file', new Blob([body], { type: 'application/json' }));
        await api('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', { method: 'POST', body: form });
      }
      status('● Sincronizado ' + new Date().toLocaleTimeString('es-DO', { hour: 'numeric', minute: '2-digit', hour12: true }));
      window.dispatchEvent(new Event('onyx-synced'));
    } catch (e) { status('⚠ ' + e.message); throw e; }
    finally { busy = false; if (again) { again = false; queue(); } }
  }

  function queue() { clearTimeout(timer); timer = setTimeout(() => sync().catch(() => {}), 3000); }

  if (clientId()) loadGis().catch(() => {});

  return { loadGis, connect, sync, queue, connected, clientId, setClientId: v => localStorage.setItem(CID, v.trim()), status };
})();
