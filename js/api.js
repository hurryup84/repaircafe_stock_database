/* Repair Café Moisburg – gemeinsame API-Logik (wird von index.html und manage.html genutzt) */

const API = '/api/inventory';
let windowPassword = null;

function setPassword(pw) {
  windowPassword = pw;
  sessionStorage.setItem('rc_pw', pw);
}

function getPassword() {
  if (!windowPassword) {
    windowPassword = sessionStorage.getItem('rc_pw') || null;
  }
  return windowPassword;
}

function clearPassword() {
  windowPassword = null;
  sessionStorage.removeItem('rc_pw');
}

function isLocked() {
  return !getPassword();
}

async function api(path, opts = {}) {
  const pw = getPassword();
  const headers = {};
  if (pw) headers['Authorization'] = 'Bearer ' + pw;
  const res = await fetch(API + path, {
    headers: { ...headers, ...(opts.headers || {}) },
    ...opts,
  });
  if (res.status === 401) {
    clearPassword();
    throw new Error('UNAUTHORIZED');
  }
  if (!res.ok) {
    throw new Error('Server-Fehler (' + res.status + ')');
  }
  const ct = res.headers.get('content-type') || '';
  if (ct.includes('application/json')) return res.json();
  return res.text();
}

async function loadItems() {
  const data = await api('');
  return Array.isArray(data) ? data : [];
}

async function saveItems(items) {
  await api('', { method: 'POST', body: JSON.stringify(items) });
}
