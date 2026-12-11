# Inventory Backup (Docker)

Einmaliger Container-Backup für die Repair-Café-Moisburg-Lagerliste. Er lädt
den aktuellen Bestand über die Cloudflare-Pages-API (`GET /api/inventory`) und
schreibt ihn als zeitgestempelte JSON-Datei.

## Voraussetzungen

* Die Seite ist online unter `https://moisburg-repaircafe.pages.dev`.
* Das `INVENTORY_PASSWORD` ist bekannt (das gleiche, das du local in `.dev.vars`
  und in den Cloudflare Pages Environment Variables hinterlegt hast).

## 1. Image bauen

```bash
cd /Users/stefan/Documents/GitNAS/apps/moirep/backup
docker build -t moirep-backup .
```

## 2. Einmaliges Backup laufen lassen

Mounten Sie ein Host-Verzeichnis in `/backup`, damit die JSON-Datei auf dem NAS
bleibt (sonst ist sie mit dem Container weg):

```bash
docker run --rm \
  -e INVENTORY_PASSWORD="moirep2026" \
  -v /pfad/auf/nas/backups:/backup \
  moirep-backup
```

Beispiel-Ausgabe:

```
>> Lade Lagerliste von https://moisburg-repaircafe.pages.dev/api/inventory …
>> Backup geschrieben: /backup/inventory-20261211-143000.json
```

## 3. Regelmäßig auf dem NAS ausführen (Cron / Docker-Job)

Auf einer Synology: Systemsteuerung → Aufgabenplanung → Erstellen → Geplante Aufgabe → Benutzerdefiniertes Skript, z. B. täglich:

```bash
/usr/local/bin/docker run --rm \
  -e INVENTORY_PASSWORD="moirep2026" \
  -v /volume1/backup/moirep:/backup \
  moirep-backup
```

Auf TrueNAS: einen Docker-Container als "Cron-Job" mit gleichem `docker run` aufsetzen.

## Umgebungsvariablen

| Variable | Bedeutung | Default |
|---|---|---|
| `INVENTORY_PASSWORD` | API-Passwort (erforderlich) | – |
| `API_URL` | Vollständige API-URL | `https://moisburg-repaircafe.pages.dev/api/inventory` |
| `OUTPUT_DIR` | Zielverzeichnis im Container | `/backup` |

## Sicherheit

* Das Passwort landet **nicht** im Image — es wird per `-e` bei jedem Lauf übergeben.
* Mounten Sie `/backup` auf einen NAS-Ordner, den nur Sie lesen dürfen.
* Das Image enthält nur `alpine` + `curl` (keine unnötigen Pakete).

## Dateien

* `Dockerfile` — baut das minimale Backup-Image
* `backup.sh` — führt den Export durch und prüft das JSON-Ergebnis
* `README.md` — diese Datei
