/* Repair Café – gemeinsame API-Logik (wird von index.html und manage.html genutzt) */

const API = '/api/inventory';
let windowPassword = null;
let authLevel = null; // 'manage' | 'read' | null

function setPassword(pw, level) {
  windowPassword = pw;
  authLevel = level;
  localStorage.setItem('rc_pw', pw);
  localStorage.setItem('rc_level', level || '');
}

function getPassword() {
  if (!windowPassword) {
    windowPassword = localStorage.getItem('rc_pw') || null;
  }
  return windowPassword;
}

function getAuthLevel() {
  if (authLevel === null) {
    authLevel = localStorage.getItem('rc_level') || null;
  }
  return authLevel;
}

function canManage() {
  return getAuthLevel() === 'manage';
}

function clearPassword() {
  windowPassword = null;
  authLevel = null;
  localStorage.removeItem('rc_pw');
  localStorage.removeItem('rc_level');
  localStorage.removeItem('rc_csrf');
}

function isLocked() {
  return !getPassword();
}

function getCsrfToken() {
  let token = localStorage.getItem('rc_csrf');
  if (!token) {
    token = crypto.randomUUID();
    localStorage.setItem('rc_csrf', token);
  }
  return token;
}

async function api(path, opts = {}) {
  const pw = getPassword();
  const headers = {};
  if (pw) headers['Authorization'] = 'Bearer ' + pw;
  if ((opts.method || 'GET') === 'POST') {
    headers['X-CSRF-Token'] = getCsrfToken();
  }
  const res = await fetch(API + path, {
    headers: { ...headers, ...(opts.headers || {}) },
    ...opts,
  });
  if (res.status === 401) {
    clearPassword();
    throw new Error('UNAUTHORIZED');
  }
  if (res.status === 403 && !canManage()) {
    clearPassword();
    throw new Error('READ_ONLY');
  }
  if (!res.ok) {
    let bodyText = '';
    try {
      bodyText = await res.text();
    } catch (_) {}
    let detail = bodyText;
    try {
      const parsed = JSON.parse(bodyText);
      if (parsed && parsed.error) detail = parsed.error;
    } catch (_) {}
    throw new Error('Server-Fehler (' + res.status + '): ' + detail);
  }
  const ct = res.headers.get('content-type') || '';
  const level = res.headers.get('x-auth-level');
  if (level) {
    authLevel = level;
    localStorage.setItem('rc_level', level);
  }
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
