/* Repair Café Moisburg – Änderungsprotokoll API.
 *
 * GET  /api/changelog   gibt das Protokoll als JSON-Array zurück
 * DELETE /api/changelog leert das Protokoll
 *
 * Geschützt durch INVENTORY_PASSWORD (Bearer).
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

export const onRequest = async (context) => {
  const { request, env } = context;

  const expected = env.INVENTORY_PASSWORD;
  const auth = request.headers.get('authorization') || '';
  const provided = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';

  if (!expected || provided !== expected) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'content-type': 'application/json; charset=utf-8' },
    });
  }

  if (request.method === 'GET') {
    const entries = await getLog(env);
    return new Response(JSON.stringify(entries), {
      headers: { 'content-type': 'application/json; charset=utf-8' },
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
    return new Response(JSON.stringify({ ok: true, count: normalized.length }), {
      headers: { 'content-type': 'application/json; charset=utf-8' },
    });
  }

  if (request.method === 'DELETE') {
    await clearLog(env);
    return new Response(JSON.stringify({ ok: true }), {
      headers: { 'content-type': 'application/json; charset=utf-8' },
    });
  }

  return new Response(JSON.stringify({ error: 'Methode nicht erlaubt' }), {
    status: 405,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
};
