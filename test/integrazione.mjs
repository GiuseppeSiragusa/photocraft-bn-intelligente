// Tutto il percorso in un PhotoCraft vero, con preferenze temporanee: node test/integrazione.mjs [cartella assistente installata]
import assert from 'node:assert/strict'; import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, readdirSync, existsSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os'; import path from 'node:path';
import { collega, leggiPpm } from '../integrazione/ponte.mjs'; import { paesaggio } from './immagini.mjs';
const ass = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, '..')), z = ms => new Promise(r => setTimeout(r, ms)), ok = t => console.log('ok  ' + t);
const d = mkdtempSync(path.join(tmpdir(), 'bn-prova-')), t = path.join(d, 'sess'), plug = path.join(d, 'plug'), cfg = path.join(d, 'cfg'); for (const x of [t, plug, cfg]) mkdirSync(x);
copyFileSync(path.join(ass, 'plugin', 'bn-intelligente.wasm'), path.join(plug, 'bn-intelligente.wasm'));
writeFileSync(path.join(cfg, 'config.toml'), `schema_version = 3\n\n[plugIns]\nadditionalPluginsFolder = '${plug}'\nuseAdditionalPluginsFolder = true\n`);
const fino = async (cosa, f, sec = 20) => { let u; for (let i = 0; i < sec * 5; i++) { try { u = await f(); if (u) return u; } catch (e) { u = e.message; } await z(200); } throw new Error('tempo scaduto: ' + cosa + ' ' + JSON.stringify(u)); };
const h = spawn(process.execPath, [path.join(ass, 'integrazione', 'avvia.mjs')], { env: { ...process.env, PHOTOCRAFT_CONFIG_DIR: cfg, BN_PROVA: t }, stdio: ['ignore', 'pipe', 'inherit'] });
let registro = '', finito = false; h.stdout.on('data', x => { registro += x; process.stdout.write('    ' + x); }); h.on('exit', () => { finito = true; });
let pc;
try {
  await fino('avvio', () => { if (finito) throw new Error('assistente terminato'); return registro.includes('Collegato'); }, 60); ok('PhotoCraft avviato e assistente collegato');
  pc = await collega(+readFileSync(path.join(t, 'porta')), path.join(t, 'chiave'));
  const finestra = async () => (await pc.chiama('ui.inspect')).dialogs.at(-1);
  // Avvisi iniziali di PhotoCraft (per esempio scheda grafica software): si chiudono come farebbe l'utente.
  await fino('azioni pronte', async () => { const a = await finestra(); if (a) { console.log('    avviso iniziale: ' + JSON.stringify(a).slice(0, 300)); await pc.chiama('ui.dialog.cancel', { dialog: a.id }); } return registro.includes('Pronto;'); }, 30);
  const sc = path.join(t, readdirSync(t).find(x => x.startsWith('scambio-'))); writeFileSync(path.join(sc, 'a.ppm'), paesaggio);
  const imposta = (g, field, value) => pc.chiama('ui.dialog.set', { dialog: g.id, field, value });
  const apri = async () => { await pc.chiama('ui.menu.invoke', { id: 'plugin.filter.it.bnintelligente.filtro' }); return fino('finestra', finestra); };
  await pc.chiama('app.open', { path: 'a.ppm' }); await z(1000);
  let g = await apri(); const visti = new Set(); await z(900);
  for (const s of ['ritratto classico', 'ritratto drammatico', 'ritratto luminoso', 'paesaggio', 'notte', 'architettura']) {
    const prima = registro.length; await imposta(g, 'consiglio', s); await fino('cursori ' + s, () => registro.slice(prima).includes(`Finestra del filtro, ${s}:`)); const f = (await finestra()).fields;
    visti.add(['rossi', 'gialli', 'blu', 'ombre', 'mezzitoni', 'luci', 'contrasto'].map(k => f[k]).join()); }
  assert.equal(visti.size, 6); ok('sei profili, sei serie di cursori diverse');
  if (process.env.BN_FOTO) writeFileSync(process.env.BN_FOTO, JSON.stringify(await pc.chiama('ui.screenshot', { path: 'finestra.png' }).catch(e => e.message)).slice(0, 300)), existsSync(path.join(sc, 'finestra.png')) && copyFileSync(path.join(sc, 'finestra.png'), process.env.BN_FOTO + '.png');
  await imposta(g, 'ombre', -33); await imposta(g, 'grana', 7); await z(1500); g = await finestra(); assert.deepEqual([g.fields.ombre, g.fields.grana], [-33, 7]); ok('i ritocchi a mano restano');
  await pc.chiama('ui.dialog.confirm', { dialog: g.id }); await fino('conferma', async () => !(await finestra()) && (await pc.cmd('document.inspect')).history.length === 2);
  await pc.chiama('app.save', { path: 'o.ppm', documentSave: false }); const o = leggiPpm(readFileSync(path.join(sc, 'o.ppm'))); for (let i = 0; i < o.length; i += 4) assert(o[i] === o[i + 1] && o[i] === o[i + 2]); ok('la foto è in bianco e nero');
  await pc.cmd('history.undo'); await z(600);
  await pc.cmd('actions.play', { action: 'BN ritratto drammatico', set: 'BN Intelligente' });
  const l = await fino('azione', async () => { const l = (await pc.cmd('document.inspect')).layers[0]; return l.smartFilters?.[0]?.params.params.consiglio && /^BN · /.test(l.name) && l; }); assert.equal(l.name, 'BN · Ritratto drammatico'); ok('azione: filtro avanzato con valori calcolati');
} catch (e) {
  console.log('ERRORE ' + e.stack); try { console.log(readFileSync(path.join(cfg, 'logs', 'photocraft.log'), 'utf8').split('\n').filter(l => !l.includes('app catalog')).slice(-25).join('\n')); } catch {} process.exitCode = 1;
} finally {
  pc?.chiudi(); if (!finito) { const pid = existsSync(path.join(t, 'pid')) && +readFileSync(path.join(t, 'pid')); if (pid) process.kill(pid); await fino('chiusura assistente', () => finito, 10).catch(() => h.kill()); }
  await z(500); try { rmSync(d, { recursive: true, force: true, maxRetries: 5 }); } catch {}
}
if (!process.exitCode) ok('assistente chiuso insieme a PhotoCraft'); process.exit();
