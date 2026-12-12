# Repair Café Moisburg – Lagerliste

Ersatzteile & Werkzeug für das Repair Café in Moisburg. Eingabe, Suche und Bearbeitung erfolgen direkt über die Website – kein Google Drive und keine CSV mehr nötig.

## Was die Seite kann

- **Passwortgeschützter Zugriff**: erst nach Eingabe des Passworts sind die Daten sichtbar.
- **Live-Suche**: Suchen in allen Feldern gleichzeitig (Kategorie, Name, Details, Lagerort), Ergebnisse werden während des Tippens gefiltert.
- **Hinzufügen / Bearbeiten / Löschen**: Einträge werden direkt auf der Website erfasst und sofort gespeichert.
- **„Neu laden“**: lädt die Liste frisch vom Server (nützlich, wenn sie anderswo aktualisiert wurde).
- **Export / Import**: die ganze Liste als JSON-Datei sichern oder zurückspielen (z. B. als Backup).
- **PDF-Export**: Ersatzteile/Verbrauchsmaterial und Werkzeug als druckbare PDFs.

## Technik

- **Cloudflare Pages** (statische Website) + **Cloudflare Pages Function** als kleine API (`/api/inventory`)
- Daten liegen in einem **Cloudflare KV Namespace** (JSON). Kostenloses Tier reicht für ein Repair Café völlig aus.
- Deploy mit **wrangler**: `npx wrangler pages deploy .`

## Einrichtung (einmalig)

Im Projektordner ausführen:

```bash
# Abhängigkeiten installieren (enthält wrangler)
npm install

# Einmalig bei Cloudflare anmelden (öffnet den Browser)
npx wrangler login
```

### 1. KV-Namespace anlegen

```bash
npx wrangler kv namespace create "INVENTORY"
```

Daraufhin wird etwas wie folgt ausgegeben:

```
[[kv_namespaces]]
binding = "INVENTORY"
id = "<PRODUKTIONS-ID>"
preview_id = "<VORSCHAU-ID>"
```

Diesen Block in die Datei **`wrangler.toml`** kopieren und die Platzhalter `<KV_NAMESPACE_ID_PRODUKTION>` / `<KV_NAMESPACE_ID_VORSCHAU>` ersetzen.

### 2. Passwort setzen

In **`wrangler.toml`** unter `[vars]` steht ein Beispielpasswort (`INVENTORY_PASSWORD`). Bitte ändern!

Sicherer für die Produktion (überschreibt den Wert aus `wrangler.toml`):

```bash
npx wrangler secret put INVENTORY_PASSWORD
```

Der Wert wird in den Cloudflare Pages Environment Variables gespeichert und ist für die live-Seite maßgeblich. Für den lokalen Test gilt `.dev.vars` (wird nicht mit Git committet).

### 3. (Optional) Beispiel-Daten vorbefüllen

```bash
npx wrangler kv key put --binding=INVENTORY inventory '[{"id":"1","kategorie":"Ersatzteil","name":"Akkuschrauber","details":"18 V, 2 Ah","lagerort":"Regal A, Schublade 3","updated_at":"2026-12-10"}]'
```

## Lokal testen

```bash
npm run dev
```

Die Seite läuft unter `http://127.0.0.1:8788`. Das Passwort steht lokal in `.dev.vars`.

## Deploy auf Cloudflare Pages

```bash
npm run deploy
```

Beim ersten Mal wird das Pages-Projekt in deinem Cloudflare-Konto angelegt (Projektname wird abgefragt oder aus `wrangler.toml` übernommen: `moisburg-repaircafe`). Danach ist die Seite unter einer `*.pages.dev`-Adresse erreichbar und kann bei Bedarf auf eine eigene Domain gelegt werden.

## Dateien im Projekt

- `index.html`, `style.css`, `app.js` – die Website (einzeln öffnen, kein Build nötig)
- `manage.html`, `js/manage.js` – Verwaltung (CRUD, CSV/PDF-Export)
- `changelog.html` – Änderungsprotokoll
- `js/api.js` – gemeinsame API-Logik
- `functions/api/inventory.js` – die Passwort-geschützte API (liest/schreibt KV)
- `functions/api/changelog.js` – API für das Änderungsprotokoll
- `wrangler.toml` – Pages- und KV-Konfiguration
- `package.json` – Skripte `dev` und `deploy`
- `backup/` – Docker-Backup für die NAS (einmalig oder per Cron)


