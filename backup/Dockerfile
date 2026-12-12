# Repair-Café-Inventar – Inventory Backup Container
# Läuft einmalig (ein "Job") und schreibt den Lagerbestand als JSON- oder CSV-Datei.
# Ideal für NAS (Synology, TrueNAS, …) als regelmäßiges Docker-Job / Cron.

FROM alpine:3.20

RUN apk add --no-cache curl ca-certificates jq

COPY backup.sh /usr/local/bin/backup.sh
RUN chmod +x /usr/local/bin/backup.sh

# Zielverzeichnis für die Backup-Datei (vom Host gemountet)
VOLUME /backup

ENTRYPOINT ["/usr/local/bin/backup.sh"]
