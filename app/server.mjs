// Server locale di BN Intelligente: fa da ponte tra la pagina e photocraft-cli. Ascolta solo su 127.0.0.1.
import http from 'node:http';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { promises as fs, mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { photoCraft, apriPagina } from '../integrazione/sistema.mjs';
const run = promisify(execFile), qui = path.dirname(fileURLToPath(import.meta.url)), base = path.dirname(qui);
const PC = photoCraft(base); if (!PC || PC.tipo === 'flatpak') { console.error(PC ? 'La pagina non funziona con PhotoCraft Flatpak: usa il filtro dentro PhotoCraft.' : 'Non trovo PhotoCraft.'); process.exit(1); }
const WASM = path.join(base, 'plugin', 'bn-intelligente.wasm'), OUT = path.join(base, 'risultati'), PORTA = +process.env.PORT || 4178;
const tmp = mkdtempSync(path.join(tmpdir(), 'bn-intelligente-')), foto = new Map(); let prog = 0;
const spec = JSON.parse(await fs.readFile(path.join(base, 'plugin', 'manifest.json'), 'utf8'));
process.on('exit', () => rmSync(tmp, { recursive: true, force: true }));
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => process.exit(0));

async function cli(args) {
  try { return (await run(PC.cli[0], [...PC.cli.slice(1), ...args], { maxBuffer: 64e6, windowsHide: true, timeout: 180000 })).stdout; }
  catch (e) { throw new Error((e.stderr || e.message).trim().split('\n')[0]); }
}
const passi = l => l.flatMap(([c, p]) => ['--cmd', c, '--params', JSON.stringify(p ?? {})]);
async function corpo(req, max) { const a = []; let n = 0; for await (const c of req) { n += c.length; if (n > max) throw new Error('File troppo grande'); a.push(c); } return Buffer.concat(a); }

async function carica(nome, dati) {
  const ext = path.extname(nome).toLowerCase(); if (!/^\.[a-z0-9]{2,6}$/.test(ext)) throw new Error('Tipo di file non riconosciuto');
  const id = String(++prog), file = path.join(tmp, id + ext); await fs.writeFile(file, dati);
  const info = JSON.parse(await cli(['info', file])), w = info.width ?? info.size?.width, h = info.height ?? info.size?.height;
  const k = Math.min(1, 1400 / Math.max(w, h)), ant = path.join(tmp, id + '-anteprima.jpg');
  const r = await cli(['run', file, ...passi([['file.fileInfo'], ['layer.flattenImage'], ...(k < 1 ? [['image.imageSize', { width: Math.round(w * k), height: Math.round(h * k) }]] : [])]), '--out', ant, '--quality', '95']);
  const fi = r.split('\n').filter(l => l.startsWith('{')).map(l => JSON.parse(l)).find(x => x.command === 'file.fileInfo');
  foto.set(id, { file, ant, rgb: ['Rgb', 'Grayscale'].includes(info.mode), nome: path.basename(nome, path.extname(nome)).replace(/[^\p{L}\p{N} ._-]/gu, '_').slice(0, 80) || 'foto' });
  return { id, larghezza: w, altezza: h, camera: fi?.result?.camera ?? {} };
}
async function salva({ id, valori, formato }) {
  const f = foto.get(String(id)); if (!f) throw new Error('Foto non trovata: ricaricala');
  if (!['jpg', 'tif', 'pcraft'].includes(formato)) throw new Error('Formato non valido');
  const p = {}; for (const [k, s] of Object.entries(spec.params)) { if (s.type !== 'number') continue; const v = Math.round(Number(valori?.[k] ?? s.default)); if (!Number.isFinite(v)) throw new Error('Valore non valido: ' + k); p[k] = Math.min(s.max, Math.max(s.min, v)); }
  await fs.mkdir(OUT, { recursive: true });
  let dest, i = 1; do dest = path.join(OUT, `${f.nome}-bn${i > 1 ? '-' + i : ''}.${formato}`); while (i++ && existsSync(dest));
  await cli(['run', f.file, ...passi([['plugin.install', { path: WASM }], ['layer.flattenImage'], ...(f.rgb ? [] : [['image.mode.rgb']]), ...(formato === 'pcraft' ? [['layer.smartObjects.convertToSmartObject']] : []), ['plugin.run', { id: spec.id, params: p }]]), '--out', dest, ...(formato === 'jpg' ? ['--quality', '95'] : [])]);
  return { file: path.basename(dest), cartella: OUT };
}
const STATICI = { '/': ['app/index.html', 'text/html; charset=utf-8'], '/analisi.mjs': ['app/analisi.mjs', 'text/javascript'], '/motore.mjs': ['app/motore.mjs', 'text/javascript'], '/filtro.wasm': ['plugin/bn-intelligente.wasm', 'application/wasm'] };
http.createServer(async (req, res) => {
  const manda = (c, t, b) => { res.writeHead(c, { 'content-type': t, 'cache-control': 'no-store' }); res.end(b); };
  try {
    // Solo questa pagina: niente richieste da altri siti o nomi host.
    if (![`127.0.0.1:${PORTA}`, `localhost:${PORTA}`].includes(req.headers.host)) return manda(403, 'text/plain', 'no');
    const u = new URL(req.url, 'http://' + req.headers.host);
    if (req.method === 'POST') {
      if (req.headers.origin !== 'http://' + req.headers.host) return manda(403, 'text/plain', 'no');
      let r;
      if (u.pathname === '/foto') r = await carica(decodeURIComponent(req.headers['x-nome'] ?? 'foto.jpg'), await corpo(req, 400e6));
      else if (u.pathname === '/salva') r = await salva(JSON.parse(await corpo(req, 1e5)));
      else if (u.pathname === '/apri') {
        const n = path.basename(JSON.parse(await corpo(req, 1e5)).file), p = path.join(OUT, n); if (!existsSync(p)) throw new Error('File non trovato');
        spawn(PC.app[0], [...PC.app.slice(1), p], { detached: true, stdio: 'ignore' }).on('error', () => {}).unref(); r = { ok: true };
      } else return manda(404, 'text/plain', 'no');
      return manda(200, 'application/json', JSON.stringify(r));
    }
    if (u.pathname in STATICI) { const [f, t] = STATICI[u.pathname]; return manda(200, t, await fs.readFile(path.join(base, f))); }
    const a = u.pathname.match(/^\/anteprima\/(\d+)$/); if (a && foto.has(a[1])) return manda(200, 'image/jpeg', await fs.readFile(foto.get(a[1]).ant));
    manda(404, 'text/plain', 'non trovato');
  } catch (e) { manda(400, 'application/json', JSON.stringify({ errore: e.message })); }
}).listen(PORTA, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${PORTA}`; console.log(`BN Intelligente: ${url}\nChiudi questa finestra per terminare.`);
  if (process.argv.includes('--apri')) apriPagina(url);
}).on('error', e => { console.error(e.code === 'EADDRINUSE' ? `La porta ${PORTA} è occupata: l'app è forse già aperta su http://127.0.0.1:${PORTA}` : e.message); process.exit(1); });
