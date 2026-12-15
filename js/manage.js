/* Repair Café – Verwaltungsseite (CRUD + CSV Import/Export + PDF) */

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
  price: document.getElementById('price'),
  lagerortDetails: document.getElementById('lagerortDetails'),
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
  btnPdfKombiniert: document.getElementById('btnPdfKombiniert'),
  search: document.getElementById('search'),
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

// Sendet einen clientseitigen Aktionseintrag ins serverseitige Protokoll (KV)
async function logToChangelog(action, details = {}) {
  try {
    const pw = getPassword();
    await fetch('/api/changelog', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + pw,
        'Content-Type': 'application/json; charset=utf-8',
        'X-CSRF-Token': getCsrfToken(),
      },
      body: JSON.stringify([{
        ts: new Date().toISOString(),
        action: action,
        source: 'ui',
        ...details,
      }]),
    });
  } catch (_) {
    // Protokoll-Fehler soll die UI-Aktion nicht blockieren
  }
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
        '<td>' + escapeHtml(it.price) + '</td>' +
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

async function exportCsv() {
  const headers = ['ID', 'Kategorie', 'Name', 'Menge', 'Details', 'Lagerort', 'Preis', 'Lagerort Details'];
  const lines = [headers.join(';')];
  for (const it of items) {
    lines.push([
      csvEscape(it.id),
      csvEscape(catToCode(it.kategorie)),
      csvEscape(it.name),
      csvEscape(it.menge),
      csvEscape(it.details),
      csvEscape(it.lagerort),
      csvEscape(it.price),
      csvEscape(it.lagerortDetails),
    ].join(';'));
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/csv; charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = (window.rcConfig.filePrefix || 'repaircafe-lager') + '.csv';
  a.click();
  URL.revokeObjectURL(url);
  showToast('CSV exportiert');
  await logToChangelog('CSV_EXPORT', { name: 'CSV-Export', details: items.length + ' Einträge exportiert' });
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

const VALID_KAT = ['Ersatzteil', 'Werkzeug', 'Verbrauchsmaterial']; // Kategorien – für andere Repair Cafés anpassen (ggf. auch catToCode/catToName und die Tabs in manage.html)

function validateImportItem(itemData, lineNo) {
  if (!VALID_KAT.includes(itemData.kategorie)) {
    return 'Zeile ' + lineNo + ': ungültige Kategorie "' + itemData.kategorie + '" (erlaubt: Ersatzteil, Werkzeug, Verbrauchsmaterial)';
  }
  if (!itemData.name || itemData.name.trim().length === 0) {
    return 'Zeile ' + lineNo + ': Name fehlt';
  }
  if (itemData.name.length > MAX_LEN.name) {
    return 'Zeile ' + lineNo + ': Name zu lang ("' + itemData.name + '")';
  }
  if (itemData.details.length > MAX_LEN.details) {
    return 'Zeile ' + lineNo + ': Details zu lang';
  }
  if (itemData.lagerort.length > MAX_LEN.lagerort) {
    return 'Zeile ' + lineNo + ': Lagerort zu lang';
  }
  if (itemData.menge && itemData.menge.length > MAX_LEN.menge) {
    return 'Zeile ' + lineNo + ': Menge zu lang';
  }
  return null;
}

async function importCsv(text) {
  try {
    // UTF-8-BOM entfernen (Excel schreibt ihn mit). Wäre er Teil des
    // ersten Spaltennamens, würde der Header nicht erkannt.
    text = text.replace(/^﻿/, '');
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
      const fields = parseCsvLine(lines[li]).map((f) => f.trim());
      // Vollständig leere Zeilen ignorieren
      if (fields.every((f) => f === '')) continue;
      const row = {};
      // Spalten werden über ihren Header-NAME identifiziert, nicht über
      // ihre Position. Die Reihenfolge im CSV ist egal; fehlende Spalten
      // bleiben leer, statt die ganze Zeile zu verwerfen. Spalten mit
      // unbekanntem Kopfzeilennamen werden ignoriert.
      const KNOWN_COLUMNS = [
        'ID', 'Kategorie', 'Name', 'Menge', 'Preis',
        'Lagerort Details', 'Lagerort', 'Details',
      ];
      for (let ci = 0; ci < header.length; ci++) {
        const name = header[ci];
        if (!name || !KNOWN_COLUMNS.includes(name)) continue; // unbekannte/namenlose Spalte ignorieren
        row[name] = ci < fields.length ? fields[ci] : '';
      }
      if (!row.Kategorie || !row.Name || !row.Lagerort) continue;

      const itemData = {
        kategorie: catToName(row.Kategorie),
        menge: row.Menge || '',
        price: row.Preis || '',
        lagerortDetails: row['Lagerort Details'] || '',
        name: row.Name,
        details: row.Details || '',
        lagerort: row.Lagerort,
        updated_at: new Date().toISOString(),
      };

      const err = validateImportItem(itemData, li + 1);
      if (err) throw new Error(err);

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

    // Alle Einträge (bestehend + neu importiert) vor dem Senden validieren,
    // damit die API den gesamten Batch nicht mit kryptischer Position ablehnt.
    for (let i = 0; i < items.length; i++) {
      const err = validateImportItem(items[i], i + 1);
      if (err) throw new Error(err + ' (Position ' + i + ' im Bestand)');
    }

    await saveItems(items);
    await load();
    showToast('Importiert: ' + imported + ' neu, ' + updated + ' aktualisiert');
    await logToChangelog('CSV_IMPORT', { name: 'CSV-Import', details: imported + ' neu, ' + updated + ' aktualisiert' });
  } catch (err) {
    await logToChangelog('CSV_IMPORT_FEHLGESCHLAGEN', { name: 'CSV-Import fehlgeschlagen', details: err.message || 'Unbekannter Fehler' });
    throw err;
  }
}

// ---------- PDF (Corporate Design) ----------

function addPdfHeader(doc) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;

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
  doc.text(window.rcConfig.siteName || 'Repair Café', margin + 26, 16);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'normal');
  doc.text('Lagerliste – Ersatzteile & Verbrauchsmaterial', margin + 26, 24);
  doc.setFontSize(10);
  doc.text('Stand: ' + new Date().toLocaleDateString('de-DE'), margin, 42);

  return pageHeight - 8;
}

async function exportPdfKombiniert() {
  if (!jsPDF) {
    showToast('PDF-Bibliothek nicht geladen.', true);
    return;
  }

  const categories = ['Ersatzteil', 'Verbrauchsmaterial'];
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const footerY = pageHeight - 8;

  // Kopfzeile auf erster Seite
  addPdfHeader(doc);
  let currentY = 58;

  for (let ci = 0; ci < categories.length; ci++) {
    const cat = categories[ci];
    const catItems = items
      .filter((it) => it.kategorie === cat)
      .sort((a, b) => a.name.localeCompare(b.name, 'de'));

    // Abschnittsüberschrift
    const catLabel = cat === 'Ersatzteil' ? 'Ersatzteile' : cat;
    doc.setTextColor(91, 107, 122);
    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.text(catLabel + ' (' + catItems.length + ' Einträge)', margin, currentY);
    currentY += 8;

    // Tabelle für diesen Abschnitt
    const tableData = catItems.map((it) => [
      it.name,
      it.details,
      it.menge,
      it.lagerort,
    ]);

      const availWidth = pageWidth - 2 * margin;
      const colWidths = [
        Math.round(availWidth * 0.20),
        Math.round(availWidth * 0.50),
        Math.round(availWidth * 0.10),
        Math.round(availWidth * 0.20),
      ];

      doc.autoTable({
        startY: currentY + 4,
        head: [['Name', 'Details', 'Menge', 'Lagerort']],
        body: tableData,
        theme: 'plain',
        headStyles: {
          fillColor: [124, 166, 76],
          textColor: [255, 255, 255],
          fontSize: 8,
          fontStyle: 'bold',
        },
        bodyStyles: {
          fontSize: 8,
          cellPadding: 3,
        },
        alternateRowStyles: {
          fillColor: [245, 247, 249],
        },
        columnStyles: {
          0: { wrapText: true, cellWidth: colWidths[0] },
          1: { wrapText: true, cellWidth: colWidths[1] },
          2: { wrapText: true, cellWidth: colWidths[2] },
          3: { wrapText: true, cellWidth: colWidths[3] },
        },
        tableWidth: availWidth,
        margin: { left: margin, right: margin },
      });

    currentY = (doc.lastAutoTable?.finalY || currentY) + 10;

    // Neue Seite vor dem nächsten Abschnitt (außer beim letzten)
    if (ci < categories.length - 1) {
      doc.addPage();
      addPdfHeader(doc);
      currentY = 58;
    }
  }

  // Footer auf jeder Seite
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setTextColor(124, 166, 76);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.text(window.rcConfig.orgFooter || 'Eine Initiative von „Euer Verein e.V.“', margin, footerY);
    doc.setTextColor(91, 107, 122);
    doc.setFont('helvetica', 'normal');
    doc.text('Seite ' + p + ' von ' + totalPages, pageWidth - margin - 20, footerY);
  }

  const fileName = (window.rcConfig.filePrefix || 'repaircafe-lager') + '-ersatzteile-verbrauchsmaterial.pdf';
  doc.save(fileName);
  showToast('PDF erstellt: ' + fileName);
  await logToChangelog('PDF_GENERIERT', { name: 'PDF: Ersatzteile & Verbrauchsmaterial', details: fileName });
}

async function exportPdf(category) {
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
  const footerY = pageHeight - 8;

  // Kopfzeile
  addPdfHeader(doc);

  // Abschnittsüberschrift
  const catLabel = category === 'Ersatzteil' ? 'Ersatzteile' : category;
  doc.setTextColor(91, 107, 122);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text(catLabel + ' (' + catItems.length + ' Einträge)', margin, 58);

  // Tabelle
  const tableData = catItems.map((it) => [
    it.name,
    it.details,
    it.menge,
    it.lagerort,
  ]);

  const availWidth = pageWidth - 2 * margin;
  const colWidths = [
    Math.round(availWidth * 0.20),
    Math.round(availWidth * 0.50),
    Math.round(availWidth * 0.10),
    Math.round(availWidth * 0.20),
  ];

  doc.autoTable({
    startY: 66,
    head: [['Name', 'Details', 'Menge', 'Lagerort']],
    body: tableData,
    theme: 'plain',
    headStyles: {
      fillColor: [124, 166, 76],
      textColor: [255, 255, 255],
      fontSize: 8,
      fontStyle: 'bold',
    },
    bodyStyles: {
      fontSize: 8,
      cellPadding: 3,
    },
    alternateRowStyles: {
      fillColor: [245, 247, 249],
    },
    columnStyles: {
      0: { wrapText: true, cellWidth: colWidths[0] },
      1: { wrapText: true, cellWidth: colWidths[1] },
      2: { wrapText: true, cellWidth: colWidths[2] },
      3: { wrapText: true, cellWidth: colWidths[3] },
    },
    tableWidth: availWidth,
    margin: { left: margin, right: margin },
  });

  // Footer
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setTextColor(124, 166, 76);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.text((window.rcConfig.orgFooter || 'Eine Initiative von „Euer Verein e.V.“') + ' – ' + category, margin, footerY);
    doc.setTextColor(91, 107, 122);
    doc.setFont('helvetica', 'normal');
    doc.text('Seite ' + p + ' von ' + totalPages, pageWidth - margin - 20, footerY);
  }

  const fileName = (window.rcConfig.filePrefix || 'repaircafe-lager') + '-' + category.toLowerCase() + '.pdf';
  doc.save(fileName);
  showToast('PDF erstellt: ' + fileName);
  await logToChangelog('PDF_GENERIERT', { name: 'PDF: ' + category, details: fileName });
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
  } else if (getAuthLevel() !== 'manage') {
    // Nur-Lese-Passwort: keine Verwaltung, zurück zur Liste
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

const MAX_LEN = { name: 100, details: 500, lagerort: 100, lagerortDetails: 100, menge: 20, price: 50 };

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
  if (item.lagerortDetails.length > MAX_LEN.lagerortDetails) {
    return 'Lagerort Details ist zu lang (max. ' + MAX_LEN.lagerortDetails + ' Zeichen).';
  }
  if (item.menge && item.menge.length > MAX_LEN.menge) {
    return 'Menge ist zu lang (max. ' + MAX_LEN.menge + ' Zeichen).';
  }
  if (item.price && item.price.length > MAX_LEN.price) {
    return 'Preis ist zu lang (max. ' + MAX_LEN.price + ' Zeichen).';
  }
  return null;
}

els.form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const item = {
    id: els.editId.value || nextId(selectedCategory()),
    kategorie: selectedCategory(),
    menge: els.menge.value.trim(),
    price: els.price.value.trim(),
    lagerortDetails: els.lagerortDetails.value.trim(),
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
    els.price.value = it.price || '';
    els.lagerortDetails.value = it.lagerortDetails || '';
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
els.search.addEventListener('input', render);

els.btnExportCsv.addEventListener('click', exportCsv);
els.btnImportCsv.addEventListener('click', () => els.importFile.click());
els.importFile.addEventListener('change', async (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  try {
    const text = await file.text();
    await importCsv(text);
  } catch (err) {
    showToast('Import fehlgeschlagen – siehe Protokoll', true);
  } finally {
    els.importFile.value = '';
  }
});

els.btnPdfKombiniert.addEventListener('click', exportPdfKombiniert);
els.btnPdfWerkzeug.addEventListener('click', () => exportPdf('Werkzeug'));

// Init: prüfen ob entsperrt, sonst zur Login-Seite weiterleiten
unlockCheck();
els.manage.classList.remove('hidden');
load();
