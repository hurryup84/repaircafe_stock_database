/* Repair Café – Hauptseite (Login + Suche, read-only) */

const els = {
  login: document.getElementById('login'),
  app: document.getElementById('app'),
  pw: document.getElementById('pw'),
  loginError: document.getElementById('login-error'),
  unlock: document.getElementById('unlock'),
  search: document.getElementById('search'),
  tbody: document.getElementById('tbody'),
  empty: document.getElementById('empty'),
  btnManage: document.getElementById('btnManage'),
  btnLock: document.getElementById('btnLock'),
  tabErsatzteil: document.getElementById('tabErsatzteil'),
  tabWerkzeug: document.getElementById('tabWerkzeug'),
  tabVerbrauchsmaterial: document.getElementById('tabVerbrauchsmaterial'),
  tabCountErsatzteil: document.getElementById('tabCountErsatzteil'),
  tabCountWerkzeug: document.getElementById('tabCountWerkzeug'),
  tabCountVerbrauchsmaterial: document.getElementById('tabCountVerbrauchsmaterial'),
};

let items = [];
let activeTab = 'Ersatzteil'; // Ersatzteil oder Werkzeug

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text == null ? '' : text;
  return div.innerHTML;
}

function showLogin() {
  els.login.classList.remove('hidden');
  els.app.classList.add('hidden');
}

function showApp() {
  els.login.classList.add('hidden');
  els.app.classList.remove('hidden');
}

function updateTabCounts() {
  const q = els.search.value.toLowerCase();
  const ersatzteilCount = items.filter((it) =>
    it.kategorie === 'Ersatzteil' &&
    [it.kategorie, it.name, it.details, it.lagerort, it.lagerortDetails, it.menge, it.price]
      .join(' ')
      .toLowerCase()
      .includes(q)
  ).length;
  const werkzeugCount = items.filter((it) =>
    it.kategorie === 'Werkzeug' &&
    [it.kategorie, it.name, it.details, it.lagerort, it.lagerortDetails, it.menge, it.price]
      .join(' ')
      .toLowerCase()
      .includes(q)
  ).length;
  const verbrauchsmaterialCount = items.filter((it) =>
    it.kategorie === 'Verbrauchsmaterial' &&
    [it.kategorie, it.name, it.details, it.lagerort, it.lagerortDetails, it.menge, it.price]
      .join(' ')
      .toLowerCase()
      .includes(q)
  ).length;
  els.tabCountErsatzteil.textContent = '(' + ersatzteilCount + ')';
  els.tabCountWerkzeug.textContent = '(' + werkzeugCount + ')';
  els.tabCountVerbrauchsmaterial.textContent = '(' + verbrauchsmaterialCount + ')';
}

function setTab(cat) {
  activeTab = cat;
  els.tabErsatzteil.classList.toggle('active', cat === 'Ersatzteil');
  els.tabWerkzeug.classList.toggle('active', cat === 'Werkzeug');
  els.tabVerbrauchsmaterial.classList.toggle('active', cat === 'Verbrauchsmaterial');
  render();
}

function render() {
  updateTabCounts();
  const q = els.search.value.toLowerCase();
  const filtered = items
    .filter((it) =>
      it.kategorie === activeTab &&
      [it.kategorie, it.name, it.details, it.lagerort, it.lagerortDetails, it.menge, it.price]
        .join(' ')
        .toLowerCase()
        .includes(q)
    )
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));

  els.tbody.innerHTML = '';

  if (filtered.length === 0) {
    els.empty.classList.remove('hidden');
  } else {
    els.empty.classList.add('hidden');
    for (const it of filtered) {
      const tr = document.createElement('tr');
      tr.innerHTML =
        '<td>' + escapeHtml(it.name) + '</td>' +
        '<td>' + escapeHtml(it.details) + '</td>' +
        '<td>' + escapeHtml(it.menge) + '</td>' +
        '<td class="lagerort">' + escapeHtml(it.lagerort) + '</td>' +
        '<td class="lagerort-details">' + escapeHtml(it.lagerortDetails) + '</td>' +
        '<td class="lagerort-dense">' + escapeHtml(it.lagerort) + (it.lagerortDetails ? '<br><small>' + escapeHtml(it.lagerortDetails) + '</small>' : '') + '</td>' +
        '<td>' + escapeHtml(it.price) + '</td>';
      els.tbody.appendChild(tr);
    }
  }
}

async function load() {
  try {
    items = await loadItems();
    render();
  } catch (err) {
    if (err.message === 'UNAUTHORIZED') {
      clearPassword();
      showLogin();
    } else {
      els.loginError.textContent = 'Liste konnte nicht geladen werden.';
      els.loginError.classList.remove('hidden');
    }
  }
}

function unlock() {
  const pw = els.pw.value.trim();
  if (!pw) return;
  setPassword(pw);
  els.loginError.classList.add('hidden');
  els.pw.value = '';
  showApp();
  load().then(() => {
    // "Verwalten"-Button nur für das volle Passwort anzeigen
    els.btnManage.style.display = canManage() ? '' : 'none';
  }).catch(() => {
    // load() hat bereits bei 401/403 die Ansicht zurückgesetzt
  });
}

function lock() {
  clearPassword();
  items = [];
  showLogin();
  els.btnManage.style.display = '';
}

els.unlock.addEventListener('click', unlock);
els.pw.addEventListener('keypress', (e) => { if (e.key === 'Enter') unlock(); });
els.search.addEventListener('input', render);
els.tabErsatzteil.addEventListener('click', () => setTab('Ersatzteil'));
els.tabWerkzeug.addEventListener('click', () => setTab('Werkzeug'));
els.tabVerbrauchsmaterial.addEventListener('click', () => setTab('Verbrauchsmaterial'));
els.btnManage.addEventListener('click', () => { location.href = 'manage.html'; });
els.btnLock.addEventListener('click', lock);

// Initiale Prüfung: schon entsperrt (z. B. nach Refresh oder Zurück-Button)?
if (!isLocked()) {
  showApp();
  load().then(() => {
    els.btnManage.style.display = canManage() ? '' : 'none';
  });
} else {
  showLogin();
  els.btnManage.style.display = '';
}
