# Inventory Backup (Docker)

Einmaliger Container-Backup für die Repair-Café-Lagerliste. Er lädt
den aktuellen Bestand über die Cloudflare-Pages-API (`GET /api/inventory`)
und schreibt ihn als zeitgestempelte JSON- oder CSV-Datei.

## Voraussetzungen

* Die Repair-Café-Website ist online, z. B. unter `https://euer-repaircafe.pages.dev`.
* Die Umgebungsvariable `API_URL` zeigt auf den Endpunkt, z. B.
  `https://euer-repaircafe.pages.dev/api/inventory`.
* Das `INVENTORY_PASSWORD` ist bekannt (das gleiche, das ihr in den
  Cloudflare Pages Environment Variables bzw. lokal in `.dev.vars` hinterlegt habt).

## 1. Image bauen

```bash
cd /pfad/zum/repo/backup
docker build -t repaircafe-backup .
```

## 2. Einmaliges Backup laufen lassen

Mounten Sie ein Host-Verzeichnis in `/backup`, damit die Datei auf dem NAS
bleibt (sonst ist sie mit dem Container weg):

```bash
docker run --rm \
  -e API_URL="https://euer-repaircafe.pages.dev/api/inventory" \
  -e INVENTORY_PASSWORD="dein-passwort" \
  -v /pfad/auf/nas/backups:/backup \
  repaircafe-backup
```

Beispiel-Ausgabe:

```
>> Lade Lagerliste von https://euer-repaircafe.pages.dev/api/inventory …
ERFOLG: CSV-Backup geschrieben (42 Einträge): /backup/inventory-20261211-143000.csv
```

## 3. Regelmäßig auf dem NAS ausführen (Cron / Docker-Job)

Auf einer Synology: Systemsteuerung → Aufgabenplanung → Erstellen → Geplante Aufgabe → Benutzerdefiniertes Skript, z. B. täglich:

```bash
/usr/local/bin/docker run --rm \
  -e API_URL="https://euer-repaircafe.pages.dev/api/inventory" \
  -e INVENTORY_PASSWORD="dein-passwort" \
  -v /volume1/backup/repaircafe:/backup \
  repaircafe-backup
```

## Umgebungsvariablen

| Variable | Bedeutung | Default |
|---|---|---|
| `API_URL` | Vollständige API-URL (erforderlich) | – |
| `INVENTORY_PASSWORD` | API-Passwort (erforderlich) | – |
| `OUTPUT_DIR` | Zielverzeichnis im Container | `/backup` |
| `OUTPUT_FORMAT` | Ausgabeformat: `csv` oder `json` | `csv` |

## Logging

Jeder Backup-Lauf schreibt ein Zeitstempel-Log nach `/backup/backup.log` (im gemounteten NAS-Ordner):

```
[2026-12-11T14:30:00Z] === Backup gestartet (API: https://euer-repaircafe.pages.dev/api/inventory, Format: csv) ===
[2026-12-11T14:30:02Z] ERFOLG: CSV-Backup geschrieben (42 Einträge): /backup/inventory-20261211-143000.csv
[2026-12-11T14:30:02Z] === Backup beendet ===
```

## Sicherheit

* Das Passwort landet **nicht** im Image — es wird per `-e` bei jedem Lauf übergeben.
* Mounten Sie `/backup` auf einen NAS-Ordner, den nur Sie lesen dürfen.
* Das Image enthält nur `alpine` + `curl` + `jq` (keine unnötigen Pakete).

## Dateien

* `Dockerfile` — baut das minimale Backup-Image
* `backup.sh` — führt den Export durch und prüft das JSON-Ergebnis
* `README.md` — diese Datei
