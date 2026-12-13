#!/usr/bin/env node
/* Repair Café – Lagerbestand unwiderruflich löschen (CLI, gefährlich).
 *
 * Liest die KV-Namespace-ID live aus wrangler.toml, fragt einmal zur
 * Bestätigung ab, legt ein Backup an und löscht dann den Schlüssel
 * `inventory` aus dem KV-Namespace.
 *
 * Aufruf: npm run wipe
 */

import fs from 'node:fs';
import { execSync } from 'node:child_process';
import readline from 'node:readline';

const WRANGLER_TOML = 'wrangler.toml';
const KV_KEY = 'inventory';
const BACKUP_PREFIX = 'inventory-backup-';

function readNamespaceId() {
  const toml = fs.readFileSync(WRANGLER_TOML, 'utf8');

  // Einfacher TOML-Parser: den Block [[kv_namespaces]] mit binding = "INVENTORY"
  // suchen und darin die id auslesen.
  const blocks = toml.split(/^\s*\[\[kv_namespaces\]\]\s*$/m);
  for (const block of blocks) {
    const bindingMatch = block.match(/^\s*binding\s*=\s*"([^"]+)"\s*$/m);
    if (!bindingMatch || bindingMatch[1] !== 'INVENTORY') continue;

    const idMatch = block.match(/^\s*id\s*=\s*"([^"]+)"\s*$/m);
    if (idMatch) return idMatch[1];
  }

  throw new Error(
    'KV-Namespace "INVENTORY" nicht in wrangler.toml gefunden. ' +
    'Prüfe, ob [[kv_namespaces]] mit binding = "INVENTORY" und einer id eingetragen ist.'
  );
}

function askConfirmation(namespaceId) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(
      `\n⚠️  GEFAHR: Dies löscht den gesamten Lagerbestand unwiderruflich aus ` +
      `dem KV-Namespace "${namespaceId}".\n   Ein Backup wird vorher als ` +
      `inventory-backup-YYYY-MM-DD.json erstellt.\n   Tipp "ja" zum Bestätigen: `,
      (answer) => {
        rl.close();
        resolve(answer.trim().toLowerCase() === 'ja');
      }
    );
  });
}

async function main() {
  const namespaceId = readNamespaceId();
  console.log(`KV-Namespace-ID aus wrangler.toml: ${namespaceId}`);

  const confirmed = await askConfirmation(namespaceId);
  if (!confirmed) {
    console.log('Abgebrochen. Nichts gelöscht.');
    process.exit(0);
  }

  const today = new Date().toISOString().slice(0, 10);
  const backupFile = `${BACKUP_PREFIX}${today}.json`;

  console.log(`\n[1/2] Backup erstellen: ${backupFile}`);
  try {
    execSync(
      `npx wrangler kv key get ${KV_KEY} --namespace-id=${namespaceId} > "${backupFile}"`,
      { stdio: 'inherit' }
    );
  } catch (err) {
    console.error(
      '\nFehler beim Erstellen des Backups. Abbruch, um Datenverlust zu vermeiden.'
    );
    process.exit(1);
  }

  console.log(`\n[2/2] Schlüssel "${KV_KEY}" aus KV löschen …`);
  execSync(
    `npx wrangler kv key delete ${KV_KEY} --namespace-id=${namespaceId}`,
    { stdio: 'inherit' }
  );

  console.log(
    `\n✓ Fertig. Backup: ${backupFile}. Lagerbestand aus KV-Namespace gelöscht.`
  );
}

main().catch((err) => {
  console.error('\nFehler:', err.message);
  process.exit(1);
});
