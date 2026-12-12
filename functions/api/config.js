/* Öffentliche Konfiguration für das Frontend.
 *
 * Route: GET /api/config
 * Liefert ausschließlich nicht-geheime Werte aus wrangler.toml [vars]
 * (Cloudflare Pages Environment Variables). Geheimnisse wie
 * INVENTORY_PASSWORD werden hier niemals ausgeliefert.
 */

export const onRequest = async function (context) {
  var env = context.env;

  var cfg = {
    siteName: env.SITE_NAME || 'Repair Café',
    orgName: env.ORG_NAME || 'Euer Verein e.V.',
    orgFooter: env.ORG_FOOTER || 'Eine Initiative von „Euer Verein e.V.“',
    impressumUrl: env.IMPRESSUM_URL || 'impressum.html',
    impressumTitle: env.IMPRESSUM_TITLE || 'Impressum',
    impressumLegalText: env.IMPRESSUM_LEGAL_TEXT || 'Angaben gemäß § 5 DDG',
    impressumContactName: env.IMPRESSUM_CONTACT_NAME || '',
    impressumAddress: env.IMPRESSUM_ADDRESS || '',
    impressumEmail: env.IMPRESSUM_EMAIL || '',
    siteDomain: env.SITE_DOMAIN || '',
    lang: env.LANG || 'de',
    filePrefix: env.FILE_PREFIX || 'repaircafe-lager',
    // Corporate-Design-Farben (aus dem Logo)
    accentColor: env.ACCENT_COLOR || '#7CA64C',
    accentHoverColor: env.ACCENT_HOVER_COLOR || '#6a8a3d',
    accent2Color: env.ACCENT2_COLOR || '#4A90A4',
    darkColor: env.DARK_COLOR || '#5B6B7A',
  };

  return new Response(JSON.stringify(cfg), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=300',
    },
  });
};
