# Repair-Café-Inventar – Lagerliste

Dieses Repo richtet sich an Betreiber von Repair Cafés. Es ermöglicht, Ersatzteile und Werkzeuge zu katalogisieren und kann in einen kostenlosen Cloudflare Pages Account gehostet werden.

Ich bin gerne bei der Erstellung behilflich – schreibt mich unter support.moidev@proton.me an.

## Was die Seite kann

- **Zwei Zugriffsstufen**: „Lesen“-Passwort öffnet nur die Liste; ein zweites „Verwalten“-Passwort erlaubt zusätzlich Bearbeiten, Löschen, Import/Export und PDF. Beide Passwörter sind optional – wenn nur eines gesetzt ist, gilt es für alles (wie bisher).
- **Live-Suche**: Suchen in allen Feldern gleichzeitig (Kategorie, Name, Details, Lagerort), Ergebnisse werden während des Tippens gefiltert.
- **Hinzufügen / Bearbeiten / Löschen**: Einträge werden direkt auf der Website erfasst und sofort gespeichert.
- **Export / Import**: die ganze Liste als CSV oder JSON sichern oder zurückspielen. Beim CSV-Import werden die Spalten über ihre Kopfzeile erkannt – die Reihenfolge ist egal, es müssen nur `Kategorie`, `Name` und `Lagerort` vorhanden sein (`ID`, `Menge`, `Details`, `Preis` und `Lagerort Details` sind optional).
- **PDF-Export**: Ersatzteile/Verbrauchsmaterial und Werkzeug als druckbare PDFs (mit eurem Logo und Vereinsnamen).
- **Änderungsprotokoll**: wer hat wann was geändert (im Cloudflare KV gespeichert).

## Technik

- **Cloudflare Pages** (statische Website) + **Cloudflare Pages Functions** als kleine API (`/api/inventory`, `/api/changelog`, `/api/config`)
- Daten liegen in einem **Cloudflare KV Namespace** (JSON). Das kostenlose Tier reicht für einen Repair Café völlig aus.
- Deploy mit **wrangler**: `npx wrangler pages deploy .`

## Konfiguration (einfacher als es hier aussieht)

Alle für euren Repair Café spezifischen Werte stehen in **`wrangler.toml`** unter `[vars]` (bzw. als Cloudflare Pages Environment Variables):

| Variable | Bedeutung | Beispiel |
|---|---|---|
| `SITE_NAME` | Name, der im Titel und in der Kopfzeile angezeigt wird | "Repair Café Neustadt" |
| `ORG_NAME` | Name des Vereins / Trägers | "Repair-Café Neustadt e.V." |
| `ORG_FOOTER` | Text im Footer | "Eine Initiative von „Repair-Café Neustadt e.V.“" |
| `IMPRESSUM_URL` | Link hinter „Impressum“ im Footer („impressum.html“ = eigene Seite, oder externe URL) | "impressum.html" |
| `IMPRESSUM_TITLE` | Überschrift der Impressum-Seite | "Impressum" |
| `IMPRESSUM_LEGAL_TEXT` | Gesetzestext vor der Geltung („Angaben gemäß § 5 DDG“) | "Angaben gemäß § 5 DDG" |
| `IMPRESSUM_CONTACT_NAME` | Name des Ansprechpartners | "Your Name" |
| `IMPRESSUM_ADDRESS` | Adresse (Zeilenumbrüche mit `\n`) | "Your Address" |
| `IMPRESSUM_EMAIL` | E-Mail-Adresse | "your mail" |
| `SITE_DOMAIN` | Eure Pages-Domain für Social-Media-Vorschaubilder (z. B. `repaircafe-neustadt.pages.dev`); leer = relativer Pfad | |
| `LANG` | Seiten-Sprache (`lang`-Attribut) | "de" |
| `FILE_PREFIX` | Dateiname-Präfix für CSV/PDF-Exporte | "repaircafe-neustadt-lager" |
| `ACCENT_COLOR` | Hauptfarbe (aus dem Logo, CSS `--accent`) | "#7CA64C" |
| `ACCENT_HOVER_COLOR` | Hover-Variante der Hauptfarbe (CSS `--accent-hover`) | "#6a8a3d" |
| `ACCENT2_COLOR` | Sekundärfarbe (aus dem Logo, CSS `--accent2`) | "#4A90A4" |
| `DARK_COLOR` | Dunkle Textfarbe (aus dem Logo, CSS `--dark`) | "#5B6B7A" |

**Passwörter (nicht in `wrangler.toml`!):**
- `INVENTORY_PASSWORD` – vollständiger Zugriff (Lesen + Verwalten/Schreiben)
- `INVENTORY_READ_PASSWORD` – nur Lesen der Liste (optional)

Produktion: als Cloudflare Pages Secrets setzen —
```bash
npx wrangler pages secret put INVENTORY_PASSWORD
npx wrangler pages secret put INVENTORY_READ_PASSWORD
```
Lokal: in `.dev.vars` eintragen (wird nicht mit Git committet).

Lokal gilt `.dev.vars` (wird nicht mit Git committet).

## Einrichtung (einmalig)

Im Projektordner ausführen:

```bash
npm install
npx wrangler login
```

### 1. KV-Namespace anlegen

```bash
npx wrangler kv namespace create "INVENTORY"
```

Die ausgegebenen IDs in **`wrangler.toml`** unter `[[kv_namespaces]]` eintragen (Platzhalter ersetzen).

### 2. Passwort setzen

Die Passwörter werden **nicht** in `wrangler.toml` gespeichert.
- Produktion:
  ```bash
  npx wrangler pages secret put INVENTORY_PASSWORD
  npx wrangler pages secret put INVENTORY_READ_PASSWORD   # optional, nur Lesen
  ```
- Lokal: `.dev.vars` (wird nicht mit Git committet)

Wenn nur `INVENTORY_PASSWORD` gesetzt ist, funktioniert alles wie bisher (ein Passwort für Lesen und Verwalten).


## Für euren Repair Café anpassen

1. **Name & Verein**: `SITE_NAME`, `ORG_NAME`, `ORG_FOOTER` in `wrangler.toml` (oder als Environment Variables bei Cloudflare Pages).
2. **Impressum**: `IMPRESSUM_URL` setzen; leer lassen, um den Impressum-Link im Footer auszublenden.
3. **Logo**: `logo.template.png` nach `logo.png` kopieren und durch euer eigenes Café-Logo ersetzen (einzelner Ort für HTML, Favicon, og:image und PDF).
4. **Farben**: `ACCENT_COLOR`, `ACCENT2_COLOR`, `DARK_COLOR` (und `ACCENT_HOVER_COLOR`) in `wrangler.toml` an euer Logo anpassen. Werden als CSS-Variablen (`--accent`, `--accent2`, `--dark`) angewendet und überschreiben die Standardfarben in `style.css`.
5. **Domain**: `SITE_DOMAIN` auf eure `*.pages.dev`-Adresse oder eigene Domain setzen.
6. **Sprache**: `LANG` (Standard `de`) und die deutschen Texte in den HTML-Dateien bei Bedarf übersetzen.
7. **Kategorien**: Standard ist Ersatzteil / Werkzeug / Verbrauchsmaterial. Anpassung in `js/manage.js` (`VALID_KAT`, `catToCode`/`catToName`, Tabs in `manage.html`) und `functions/api/inventory.js` (`VALID_KAT`).
8. **Export-Dateinamen**: `FILE_PREFIX` in `wrangler.toml`.

## Lokal testen

```bash
npm run dev
```

Die Seite läuft unter `http://127.0.0.1:8788`. Das Passwort steht lokal in `.dev.vars`.

## Deploy auf Cloudflare Pages

```bash
npm run deploy
```

Beim ersten Mal wird das Pages-Projekt in eurem Cloudflare-Konto angelegt (Projektname aus `name` in `wrangler.toml`). Danach ist die Seite unter einer `*.pages.dev`-Adresse erreichbar und kann bei Bedarf auf eine eigene Domain gelegt werden.

## Dateien im Projekt

- `index.html` – Lagerliste (Login + Suche)
- `manage.html`, `js/manage.js` – Verwaltung (CRUD, CSV/PDF-Export)
- `changelog.html` – Änderungsprotokoll
- `impressum.html` – Impressum (gleiches Layout wie Verwaltung, Inhalte aus `wrangler.toml` `[vars]`)
- `js/api.js` – gemeinsame API-Logik
- `js/config.js` – Konfiguration (Defaultwerte, lädt `/api/config`)
- `functions/api/inventory.js` – passwortgeschützte API (liest/schreibt KV)
- `functions/api/changelog.js` – API für das Änderungsprotokoll
- `functions/api/config.js` – liefert öffentliche Konfiguration ans Frontend
- `wrangler.toml` – Pages- und KV-Konfiguration inkl. `[vars]`
- `package.json` – Skripte `dev` und `deploy`
- `style.css` – Styles (Farben aus eurem Logo anpassbar)
- `logo.png` – euer Repair-Café-Logo (ersetzen!)
- `backup/` – Docker-Backup für die NAS (einmalig oder per Cron)

## Backup (NAS)

Im Ordner `backup/` befindet sich ein minimales Docker-Image (`alpine` + `curl` + `jq`),
das die Lagerliste per API herunterlädt und als zeitgestempelte Datei sichert.
Siehe `backup/README.md`.

## ⚠️ Gefahrenzone

> ⚠️ **Achtung:** Löscht den gesamten Lagerbestand unwiderruflich.
> Es gibt **keine Weboberfläche** dafür – absichtlich, damit niemand aus Versehen
> die Liste löscht. Der Befehl läuft nur über die Kommandozeile und liest die
> KV-Namespace-ID live aus `wrangler.toml`.

### Komplett zurücksetzen: Lagerbestand löschen (`npm run wipe`)

Löscht den gesamten Lagerbestand (der Schlüssel `inventory` im KV-Namespace).
Vor dem Löschen wird automatisch ein Backup erstellt:

```bash
# Einmalig anmelden (falls noch nicht geschehen)
npx wrangler login

# Backup erstellen + Lagerbestand löschen (irreversibel!, fragt vorher zur Bestätigung)
npm run wipe
```

`npm run wipe` tut Folgendes:
1. Liest die KV-Namespace-ID live aus `wrangler.toml` (Block `[[kv_namespaces]]` mit `binding = "INVENTORY"`).
2. Fragt einmal zur Bestätigung ab („Tipp „ja" zum Bestätigen“).
3. Erstellt ein Backup als `inventory-backup-YYYY-MM-DD.json` im Projektordner.
4. Löscht den Schlüssel `inventory` aus dem KV-Namespace.

**Was passiert danach?**
- Die Lagerliste ist leer. Beim nächsten Laden der Webseite wird eine leere Liste angezeigt.
- Das **Änderungsprotokoll (changelog)** bleibt erhalten. Wer auch das löschen will:
  ```bash
  npx wrangler kv key delete changelog --namespace-id=<ID aus wrangler.toml>
  ```
- Nach dem Löschen die Webseite neu laden, damit das Frontend die leere Liste übernimmt.

Dieser Befehl betrifft nur die **Produktion** im Cloudflare KV. Lokale Entwicklung mit `wrangler pages dev` nutzt einen separaten Zustand unter `.wrangler/` und wird davon nicht beeinflusst.
