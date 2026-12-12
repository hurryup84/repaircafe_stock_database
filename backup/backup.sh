#!/bin/sh
# Repair-Café-Inventar – Lagerliste sichern.
#
# Ruft die Cloudflare-Pages-API (GET /api/inventory) auf und speichert
# das Ergebnis als JSON- oder CSV-Datei. Geschützt durch INVENTORY_PASSWORD.
#
# Umgebungsvariablen:
#   API_URL            Erforderlich – volle URL zum Endpunkt,
#                      z. B. https://euer-repaircafe.pages.dev/api/inventory
#   INVENTORY_PASSWORD Erforderlich – Passwort für die API (Bearer Token)
#   OUTPUT_DIR         Verzeichnis für Backup + Log-Datei (Default: /backup)
#   OUTPUT_FORMAT      Ausgabeformat: csv oder json (Default: csv)
#
# Beispiel (docker run):
#   docker run --rm \
#     -e API_URL="https://euer-repaircafe.pages.dev/api/inventory" \
#     -e INVENTORY_PASSWORD="dein-passwort" \
#     -v /nas/backups/repaircafe:/backup \
#     repaircafe-backup

set -eu

: "${API_URL:?Fehler: API_URL ist nicht gesetzt.}"
: "${INVENTORY_PASSWORD:?Fehler: INVENTORY_PASSWORD ist nicht gesetzt.}"

OUTPUT_DIR="${OUTPUT_DIR:-/backup}"
OUTPUT_FORMAT="${OUTPUT_FORMAT:-csv}"
LOG_FILE="${OUTPUT_DIR}/backup.log"
TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
ISO_TS="$(date -u '+%Y-%m-%dT%H:%M:%SZ')"

mkdir -p "$OUTPUT_DIR"

log() {
  echo "[$ISO_TS] $1" | tee -a "$LOG_FILE" >/dev/null 2>&1 || echo "[$ISO_TS] $1"
}

JSON_FILE="$(mktemp)"
trap 'rm -f "$JSON_FILE"' EXIT

log "=== Backup gestartet (API: $API_URL, Format: $OUTPUT_FORMAT) ==="

echo ">> Lade Lagerliste von $API_URL …"

if curl -fsS \
  --max-time 60 \
  -H "Authorization: Bearer ${INVENTORY_PASSWORD}" \
  "$API_URL" \
  -o "$JSON_FILE"; then

  # Plausibilitätsprüfung: Datei nicht leer und beginnt mit [
  if [ ! -s "$JSON_FILE" ]; then
    log "FEHLER: leere Antwort von der API."
    exit 1
  fi

  FIRST_CHAR="$(head -c 1 "$JSON_FILE")"
  if [ "$FIRST_CHAR" != "[" ]; then
    log "FEHLER: Antwort scheint kein JSON-Array zu sein (beginnt mit '$FIRST_CHAR')."
    exit 1
  fi

  ITEM_COUNT="$(jq length "$JSON_FILE")"

  if [ "$OUTPUT_FORMAT" = "csv" ]; then
    OUTPUT_FILE="${OUTPUT_DIR}/inventory-${TIMESTAMP}.csv"
    jq -r '
      (["ID","Kategorie","Name","Menge","Details","Lagerort"]),
      (.[] | [.id, .kategorie, .name, .menge, .details, .lagerort])
      | @csv
    ' "$JSON_FILE" > "$OUTPUT_FILE"
    log "ERFOLG: CSV-Backup geschrieben ($ITEM_COUNT Einträge): $OUTPUT_FILE"
  else
    OUTPUT_FILE="${OUTPUT_DIR}/inventory-${TIMESTAMP}.json"
    cp "$JSON_FILE" "$OUTPUT_FILE"
    log "ERFOLG: JSON-Backup geschrieben ($ITEM_COUNT Einträge): $OUTPUT_FILE"
  fi

  log "=== Backup beendet ==="
else
  log "FEHLER: API-Aufruf fehlgeschlagen (curl Exit-Code: $?)."
  exit 1
fi
