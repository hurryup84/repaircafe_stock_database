/* Konfiguration – Repair-Café-Inventar (generisch)
 *
 * Standardwerte für jeden Repair Café. Beim Laden wird /api/config
 * abgefragt; Werte aus wrangler.toml [vars] (Cloudflare Pages Environment
 * Variables) überschreiben die Defaults. Für einen neuen Repair Café muss
 * also kein Code geändert werden – nur wrangler.toml / die Environment
 * Variables.
 */

(function () {
  var DEFAULTS = {
    siteName: 'Repair Café',
    orgName: 'Euer Verein e.V.',
    orgFooter: 'Eine Initiative von „Euer Verein e.V.“',
    impressumUrl: 'impressum.html',    // eigene Impressum-Seite oder externe URL
    impressumTitle: 'Impressum',
    impressumLegalText: 'Angaben gemäß § 5 DDG',
    impressumContactName: '',
    impressumAddress: '',
    impressumEmail: '',
    siteDomain: '',          // z. B. repaircafe.pages.dev (für og:image); leer = relativer Pfad
    lang: 'de',
    filePrefix: 'repaircafe-lager',
    categories: ['Ersatzteil', 'Werkzeug', 'Verbrauchsmaterial'],
    // Corporate-Design-Farben (aus dem Logo). Überschreiben style.css Defaults.
    accentColor: '#7CA64C',        // Hauptfarbe (olivgrün)
    accentHoverColor: '#6a8a3d',   // Hover-Variante der Hauptfarbe
    accent2Color: '#4A90A4',       // Sekundärfarbe (teal)
    darkColor: '#5B6B7A',          // Dunkle Textfarbe
  };

  window.rcConfig = window.rcConfig || {};
  Object.assign(window.rcConfig, DEFAULTS);

  window.rcConfig.siteUrl = function (path) {
    path = path || '/';
    return this.siteDomain ? 'https://' + this.siteDomain + path : path;
  };

  window.rcConfig.ogImage = function () {
    return this.siteUrl('/logo.png');
  };

  window.rcConfig.applyPage = function (o) {
    var cfg = this;
    document.documentElement.lang = cfg.lang;
    if (o.title) document.title = o.title(cfg);
    var setMeta = function (kind, key, value) {
      var el = document.querySelector('meta[' + kind + '="' + key + '"]');
      if (el && value !== undefined) el.setAttribute('content', value);
    };
    if (o.description) setMeta('name', 'description', o.description(cfg));
    if (o.ogTitle) setMeta('property', 'og:title', o.ogTitle(cfg));
    if (o.ogDescription) setMeta('property', 'og:description', o.ogDescription(cfg));
    setMeta('property', 'og:image', cfg.ogImage ? cfg.ogImage() : '/logo.png');
    setMeta('property', 'og:image:alt', 'Logo ' + cfg.orgName);
    if (o.twitterTitle) setMeta('name', 'twitter:title', o.twitterTitle(cfg));
    setMeta('name', 'twitter:image', cfg.ogImage ? cfg.ogImage() : '/logo.png');
    [].forEach.call(document.querySelectorAll('img.logo-img'), function (img) {
      img.alt = 'Logo ' + cfg.orgName;
    });
    if (o.h1Login) {
      var el = document.querySelector('#login .app-header h1');
      if (el) el.textContent = o.h1Login(cfg);
    }
    if (o.h1App) {
      var el = document.querySelector('#app .app-header h1');
      if (!el) el = document.querySelector('.app-header h1');
      if (el) el.textContent = o.h1App(cfg);
    }
    var ft = document.querySelector('.footer-text');
    if (ft) ft.textContent = cfg.orgFooter;
    var fl = document.querySelector('.footer-link');
    if (fl) {
      fl.href = cfg.impressumUrl || '#';
      if (!cfg.impressumUrl) fl.style.display = 'none';
    }
    this.applyColors();
  };

  window.rcConfig.applyColors = function () {
    var cfg = this;
    var root = document.documentElement;
    if (cfg.accentColor) root.style.setProperty('--accent', cfg.accentColor);
    if (cfg.accentHoverColor) root.style.setProperty('--accent-hover', cfg.accentHoverColor);
    if (cfg.accent2Color) root.style.setProperty('--accent2', cfg.accent2Color);
    if (cfg.darkColor) root.style.setProperty('--dark', cfg.darkColor);
  };

  window.rcConfig.loadConfig = async function () {
    try {
      var res = await fetch('/api/config', { cache: 'no-store' });
      if (res.ok) {
        Object.assign(this, await res.json());
        this.applyColors();
      }
    } catch (e) {
      // Defaults bleiben gültig, wenn die API nicht erreichbar ist
    }
  };
})();
