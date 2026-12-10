/* Repair Café Moisburg – Lagerliste (Frontend)
 *
 * Funktioniert zusammen mit functions/api/inventory.js auf derselben Domain.
 * Der Nutzer entsperrt die Liste mit einem Passwort; danach kann er suchen,
 * Einträge hinzufügen/bearbeiten/löschen und die Liste neu laden.
 * Alle Änderungen werden sofort im Cloudflare KV gespeichert.
 */

const API = '/api/inventory';

let password = null;   // einmalig beim Entsperren, nur im Speicher (nicht gespeichert)
let items = [];        // { id, kategorie, name, details, lagerort, updated_at }
let editId = null;     // id des Eintrags, der gerade bearbeitet wird (null = neu)

const els = {
  login: document.getElementById('login'),
  app: document.getElementById('app'),
  pw: document.getElementById('pw'),
  loginError: document.getElementById('login-error'),
  unlock: document.getElementById('unlock'),
  search: document.getElementById('search'),
  tbody: document.getElementById('tbody'),
  empty: document.getElementById('empty'),
  count: document.getElementById('count'),
  badge: document.getElementById('badge'),
  form: document.getElementById('form'),
  editId: document.getElementById('editId'),
  cat: document.getElementById('cat'),
  name: document.getElementById('name'),
  details: document.getElementById('details'),
  lager: document.getElementById('lager'),
  formBtn: document.getElementById('formBtn'),
  formCancel: document.getElementById('formCancel'),
  btnReload: document.getElementById('btnReload'),
  btnExport: document.getElementById('btnExport'),
  btnImport: document.getElementById('btnImport'),
  importFile: document.getElementById('importFile'),
  btnLock: document.getElementById('btnLock'),
  toast: document.getElementById('toast'),
};

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text == null ? '' : text;
  return div.innerHTML;
}

function showToast(msg, isError = false) {
  els.toast.textContent = msg;
  els.toast.className = 'toast' + (isError ? ' error' : '') + ' show';
  setTimeout(() => els.toast.classList.remove('show'), 2600);
}

// Authorization-Header für die API (Passwort wird bei jeder Anfrage mitgesendet)
function authHeaders() {
  return { Authorization: 'Bearer ' + password };
}

async function api(path, opts = {}) {
  const res = await fetch(API + path, {
    headers: { ...authHeaders(), ...(opts.headers || {}) },
    ...opts,
  });
  if (res.status === 401) {
    lock();
    throw new Error('Falsches Passwort oder Sitzung abgelaufen.');
  }
  if (!res.ok) {
    throw new Error('Server-Fehler (' + res.status + ')');
  }
  const ct = res.headers.get('content-type') || '';
  if (ct.includes('application/json')) return res.json();
  return res.text();
}

// Liste vom Server laden und rendern
async function load() {
  try {
    items = await api('') || [];
    render();
    showToast(items.length + ' Einträge geladen');
  } catch (err) {
    showToast(err.message || 'Liste konnte nicht geladen werden', true);
  }
}

// Liste auf dem Server speichern (komplettes Array)
async function save() {
  try {
    await api('', { method: 'POST', body: JSON.stringify(items) });
    showToast('Gespeichert');
  } catch (err) {
    showToast(err.message || 'Speichern fehlgeschlagen', true);
  }
}

function render() {
  const q = els.search.value.toLowerCase();
  const filtered = items.filter((it) =>
    [it.kategorie, it.name, it.details, it.lagerort]
      .join(' ')
      .toLowerCase()
      .includes(q)
  );

  els.count.textContent = '(' + filtered.length + ')';
  els.badge.textContent = items.length + ' Einträge';
  els.tbody.innerHTML = '';

  if (filtered.length === 0) {
    els.empty.classList.remove('hidden');
  } else {
    els.empty.classList.add('hidden');
    for (const it of filtered) {
      const tr = document.createElement('tr');
      tr.innerHTML =
        '<td>' + escapeHtml(it.kategorie) + '</td>' +
        '<td>' + escapeHtml(it.name) + '</td>' +
        '<td>' + escapeHtml(it.details) + '</td>' +
        '<td>' + escapeHtml(it.lagerort) + '</td>' +
        '<td class="actions-cell">' +
        '<button class="edit" data-id="' + escapeHtml(it.id) + '" title="Bearbeiten">&#9998;</button>' +
        '<button class="del" data-id="' + escapeHtml(it.id) + '" title="Löschen">&#128465;</button>' +
        '</td>';
      els.tbody.appendChild(tr);
    }
  }
}

// ---------- Login ----------
function unlock() {
  const pw = els.pw.value.trim();
  if (!pw) return;
  password = pw;
  els.loginError.classList.add('hidden');
  els.login.classList.add('hidden');
  els.app.classList.remove('hidden');
  load();
}

els.unlock.addEventListener('click', unlock);
els.pw.addEventListener('keypress', (e) => { if (e.key === 'Enter') unlock(); });

function lock() {
  password = null;
  items = [];
  editId = null;
  els.app.classList.add('hidden');
  els.login.classList.remove('hidden');
  els.pw.value = '';
  els.loginError.classList.remove('hidden');
}

// ---------- Suche (live filtern) ----------
els.search.addEventListener('input', render);

// ---------- Formular: hinzufügen / bearbeiten ----------
els.form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const item = {
    id: els.editId.value || crypto.randomUUID(),
    kategorie: els.cat.value.trim(),
    name: els.name.value.trim(),
    details: els.details.value.trim(),
    lagerort: els.lager.value.trim(),
    updated_at: new Date().toISOString(),
  };
  if (!item.kategorie || !item.name) {
    showToast('Bitte Kategorie und Name eingeben.', true);
    return;
  }
  const idx = items.findIndex((i) => i.id === item.id);
  if (idx >= 0) items[idx] = item; else items.push(item);
  await save();
  resetForm();
  await load();
});

els.formCancel.addEventListener('click', resetForm);

function resetForm() {
  editId = null;
  els.editId.value = '';
  els.form.reset();
  els.formBtn.textContent = 'Hinzufügen';
  els.formCancel.classList.add('hidden');
}

// ---------- Tabelle: bearbeiten / löschen ----------
els.tbody.addEventListener('click', async (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  const id = btn.dataset.id;

  if (btn.classList.contains('del')) {
    if (!confirm('Diesen Eintrag wirklich löschen?')) return;
    items = items.filter((i) => i.id !== id);
    await save();
    await load();
    return;
  }

  if (btn.classList.contains('edit')) {
    const it = items.find((i) => i.id === id);
    if (!it) return;
    editId = it.id;
    els.editId.value = it.id;
    els.cat.value = it.kategorie;
    els.name.value = it.name;
    els.details.value = it.details;
    els.lager.value = it.lagerort;
    els.formBtn.textContent = 'Speichern';
    els.formCancel.classList.remove('hidden');
    els.cat.focus();
  }
});

// ---------- Neu laden ----------
els.btnReload.addEventListener('click', load);

// ---------- Sperren ----------
els.btnLock.addEventListener('click', lock);

// ---------- Export ----------
els.btnExport.addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(items, null, 2)], { type: 'application/json; charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'repaircafe-moisburg-lager.json';
  a.click();
  URL.revokeObjectURL(url);
  showToast('Liste als JSON gesichert');
});

// ---------- Import ----------
els.btnImport.addEventListener('click', () => els.importFile.click());
els.importFile.addEventListener('change', async (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  try {
    const text = await file.text();
    const data = JSON.parse(text);
    if (!Array.isArray(data)) throw new Error('Datei enthält kein Array.');
    items = data;
    await save();
    await load();
    showToast('Importiert: ' + data.length + ' Einträge');
  } catch (err) {
    showToast('Import fehlgeschlagen: ' + (err.message || 'Ungültige Datei'), true);
  } finally {
    els.importFile.value = '';
  }
});
