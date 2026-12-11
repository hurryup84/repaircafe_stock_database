#!/bin/sh
# Repair Café Moisburg – Lagerliste als JSON sichern.
#
# Ruft die Cloudflare-Pages-API (GET /api/inventory) auf und speichert
# das Ergebnis als JSON-Datei. Geschützt durch INVENTORY_PASSWORD.
#
# Umgebungsvariablen:
#   API_URL            Vollständige URL zum Endpunkt (Default: pages.dev-Produktion)
#   INVENTORY_PASSWORD Erforderlich – Passwort für die API (Bearer Token)
#   OUTPUT_DIR         Verzeichnis für die Backup-Datei (Default: /backup)
#   OUTPUT_FORMAT      Ausgabeformat: csv oder json (Default: csv)
#
# Beispiel (docker run):
#   docker run --rm \
#     -e INVENTORY_PASSWORD="dein-passwort" \
#     -v /nas/backups/moirep:/backup \
#     moirep-backup

set -eu

: "${INVENTORY_PASSWORD:?Fehler: INVENTORY_PASSWORD ist nicht gesetzt.}"

API_URL="${API_URL:-https://moisburg-repaircafe.pages.dev/api/inventory}"
OUTPUT_DIR="${OUTPUT_DIR:-/backup}"
OUTPUT_FORMAT="${OUTPUT_FORMAT:-csv}"
TIMESTAMP="$(date +%Y%m%d-%H%M%S)"

mkdir -p "$OUTPUT_DIR"

JSON_FILE="$(mktemp)"
trap 'rm -f "$JSON_FILE"' EXIT

echo ">> Lade Lagerliste von $API_URL …"

curl -fsS \
  --max-time 60 \
  -H "Authorization: Bearer ${INVENTORY_PASSWORD}" \
  "$API_URL" \
  -o "$JSON_FILE"

# Plausibilitätsprüfung: Datei nicht leer und beginnt mit [
if [ ! -s "$JSON_FILE" ]; then
  echo ">> Fehler: leere Antwort von der API." >&2
  exit 1
fi

FIRST_CHAR="$(head -c 1 "$JSON_FILE")"
if [ "$FIRST_CHAR" != "[" ]; then
  echo ">> Fehler: Antwort scheint kein JSON-Array zu sein (beginnt mit '$FIRST_CHAR')." >&2
  exit 1
fi

if [ "$OUTPUT_FORMAT" = "csv" ]; then
  OUTPUT_FILE="${OUTPUT_DIR}/inventory-${TIMESTAMP}.csv"
  jq -r '
    (["ID","Kategorie","Name","Menge","Details","Lagerort"]),
    (.[] | [.id, .kategorie, .name, .menge, .details, .lagerort])
    | @csv
  ' "$JSON_FILE" > "$OUTPUT_FILE"
  echo ">> CSV-Backup geschrieben: $OUTPUT_FILE"
else
  OUTPUT_FILE="${OUTPUT_DIR}/inventory-${TIMESTAMP}.json"
  cp "$JSON_FILE" "$OUTPUT_FILE"
  echo ">> JSON-Backup geschrieben: $OUTPUT_FILE"
fi
