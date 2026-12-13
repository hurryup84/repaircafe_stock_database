/* Repair Café – kleine API für die Lagerliste.
 *
 * GET  /api/inventory   gibt das Inventar als JSON zurück
 * POST /api/inventory   speichert das komplette Inventar (JSON-Array) im KV-Namespace
 *
 * Zwei Passwort-Stufen (Cloudflare Pages Secrets):
 *   INVENTORY_PASSWORD      – vollständiger Zugriff (Lesen + Verwalten/Schreiben)
 *   INVENTORY_READ_PASSWORD – nur Lesen der Liste
 *
 *   Authorization: Bearer <passwort>
 *
 * Antwort an GET enthält den Header `x-auth-level: manage` bzw. `read`.
 * Wird nur INVENTORY_PASSWORD gesetzt, gilt dieses für beide Stufen (wie bisher).
 */

const VALID_KAT = ['Ersatzteil', 'Werkzeug', 'Verbrauchsmaterial'];
const MAX = { name: 100, details: 500, lagerort: 100, lagerortDetails: 100, menge: 20, price: 50 };

function validateItem(item, idx) {
  if (!item || typeof item !== 'object') {
    return 'Ungültiger Eintrag an Position ' + idx;
  }
  if (!VALID_KAT.includes(item.kategorie)) {
    return 'Ungültige Kategorie an Position ' + idx;
  }
  if (!item.name || String(item.name).trim().length === 0 || String(item.name).length > MAX.name) {
    return 'Name fehlt oder ist zu lang an Position ' + idx;
  }
  if (String(item.details || '').length > MAX.details) {
    return 'Details zu lang an Position ' + idx;
  }
  if (String(item.lagerort || '').length > MAX.lagerort) {
    return 'Lagerort zu lang an Position ' + idx;
  }
  if (String(item.lagerortDetails || '').length > MAX.lagerortDetails) {
    return 'Lagerort Details zu lang an Position ' + idx;
  }
  if (item.menge && String(item.menge).length > MAX.menge) {
    return 'Menge zu lang an Position ' + idx;
  }
  if (item.price && String(item.price).length > MAX.price) {
    return 'Preis zu lang an Position ' + idx;
  }
  return null;
}

// Gibt 'manage', 'read' oder null zurück
function authLevel(adminPw, readPw, provided) {
  if (adminPw && provided === adminPw) return 'manage';
  if (readPw && provided === readPw) return 'read';
  // Abwärtskompatibilität: nur ein Passwort gesetzt → voller Zugriff
  if (adminPw && !readPw && provided === adminPw) return 'manage';
  return null;
}

export const onRequest = async (context) => {
  const { request, env } = context;

  const adminPw = env.INVENTORY_PASSWORD;
  const readPw = env.INVENTORY_READ_PASSWORD;
  const auth = request.headers.get('authorization') || '';
  const provided = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';

  const level = authLevel(adminPw, readPw, provided);
  if (!level) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'content-type': 'application/json; charset=utf-8' },
    });
  }

  // CSRF-Schutz für schreibende Anfragen
  if (request.method === 'POST') {
    if (level !== 'manage') {
      return new Response(JSON.stringify({ error: 'Nur Lesezugriff – Schreiben nicht erlaubt' }), {
        status: 403,
        headers: { 'content-type': 'application/json; charset=utf-8' },
      });
    }
    const csrf = request.headers.get('x-csrf-token') || '';
    if (!csrf) {
      return new Response(JSON.stringify({ error: 'CSRF-Token fehlt' }), {
        status: 403,
        headers: { 'content-type': 'application/json; charset=utf-8' },
      });
    }
  }

  const now = new Date().toISOString();

  const LOG_KEY = 'changelog';
  const MAX_LOG = 500;

  async function getLog() {
    const raw = await env.INVENTORY.get(LOG_KEY);
    return raw ? JSON.parse(raw) : [];
  }

  async function saveLog(entries) {
    await env.INVENTORY.put(LOG_KEY, JSON.stringify(entries.slice(-MAX_LOG)));
  }

  if (request.method === 'GET') {
    const raw = await env.INVENTORY.get('inventory');
    const data = raw ? JSON.parse(raw) : [];
    console.log(`[${now}] GET /api/inventory – Zugriff (${level}), ${data.length} Einträge ausgeliefert`);
    return new Response(JSON.stringify(data), {
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'x-auth-level': level,
      },
    });
  }

  if (request.method === 'POST') {
    let body;
    try {
      body = await request.json();
    } catch (_) {
      return new Response(JSON.stringify({ error: 'Ungültiges JSON' }), {
        status: 400,
        headers: { 'content-type': 'application/json; charset=utf-8' },
      });
    }
    if (!Array.isArray(body)) {
      return new Response(JSON.stringify({ error: 'Erwartet ein JSON-Array' }), {
        status: 400,
        headers: { 'content-type': 'application/json; charset=utf-8' },
      });
    }
    for (let i = 0; i < body.length; i++) {
      const err = validateItem(body[i], i);
      if (err) {
        return new Response(JSON.stringify({ error: err }), {
          status: 400,
          headers: { 'content-type': 'application/json; charset=utf-8' },
        });
      }
    }

    // Diff zum alten Bestand, um hinzugefügte/geänderte/gelöschte Einträge zu protokollieren
    const raw = await env.INVENTORY.get('inventory');
    const oldData = raw ? JSON.parse(raw) : [];
    const oldById = new Map(oldData.map((it) => [it.id, it]));
    const newById = new Map(body.map((it) => [it.id, it]));

    const added = body.filter((it) => !oldById.has(it.id));
    const deleted = oldData.filter((it) => !newById.has(it.id));
    const changed = body.filter((it) => {
      const old = oldById.get(it.id);
      return old && (
        old.name !== it.name ||
        old.details !== it.details ||
        old.lagerort !== it.lagerort ||
        old.menge !== it.menge ||
        old.kategorie !== it.kategorie
      );
    });

    if (added.length || deleted.length || changed.length) {
      console.log(`[${now}] POST /api/inventory – Bestand geändert: +${added.length} hinzugefügt, -${deleted.length} gelöscht, ~${changed.length} verändert`);
      for (const it of added) console.log(`[${now}]   HINZUGEFÜGT: ${it.id} ${it.kategorie} – ${it.name}`);
      for (const it of deleted) console.log(`[${now}]   GELÖSCHT: ${it.id} ${it.kategorie} – ${it.name}`);
      for (const it of changed) console.log(`[${now}]   VERÄNDERT: ${it.id} ${it.kategorie} – ${it.name}`);
    }

    await env.INVENTORY.put('inventory', JSON.stringify(body));

    // Änderungsprotokoll in KV speichern
    const logEntries = [];
    for (const it of added) {
      logEntries.push({
        ts: now, action: 'HINZUGEFÜGT',
        id: it.id, kategorie: it.kategorie, name: it.name,
        menge: it.menge, price: it.price, lagerortDetails: it.lagerortDetails,
        details: it.details, lagerort: it.lagerort,
      });
    }
    for (const it of deleted) {
      logEntries.push({
        ts: now, action: 'GELÖSCHT',
        id: it.id, kategorie: it.kategorie, name: it.name,
        menge: it.menge, price: it.price, lagerortDetails: it.lagerortDetails,
        details: it.details, lagerort: it.lagerort,
      });
    }
    for (const it of changed) {
      const old = oldById.get(it.id);
      const diffs = [];
      const fields = ['kategorie', 'name', 'details', 'menge', 'price', 'lagerortDetails', 'lagerort'];
      for (const f of fields) {
        if (String(old[f] || '') !== String(it[f] || '')) {
          diffs.push({ field: f, old: old[f], new: it[f] });
        }
      }
      logEntries.push({
        ts: now, action: 'GEÄNDERT',
        id: it.id, kategorie: it.kategorie, name: it.name, changes: diffs,
      });
    }

    if (logEntries.length > 0) {
      const existing = await getLog();
      await saveLog([...existing, ...logEntries]);
    }

    console.log(`[${now}] POST /api/inventory – Bestand geändert (${level}): +${added.length} hinzugefügt, -${deleted.length} gelöscht, ~${changed.length} verändert`);
    return new Response(JSON.stringify({ ok: true, count: body.length }), {
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'x-auth-level': level,
      },
    });
  }

  return new Response(JSON.stringify({ error: 'Methode nicht erlaubt' }), {
    status: 405,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
};
