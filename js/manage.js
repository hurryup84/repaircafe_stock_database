/* Repair Café Moisburg – Verwaltungsseite (CRUD + CSV Import/Export + PDF) */

const { jsPDF } = window.jspdf || {};

const els = {
  manage: document.getElementById('manage'),
  form: document.getElementById('form'),
  editId: document.getElementById('editId'),
  name: document.getElementById('name'),
  details: document.getElementById('details'),
  lager: document.getElementById('lager'),
  formBtn: document.getElementById('formBtn'),
  formCancel: document.getElementById('formCancel'),
  menge: document.getElementById('menge'),
  tbody: document.getElementById('tbody'),
  empty: document.getElementById('empty'),
  btnBack: document.getElementById('btnBack'),
  btnLock: document.getElementById('btnLockManage'),
  btnExportCsv: document.getElementById('btnExportCsv'),
  btnImportCsv: document.getElementById('btnImportCsv'),
  btnPdfErsatzteil: document.getElementById('btnPdfErsatzteil'),
  btnPdfWerkzeug: document.getElementById('btnPdfWerkzeug'),
  importFile: document.getElementById('importFile'),
  toast: document.getElementById('toast'),
  tabErsatzteil: document.getElementById('tabErsatzteil'),
  tabWerkzeug: document.getElementById('tabWerkzeug'),
  tabVerbrauchsmaterial: document.getElementById('tabVerbrauchsmaterial'),
  tabCountErsatzteil: document.getElementById('tabCountErsatzteil'),
  tabCountWerkzeug: document.getElementById('tabCountWerkzeug'),
  tabCountVerbrauchsmaterial: document.getElementById('tabCountVerbrauchsmaterial'),
  btnPdfVerbrauchsmaterial: document.getElementById('btnPdfVerbrauchsmaterial'),
};

let items = [];
let editId = null;
let activeTab = 'Ersatzteil';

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

function selectedCategory() {
  const checked = els.form.querySelector('input[name="cat"]:checked');
  return checked ? checked.value : 'Ersatzteil';
}

function setCategory(cat) {
  const radio = els.form.querySelector('input[name="cat"][value="' + cat + '"]');
  if (radio) radio.checked = true;
}

function updateTabCounts() {
  const q = (els.search || {}).value ? els.search.value.toLowerCase() : '';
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
  const verbrauchsmaterialCount = items.filter((it) =>
    it.kategorie === 'Verbrauchsmaterial' &&
    [it.kategorie, it.name, it.details, it.lagerort]
      .join(' ')
      .toLowerCase()
      .includes(q)
  ).length;
  if (els.tabCountErsatzteil) els.tabCountErsatzteil.textContent = '(' + ersatzteilCount + ')';
  if (els.tabCountWerkzeug) els.tabCountWerkzeug.textContent = '(' + werkzeugCount + ')';
  if (els.tabCountVerbrauchsmaterial) els.tabCountVerbrauchsmaterial.textContent = '(' + verbrauchsmaterialCount + ')';
}

function setTab(cat) {
  activeTab = cat;
  els.tabErsatzteil.classList.toggle('active', cat === 'Ersatzteil');
  els.tabWerkzeug.classList.toggle('active', cat === 'Werkzeug');
  els.tabVerbrauchsmaterial.classList.toggle('active', cat === 'Verbrauchsmaterial');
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
        '<td>' + escapeHtml(it.menge) + '</td>' +
        '<td>' + escapeHtml(it.lagerort) + '</td>' +
        '<td class="actions-cell">' +
        '<button class="edit" data-id="' + escapeHtml(it.id) + '" title="Bearbeiten">&#9998;</button>' +
        '<button class="del" data-id="' + escapeHtml(it.id) + '" title="Löschen">&#128465;</button>' +
        '</td>';
      els.tbody.appendChild(tr);
    }
  }
}

// ---------- CSV ----------

function csvEscape(field) {
  const s = String(field == null ? '' : field);
  if (s.includes(';') || s.includes('"') || s.includes('\n')) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

function catToCode(cat) {
  if (cat === 'Ersatzteil') return 'E';
  if (cat === 'Werkzeug') return 'W';
  if (cat === 'Verbrauchsmaterial') return 'V';
  return cat;
}

// Generiert die nächste ID für eine Kategorie: E-0001, W-0001, V-0001 …
function nextId(cat) {
  const code = catToCode(cat);
  const prefix = code + '-';
  let maxNum = 0;
  for (const it of items) {
    if (it.id && it.id.startsWith(prefix)) {
      const num = parseInt(it.id.slice(prefix.length), 10);
      if (!isNaN(num) && num > maxNum) maxNum = num;
    }
  }
  const next = maxNum + 1;
  return prefix + String(next).padStart(4, '0');
}

function catToName(code) {
  if (code === 'E') return 'Ersatzteil';
  if (code === 'W') return 'Werkzeug';
  if (code === 'V') return 'Verbrauchsmaterial';
  return code;
}

function exportCsv() {
  const headers = ['ID', 'Kategorie', 'Name', 'Menge', 'Details', 'Lagerort'];
  const lines = [headers.join(';')];
  for (const it of items) {
    lines.push([
      csvEscape(it.id),
      csvEscape(catToCode(it.kategorie)),
      csvEscape(it.name),
      csvEscape(it.menge),
      csvEscape(it.details),
      csvEscape(it.lagerort),
    ].join(';'));
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/csv; charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'repaircafe-moisburg-lager.csv';
  a.click();
  URL.revokeObjectURL(url);
  showToast('CSV exportiert');
}

function parseCsvLine(line) {
  const fields = [];
  let i = 0;
  while (i < line.length) {
    if (line[i] === '"') {
      let field = '';
      i++;
      while (i < line.length) {
        if (line[i] === '"') {
          if (i + 1 < line.length && line[i + 1] === '"') {
            field += '"';
            i += 2;
          } else {
            i++;
            break;
          }
        } else {
          field += line[i];
          i++;
        }
      }
      fields.push(field);
      if (i < line.length && line[i] === ';') i++;
    } else {
      const end = line.indexOf(';', i);
      if (end === -1) {
        fields.push(line.slice(i));
        i = line.length;
      } else {
        fields.push(line.slice(i, end));
        i = end + 1;
      }
    }
  }
  return fields;
}

async function importCsv(text) {
  const lines = text.split('\n').filter((l) => l.trim() !== '');
  if (lines.length < 2) throw new Error('CSV enthält keine Datenzeilen.');

  const header = parseCsvLine(lines[0]).map((h) => h.trim());
  const required = ['Kategorie', 'Name', 'Lagerort'];
  for (const r of required) {
    if (!header.includes(r)) throw new Error('CSV-Header muss enthalten: ' + required.join(', '));
  }

  let imported = 0;
  let updated = 0;

  for (let li = 1; li < lines.length; li++) {
    const fields = parseCsvLine(lines[li]);
    if (fields.length < header.length) continue;
    const row = {};
    for (let ci = 0; ci < header.length; ci++) {
      row[header[ci]] = fields[ci] || '';
    }
    if (!row.Kategorie || !row.Name || !row.Lagerort) continue;

    const itemData = {
      kategorie: catToName(row.Kategorie),
      menge: row.Menge || '',
      name: row.Name,
      details: row.Details || '',
      lagerort: row.Lagerort,
      updated_at: new Date().toISOString(),
    };

    const id = row.ID || '';
    if (id) {
      const idx = items.findIndex((i) => i.id === id);
      if (idx >= 0) {
        items[idx] = { ...items[idx], id, ...itemData };
        updated++;
        continue;
      }
    }

    items.push({ id: nextId(itemData.kategorie), ...itemData });
    imported++;
  }

  await save();
  await load();
  showToast('Importiert: ' + imported + ' neu, ' + updated + ' aktualisiert');
}

// ---------- PDF (Corporate Design) ----------

function exportPdf(category) {
  if (!jsPDF) {
    showToast('PDF-Bibliothek nicht geladen.', true);
    return;
  }

  const catItems = items
    .filter((it) => it.kategorie === category)
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;

  // Header mit Logo und Titel (weißer Hintergrund, Logo gut sichtbar)
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pageWidth, 30, 'F');

  doc.setFillColor(74, 144, 164); // Teal #4A90A4
  doc.rect(0, 30, pageWidth, 4, 'F');

  try {
    doc.addImage('/logo.png', 'PNG', margin, 5, 20, 20);
  } catch (_) {
    // Logo optional
  }

  doc.setTextColor(91, 107, 122); // Dunkelblau-Grau #5B6B7A
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text('Repair Café Moisburg', margin + 26, 16);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'normal');
  doc.text(category, margin + 26, 24);

  // Zusammenfassung unter dem Teal-Balken
  doc.setTextColor(91, 107, 122);
  doc.setFontSize(10);
  doc.text('Lagerliste – ' + category + ' (' + catItems.length + ' Einträge)', margin, 42);
  doc.text('Stand: ' + new Date().toLocaleDateString('de-DE'), margin, 48);

  // Tabelle
  const tableData = catItems.map((it) => [
    it.name,
    it.details,
    it.menge,
    it.lagerort,
  ]);

  doc.autoTable({
    startY: 58,
    head: [['Name', 'Details', 'Menge', 'Lagerort']],
    body: tableData,
    theme: 'plain',
    headStyles: {
      fillColor: [124, 166, 76],
      textColor: [255, 255, 255],
      fontSize: 9,
      fontStyle: 'bold',
    },
    bodyStyles: {
      fontSize: 9,
      cellPadding: 4,
    },
    alternateRowStyles: {
      fillColor: [245, 247, 249],
    },
    margin: { left: margin, right: margin },
    didDrawPage: () => {
      // Footer auf jeder Seite
      doc.setTextColor(124, 166, 76);
      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      doc.text('Eine Initiative von „Für Moisburg e.V.“ – ' + category, margin, pageHeight - 8);
      doc.setTextColor(91, 107, 122);
      doc.setFont('helvetica', 'normal');
      doc.text('Seite ' + doc.getNumberOfPages(), pageWidth - margin - 20, pageHeight - 8);
    },
  });

  const fileName = 'repaircafe-moisburg-' + category.toLowerCase() + '.pdf';
  doc.save(fileName);
  showToast('PDF erstellt: ' + fileName);
}

// ---------- CRUD ----------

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
  setCategory('Ersatzteil');
  els.formBtn.textContent = 'Hinzufügen';
  els.formCancel.classList.add('hidden');
}

const MAX_LEN = { name: 100, details: 500, lagerort: 100, menge: 20 };

function validateForm(item) {
  if (!item.kategorie) {
    return 'Bitte Kategorie wählen.';
  }
  if (!item.name || item.name.trim().length === 0) {
    return 'Bitte Name eingeben.';
  }
  if (item.name.length > MAX_LEN.name) {
    return 'Name ist zu lang (max. ' + MAX_LEN.name + ' Zeichen).';
  }
  if (item.details.length > MAX_LEN.details) {
    return 'Details sind zu lang (max. ' + MAX_LEN.details + ' Zeichen).';
  }
  if (item.lagerort.length > MAX_LEN.lagerort) {
    return 'Lagerort ist zu lang (max. ' + MAX_LEN.lagerort + ' Zeichen).';
  }
  if (item.menge && item.menge.length > MAX_LEN.menge) {
    return 'Menge ist zu lang (max. ' + MAX_LEN.menge + ' Zeichen).';
  }
  return null;
}

els.form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const item = {
    id: els.editId.value || nextId(selectedCategory()),
    kategorie: selectedCategory(),
    menge: els.menge.value.trim(),
    name: els.name.value.trim(),
    details: els.details.value.trim(),
    lagerort: els.lager.value.trim(),
    updated_at: new Date().toISOString(),
  };
  const err = validateForm(item);
  if (err) {
    showToast(err, true);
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
    els.menge.value = it.menge || '';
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
els.tabVerbrauchsmaterial.addEventListener('click', () => setTab('Verbrauchsmaterial'));

els.btnExportCsv.addEventListener('click', exportCsv);
els.btnImportCsv.addEventListener('click', () => els.importFile.click());
els.importFile.addEventListener('change', async (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  try {
    const text = await file.text();
    await importCsv(text);
  } catch (err) {
    showToast('Import fehlgeschlagen: ' + (err.message || 'Ungültige Datei'), true);
  } finally {
    els.importFile.value = '';
  }
});

els.btnPdfErsatzteil.addEventListener('click', () => exportPdf('Ersatzteil'));
els.btnPdfWerkzeug.addEventListener('click', () => exportPdf('Werkzeug'));
els.btnPdfVerbrauchsmaterial.addEventListener('click', () => exportPdf('Verbrauchsmaterial'));

// Init: prüfen ob entsperrt, sonst zur Login-Seite weiterleiten
unlockCheck();
els.manage.classList.remove('hidden');
load();
