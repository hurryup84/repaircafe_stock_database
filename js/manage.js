/* Repair Café Moisburg – Verwaltungsseite (CRUD + Import/Export + Lock) */

const els = {
  manage: document.getElementById('manage'),
  form: document.getElementById('form'),
  editId: document.getElementById('editId'),
  name: document.getElementById('name'),
  details: document.getElementById('details'),
  lager: document.getElementById('lager'),
  formBtn: document.getElementById('formBtn'),
  formCancel: document.getElementById('formCancel'),
  tbody: document.getElementById('tbody'),
  empty: document.getElementById('empty'),
  btnBack: document.getElementById('btnBack'),
  btnLock: document.getElementById('btnLockManage'),
  btnExport: document.getElementById('btnExport'),
  btnImport: document.getElementById('btnImport'),
  importFile: document.getElementById('importFile'),
  toast: document.getElementById('toast'),
  tabErsatzteil: document.getElementById('tabErsatzteil'),
  tabWerkzeug: document.getElementById('tabWerkzeug'),
  tabCountErsatzteil: document.getElementById('tabCountErsatzteil'),
  tabCountWerkzeug: document.getElementById('tabCountWerkzeug'),
};

let items = [];
let editId = null;
let activeTab = 'Ersatzteil'; // Ersatzteil oder Werkzeug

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

// Gibt den ausgewählten Radio-Wert zurück ('Ersatzteil' oder 'Werkzeug')
function selectedCategory() {
  const checked = els.form.querySelector('input[name="cat"]:checked');
  return checked ? checked.value : 'Ersatzteil';
}

// Setzt den Radio-Button auf den gewünschten Wert
function setCategory(cat) {
  const radio = els.form.querySelector('input[name="cat"][value="' + cat + '"]');
  if (radio) radio.checked = true;
}

function updateTabCounts() {
  const q = els.search ? els.search.value.toLowerCase() : '';
  const ersatzteilCount = items.filter((it) =>
    it.kategorie === 'Ersatzteil' &&
    [it.kategorie, it.name, it.details, it.lagerort]
      .join(' ')
      .toLowerCase()
      .includes(q)
  ).length;
  const werkzeugCount = items.filter((it) =>
    it.kategorie === 'Werkzeug' &&
    [it.kategorie, it.name, it.details, it.lagerort]
      .join(' ')
      .toLowerCase()
      .includes(q)
  ).length;
  els.tabCountErsatzteil.textContent = '(' + ersatzteilCount + ')';
  els.tabCountWerkzeug.textContent = '(' + werkzeugCount + ')';
}

function setTab(cat) {
  activeTab = cat;
  els.tabErsatzteil.classList.toggle('active', cat === 'Ersatzteil');
  els.tabWerkzeug.classList.toggle('active', cat === 'Werkzeug');
  updateTabCounts();
  render();
}

function render() {
  updateTabCounts();
  els.tbody.innerHTML = '';

  const filtered = items.filter((it) => it.kategorie === activeTab);

  if (filtered.length === 0) {
    els.empty.classList.remove('hidden');
  } else {
    els.empty.classList.add('hidden');
    for (const it of filtered) {
      const tr = document.createElement('tr');
      tr.innerHTML =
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

async function load() {
  try {
    items = await loadItems();
    render();
  } catch (err) {
    if (err.message === 'UNAUTHORIZED') {
      lock();
    } else {
      showToast('Liste konnte nicht geladen werden', true);
    }
  }
}

async function save() {
  try {
    await saveItems(items);
    showToast('Gespeichert');
  } catch (err) {
    if (err.message === 'UNAUTHORIZED') {
      lock();
    } else {
      showToast('Speichern fehlgeschlagen', true);
    }
  }
}

function unlockCheck() {
  if (isLocked()) {
    location.href = 'index.html';
  }
}

function lock() {
  clearPassword();
  items = [];
  editId = null;
  location.href = 'index.html';
}

function resetForm() {
  editId = null;
  els.editId.value = '';
  els.form.reset();
  setCategory('Ersatzteil'); // Default
  els.formBtn.textContent = 'Hinzufügen';
  els.formCancel.classList.add('hidden');
}

els.form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const item = {
    id: els.editId.value || crypto.randomUUID(),
    kategorie: selectedCategory(),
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
    setCategory(it.kategorie);
    els.name.value = it.name;
    els.details.value = it.details;
    els.lager.value = it.lagerort;
    els.formBtn.textContent = 'Speichern';
    els.formCancel.classList.remove('hidden');
    els.name.focus();
  }
});

els.btnBack.addEventListener('click', () => { location.href = 'index.html'; });
els.btnLock.addEventListener('click', lock);
els.tabErsatzteil.addEventListener('click', () => setTab('Ersatzteil'));
els.tabWerkzeug.addEventListener('click', () => setTab('Werkzeug'));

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

// Init: prüfen ob entsperrt, sonst zur Login-Seite weiterleiten
unlockCheck();
els.manage.classList.remove('hidden');
load();
