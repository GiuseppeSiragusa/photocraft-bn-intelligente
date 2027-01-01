// La pagina nel browser con PhotoCraft vero: node test/pagina.mjs
import assert from 'node:assert/strict'; import { readFileSync, rmSync, writeFileSync, mkdtempSync } from 'node:fs'; import { execFileSync, spawn } from 'node:child_process';
import { tmpdir } from 'node:os'; import path from 'node:path';
import { creaMotore } from '../app/motore.mjs'; import { consiglia } from '../app/analisi.mjs'; import { conExif } from './exif.mjs'; import { paesaggio, notte } from './immagini.mjs';
import { leggiPpm, leggiBmp } from '../integrazione/ponte.mjs'; import { photoCraft } from '../integrazione/sistema.mjs';
const radice = path.resolve(import.meta.dirname, '..'), pc = photoCraft(radice), m = await creaMotore(readFileSync(radice + '/plugin/bn-intelligente.wasm')), ok = t => console.log('ok  ' + t);
const PORT = 4199, U = 'http://127.0.0.1:' + PORT, srv = spawn(process.execPath, [radice + '/app/server.mjs'], { env: { ...process.env, PORT }, stdio: ['ignore', 'pipe', 'inherit'] }); await new Promise(r => srv.stdout.once('data', r));
const tmp = mkdtempSync(path.join(tmpdir(), 'bn-test-')), creati = [];
const converti = (a, b) => { execFileSync(pc.cli[0], [...pc.cli.slice(1), 'convert', a, b], { stdio: 'pipe' }); return b; }, raw = f => leggiPpm(readFileSync(converti(f, f + '.ppm')));
const post = async (u, b, h = {}) => { const r = await fetch(U + u, { method: 'POST', body: b, headers: { origin: U, ...h } }); return [r.status, await r.json().catch(() => null)]; };
try {
  for (const [nome, f, e, atteso] of [['sole', paesaggio, { iso: 100, t: [1, 500], f: [8, 1], mm: 24 }, 'paesaggio'], ['notte', notte, { iso: 6400, t: [1, 30], f: [18, 10], mm: 35 }, 'notte'], ['senza-exif', paesaggio, null]]) {
    const o = path.join(tmp, nome + '-d.ppm'); writeFileSync(o, f); let j = readFileSync(converti(o, path.join(tmp, nome + '-d.jpg'))); if (e) j = conExif(j, e);
    const [s, r] = await post('/foto', j, { 'x-nome': encodeURIComponent(`prova è ${nome}.jpg`) }); assert.equal(s, 200, JSON.stringify(r));
    const a = path.join(tmp, nome + '.jpg'); writeFileSync(a, Buffer.from(await (await fetch(`${U}/anteprima/${r.id}`)).arrayBuffer()));
    const c = consiglia(raw(a), r.camera); if (atteso) assert.equal(c.scena.tipo, atteso); if (!e) assert(!c.meta.presenti);
    for (const x of c.scelte) for (const [k, v] of Object.entries(x.valori)) { const p = m.manifest.params[k]; assert(Number.isInteger(v) && v >= p.min && v <= p.max, k + v); }
    console.log(`    ${nome}: ${c.scena.tipo} -> ${c.scelte.map(x => x.nome).join(', ')} ${JSON.stringify(c.scelte[0].valori)}\n      ${c.perche.join('\n      ')}`);
    const [s2, t] = await post('/salva', JSON.stringify({ id: r.id, valori: c.scelte[0].valori, formato: 'tif' })); assert.equal(s2, 200, JSON.stringify(t)); const dest = path.join(t.cartella, t.file); creati.push(dest);
    const src = path.join(tmp, nome + '-o.jpg'); writeFileSync(src, j); const png = path.join(tmp, nome + '.png'); converti(src, png);
    const A = raw(png), B = m.applica(A, A.length / 4, 1, c.scelte[0].valori), C = raw(dest); let mx = 0; assert.equal(B.length, C.length); for (let i = 0; i < B.length; i++) mx = Math.max(mx, Math.abs(B[i] - C[i])); assert(mx <= 1, 'differenza ' + mx); assert.deepEqual(leggiBmp(readFileSync(converti(png, png + '.bmp'))), A); ok(`${nome}: PhotoCraft a piena risoluzione = anteprima (differenza massima ${mx}/255)`);
  }
  assert.equal((await post('/salva', '{}', { origin: 'http://altro.example' }))[0], 403); assert.equal((await post('/foto', 'testo', { 'x-nome': 'x.jpg' }))[0], 400); ok('richieste di altri siti e file non validi respinti');
} finally { srv.kill(); rmSync(tmp, { recursive: true, force: true }); for (const f of creati) rmSync(f, { force: true }); }
