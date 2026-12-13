/* Repair Café – Änderungsprotokoll API.
 *
 * GET  /api/changelog   gibt das Protokoll als JSON-Array zurück
 * DELETE /api/changelog leert das Protokoll
 *
 * Zwei Passwort-Stufen (Cloudflare Pages Secrets):
 *   INVENTORY_PASSWORD      – vollständiger Zugriff (Lesen + Verwalten/Schreiben)
 *   INVENTORY_READ_PASSWORD – nur Lesen (Protokoll ansehen)
 *
 *   Authorization: Bearer <passwort>
 *
 * Antwort an GET enthält den Header `x-auth-level: manage` bzw. `read`.
 * Löschen erfordert das Verwaltungs-Passwort.
 * Gespeichert im KV-Namespace INVENTORY unter dem Schlüssel "changelog".
 */

const LOG_KEY = 'changelog';
const MAX_LOG = 500;

async function getLog(env) {
  const raw = await env.INVENTORY.get(LOG_KEY);
  return raw ? JSON.parse(raw) : [];
}

async function saveLog(env, entries) {
  await env.INVENTORY.put(LOG_KEY, JSON.stringify(entries.slice(-MAX_LOG)));
}

async function clearLog(env) {
  await env.INVENTORY.delete(LOG_KEY);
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

  const headers = {
    'content-type': 'application/json; charset=utf-8',
    'x-auth-level': level,
  };

  if (request.method === 'GET') {
    const entries = await getLog(env);
    return new Response(JSON.stringify(entries), { headers });
  }

  // Schreibende Anfragen benötigen das Verwaltungs-Passwort
  if (level !== 'manage') {
    return new Response(JSON.stringify({ error: 'Nur Lesezugriff – Schreiben nicht erlaubt' }), {
      status: 403,
      headers,
    });
  }

  if (request.method === 'POST') {
    let body;
    try {
      body = await request.json();
    } catch (_) {
      return new Response(JSON.stringify({ error: 'Ungültiges JSON' }), {
        status: 400,
        headers,
      });
    }
    if (!Array.isArray(body)) body = [body];
    // Einträge normalisieren: ts ergänzen falls fehlt
    const now = new Date().toISOString();
    const normalized = body.map((e) => ({
      ts: e.ts || now,
      action: e.action || 'UNBEKANNT',
      id: e.id || '',
      kategorie: e.kategorie || '',
      name: e.name || '',
      menge: e.menge || '',
      details: e.details || '',
      lagerort: e.lagerort || '',
      changes: e.changes || null,
      source: e.source || 'ui',
    }));
    const existing = await getLog(env);
    await saveLog(env, [...existing, ...normalized]);
    return new Response(JSON.stringify({ ok: true, count: normalized.length }), { headers });
  }

  if (request.method === 'DELETE') {
    await clearLog(env);
    return new Response(JSON.stringify({ ok: true }), { headers });
  }

  return new Response(JSON.stringify({ error: 'Methode nicht erlaubt' }), {
    status: 405,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
};
