// Avvia PhotoCraft con l'assistente BN Intelligente. Si chiude da solo insieme a PhotoCraft.
// Il collegamento vale solo per questa sessione: 127.0.0.1, porta e chiave casuali, file scambiati in una cartella temporanea.
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdirSync, mkdtempSync, writeFileSync, existsSync, rmSync, appendFileSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import path from 'node:path';
import { collega, creaAzioni, creaSeguito } from './ponte.mjs';
import { photoCraft, avviso as mostra, FLATPAK } from './sistema.mjs';
const qui = import.meta.dirname, LOG = path.join(qui, 'assistente.log');
const dorme = ms => new Promise(r => setTimeout(r, ms)), log = t => { try { appendFileSync(LOG, `${new Date().toLocaleString('it-IT')}  ${t}\n`); } catch {} console.log(t); };
const avviso = t => { log(t); mostra(t); };
writeFileSync(LOG, '');
const pcraft = photoCraft(path.dirname(qui)); if (!pcraft) { avviso('Non trovo PhotoCraft: installalo da https://getartcraft.com/apps/photocraft e ripeti l\'installazione.'); await dorme(1500); process.exit(1); }
const porta = await new Promise(r => { const s = createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
const provvisoria = pcraft.tipo === 'flatpak' ? path.join(homedir(), '.var/app', FLATPAK, 'cache') : tmpdir(); mkdirSync(provvisoria, { recursive: true });
const tmp = process.env.BN_PROVA || mkdtempSync(path.join(provvisoria, 'bn-photocraft-')), chiave = path.join(tmp, 'chiave'), scambio = mkdtempSync(path.join(tmp, 'scambio-')); // la chiave la crea PhotoCraft, leggibile solo da questo utente
for (const g of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(g, () => process.exit(0));
process.on('exit', () => { try { rmSync(tmp, { recursive: true, force: true }); } catch {} });
const app = spawn(pcraft.app[0], [...pcraft.app.slice(1), '--control', String(porta), '--control-token-file', chiave, '--automation-read-root', scambio, '--automation-write-root', scambio, ...process.argv.slice(2)], { stdio: process.env.BN_PROVA ? ['ignore', 'inherit', 'inherit'] : 'ignore' });
let pc, segui, aperto = true; app.on('exit', codice => { if (codice === 2) avviso('PhotoCraft non ha accettato il collegamento con l\'assistente. Aprilo dalla sua icona normale: gli stili funzionano con valori standard.'); aperto = false; pc?.chiudi(); setTimeout(() => process.exit(0), 300); }); app.on('error', e => { avviso('Non riesco ad avviare PhotoCraft: ' + e.message); });

if (process.env.BN_PROVA) { writeFileSync(path.join(tmp, 'porta'), String(porta)); writeFileSync(path.join(tmp, 'pid'), String(app.pid)); }
let azioni = false, ultimo = '', tentativi = 0;
while (aperto) {
  await dorme(pc ? 350 : 700);
  try {
    if (!pc?.vivo()) { pc = null; if (!existsSync(chiave)) throw new Error('avvio in corso'); pc = await collega(porta, chiave); segui = creaSeguito(pc, scambio, log); log('Collegato a PhotoCraft'); }
    if (!azioni) { const n = await creaAzioni(pc); if (n !== false) { azioni = true; log(`Pronto; azioni aggiunte: ${n}`); } }
    await segui(); tentativi = 0; ultimo = '';
  } catch (e) {
    if (!aperto) break;
    if (/modal dialog/i.test(e.message)) continue; // una finestra di PhotoCraft aspetta una risposta: si riprova dopo
    if (e.message !== ultimo) { ultimo = e.message; log('In attesa di PhotoCraft: ' + e.message.slice(0, 300)); }
    if (!azioni && ++tentativi === 60) avviso('Non riesco a collegarmi a PhotoCraft: i cursori non si impostano da soli, i profili usano valori standard.');
  }
}
