/* Repair Café Moisburg – kleine API für die Lagerliste.
 *
 * GET  /api/inventory   gibt das Inventar als JSON zurück
 * POST /api/inventory   speichert das komplette Inventar (JSON-Array) im KV-Namespace
 *
 * Beide Endpunkte sind durch INVENTORY_PASSWORD geschützt:
 *   Authorization: Bearer <passwort>
 */

const VALID_KAT = ['Ersatzteil', 'Werkzeug', 'Verbrauchsmaterial'];
const MAX = { name: 100, details: 500, lagerort: 100, menge: 20 };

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
  if (item.menge && String(item.menge).length > MAX.menge) {
    return 'Menge zu lang an Position ' + idx;
  }
  return null;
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

  // CSRF-Schutz für schreibende Anfragen
  if (request.method === 'POST') {
    const csrf = request.headers.get('x-csrf-token') || '';
    if (!csrf) {
      return new Response(JSON.stringify({ error: 'CSRF-Token fehlt' }), {
        status: 403,
        headers: { 'content-type': 'application/json; charset=utf-8' },
      });
    }
  }

  if (request.method === 'GET') {
    const raw = await env.INVENTORY.get('inventory');
    const data = raw ? JSON.parse(raw) : [];
    return new Response(JSON.stringify(data), {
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
    await env.INVENTORY.put('inventory', JSON.stringify(body));
    return new Response(JSON.stringify({ ok: true, count: body.length }), {
      headers: { 'content-type': 'application/json; charset=utf-8' },
    });
  }

  return new Response(JSON.stringify({ error: 'Methode nicht erlaubt' }), {
    status: 405,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
};
