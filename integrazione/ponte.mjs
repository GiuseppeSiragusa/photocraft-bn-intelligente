// Calcolo dei valori del filtro e dialogo con PhotoCraft.
import { promises as fs } from 'node:fs';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { consiglia } from '../app/analisi.mjs';
import { insiste, spostaSuLivello } from './livelli.mjs';
export { collega } from './collega.mjs';
export const ID = 'it.bnintelligente.filtro', SET = 'BN Intelligente';
export const STILI = { 'automatico': [''], 'ritratto classico': ['ritratto', 'classico'], 'ritratto drammatico': ['ritratto', 'drammatico'], 'ritratto luminoso': ['ritratto', 'luminoso'], 'paesaggio': ['paesaggio'], 'notte': ['notte'], 'architettura': ['architettura'] };

const dati = n => JSON.parse(readFileSync(new URL('../plugin/' + n, import.meta.url), 'utf8')), STANDARD = dati('stili.json'), MANIFEST = dati('manifest.json');
const CURSORI = Object.entries(MANIFEST.params).filter(([, p]) => p.type === 'number');
const intatti = v => CURSORI.every(([k, p]) => (v[k] ?? p.default) === p.default);
/** Con un profilo scelto i cursori sono correzioni: 0 spostamento = valori standard del profilo. */
export const correzioni = (stile, v) => Object.fromEntries(CURSORI.map(([k, p]) => [k, Math.max(p.min, Math.min(p.max, (v[k] ?? p.default) - (STANDARD[stile][k] ?? p.default) + p.default))]));

/** PPM/PGM binario -> RGBA, al massimo circa 150.000 pixel distribuiti su tutta la foto. */
export function leggiPpm(b) {
  let p = 0; const campo = () => { for (;;) { while (b[p] <= 32) p++; if (b[p] !== 35) break; while (b[p] !== 10) p++; } const a = p; while (b[p] > 32) p++; return b.toString('latin1', a, p); };
  const tipo = campo(), w = +campo(), h = +campo(), max = +campo(); p++;
  if (!['P5', 'P6'].includes(tipo)) throw new Error('formato immagine non previsto');
  const ch = tipo === 'P6' ? 3 : 1, by = max > 255 ? 2 : 1, k = Math.max(1, Math.floor(Math.sqrt(w * h / 150000))), W = Math.ceil(w / k), H = Math.ceil(h / k), o = new Uint8ClampedArray(W * H * 4);
  const v = i => (by === 2 ? b.readUInt16BE(i) : b[i]) * 255 / max;
  for (let y = 0, d = 0; y < h; y += k) for (let x = 0; x < w; x += k, d += 4) { const i = p + (y * w + x) * ch * by; for (let c = 0; c < 3; c++) o[d + c] = v(i + (ch === 3 ? c * by : 0)); o[d + 3] = 255; }
  return o;
}

/** BMP non compresso (8, 24 o 32 bit) -> RGBA, con lo stesso campionamento di leggiPpm. */
export function leggiBmp(b) {
  const dati = b.readUInt32LE(10), w = b.readInt32LE(18), h0 = b.readInt32LE(22), h = Math.abs(h0), by = b.readUInt16LE(28) / 8, riga = Math.ceil(w * by / 4) * 4, tav = 14 + b.readUInt32LE(14);
  if (b.toString('latin1', 0, 2) !== 'BM' || ![1, 3, 4].includes(by) || ![0, 3].includes(b.readUInt32LE(30))) throw new Error('formato immagine non previsto');
  const k = Math.max(1, Math.floor(Math.sqrt(w * h / 150000))), o = new Uint8ClampedArray(Math.ceil(w / k) * Math.ceil(h / k) * 4);
  for (let y = 0, d = 0; y < h; y += k) for (let x = 0; x < w; x += k, d += 4) { let i = dati + (h0 > 0 ? h - 1 - y : y) * riga + x * by; if (by === 1) i = tav + b[i] * 4; o[d] = b[i + 2]; o[d + 1] = b[i + 1]; o[d + 2] = b[i]; o[d + 3] = 255; }
  return o;
}

/** Crea le azioni nel pannello Azioni, solo se mancano. Non tocca le altre. */
export async function creaAzioni(pc) {
  const l = await pc.cmd('actions.list'); if (l.recording) return false;
  if (!l.sets.includes(SET)) await pc.cmd('actions.newSet', { name: SET });
  let nuove = 0;
  for (const s of Object.keys(STILI)) {
    const name = 'BN ' + s; if (l.actions.some(a => a.name === name && a.set === SET)) continue;
    await pc.cmd('actions.record', { name, set: SET }); await pc.cmd('actions.stop');
    await pc.cmd('actions.insert', { action: name, set: SET, id: 'filter.convertForSmartFilters', params: {} });
    await pc.cmd('actions.insert', { action: name, set: SET, id: 'plugin.run', params: { id: ID, params: { consiglio: s } } }); nuove++;
  }
  return nuove;
}

/** Cerca nel livello attivo un filtro in attesa di consiglio. */
export function inAttesa(doc) {
  const visita = l => l.flatMap(x => [x, ...visita(x.children ?? x.layers ?? [])]);
  const livello = visita(doc.layers ?? []).find(l => l.id === doc.activeLayer); if (!livello) return null;
  const index = (livello.smartFilters ?? []).findIndex(f => f.command === 'plugin.run' && f.params?.id === ID && f.params.params?.consiglio in STILI && intatti(f.params.params));
  return index < 0 ? null : { livello, index, stile: livello.smartFilters[index].params.params.consiglio };
}

/** I valori per uno stile, dai pixel a colori e dai dati di scatto. */
export function calcola(px, camera, stile) {
  const [tipo, chiave] = STILI[stile], c = consiglia(px, camera ?? {}, tipo, chiave), s = c.scelte[0];
  return { nome: s.nome, perche: c.perche, colore: c.toni.croma > .004, meta: c.meta, valori: correzioni(stile, s.valori) };
}

export async function fotografa(pc, cartella) {
  const file = path.join(cartella, 'analisi.bmp');
  try { await pc.chiama('app.save', { path: 'analisi.bmp', documentSave: false }); return leggiBmp(await fs.readFile(file)); } finally { await fs.rm(file, { force: true }); }
}
const aColori = px => { let s = 0; for (let i = 0; i < px.length; i += 4) s += Math.max(px[i], px[i + 1], px[i + 2]) - Math.min(px[i], px[i + 1], px[i + 2]); return s / (px.length / 4) > 1; };

/** Filtro già applicato (azione o file riaperto): legge la foto senza filtro, annulla il passaggio e imposta i valori. */
export async function completa(pc, cartella, a) {
  const { livello: { id: layer, name }, index, stile } = a;
  await pc.cmd('layer.smartFilter.setVisible', { layer, index, visible: false });
  let px; try { px = await fotografa(pc, cartella); } finally { await pc.cmd('history.undo'); }
  const info = await pc.cmd('file.fileInfo').catch(() => ({})), r = calcola(px, info.camera, stile);
  await pc.cmd('layer.smartFilter.setParams', { layer, index, params: { params: { ...r.valori, consiglio: stile } } });
  if (/^(Layer|Livello|Background|Sfondo|BN)\b/i.test(name)) await pc.cmd('layer.setProps', { layer, name: 'BN · ' + r.nome }).catch(() => {});
  return r;
}

/** Dopo un'azione il filtro è sull'oggetto avanzato: lo passa a un livello nuovo con maschera e libera l'originale. */
async function separa(pc, { livello, index }, nome) {
  const { layer } = await pc.cmd('layer.duplicate', { layer: livello.id, name: 'BN · ' + nome }); await pc.cmd('layer.smartFilter.delete', { layer: livello.id, index }); await pc.cmd('layer.setProps', { layer: livello.id, name: livello.name });
  await pc.cmd((await pc.cmd('document.inspect')).hasSelection ? 'layer.layerMask.revealSelection' : 'layer.layerMask.revealAll', { layer }); await pc.cmd('layer.select', { layer });
}

/** Segue PhotoCraft: un giro di controllo. Nella finestra del filtro sposta i cursori appena cambia lo stile. */
export function creaSeguito(pc, cartella, log) {
  let camera = {}, doc = '', finestra = null, fatto = '', ultimo = null, attesa = null; const colori = new Map(), sicuro = insiste(pc), chiDi = t => `${t.path ?? ''}|${t.name}|${t.width}x${t.height}`;
  const giro = async () => {
    const d = ((await pc.chiama('ui.inspect')).dialogs ?? []).at(-1);
    if (d) {
      if (d.key !== 'plugin.run' || d.fields?.id !== ID) return;
      if (finestra?.id !== d.id) { finestra = { id: d.id, stile: null, px: null, t: ultimo }; attesa = null; }
      finestra.campi = Object.fromEntries(Object.keys(MANIFEST.params).filter(k => k in d.fields).map(k => [k, d.fields[k]]));
      const stile = d.fields.consiglio, cambiato = finestra.stile !== null && finestra.stile !== stile;
      if (!(stile in STILI) || (!cambiato && !intatti(d.fields)) || (!cambiato && finestra.stile === stile)) { finestra.stile = stile; return; }
      finestra.stile = stile;
      if (!finestra.px) { const px = await fotografa(pc, cartella); if (aColori(px)) colori.set(doc, px); finestra.px = colori.get(doc) ?? null; if (colori.size > 4) colori.delete(colori.keys().next().value); }
      // Foto già in bianco e nero e nessuna lettura a colori: restano i valori standard; ci pensa "completa" dopo l'OK.
      if (!finestra.px) return;
      const r = calcola(finestra.px, camera, stile);
      for (const [field, value] of Object.entries(r.valori).reverse()) if (d.fields[field] !== value) await pc.chiama('ui.dialog.set', { dialog: d.id, field, value });
      Object.assign(finestra.campi, r.valori); finestra.nome = [stile, r.nome]; log(`Finestra del filtro, ${stile}: ${r.nome}\n    ${r.perche.join('\n    ')}`); return;
    }
    if (finestra?.t) attesa = { ...finestra, fino: Date.now() + 120000 }; finestra = null;
    const t = ultimo = await pc.cmd('document.inspect').catch(e => { if (/no document|no open/i.test(e.message)) return null; throw e; }); if (!t) return;
    const chi = chiDi(t); if (chi !== doc) { camera = (await pc.cmd('file.fileInfo').catch(() => ({}))).camera ?? {}; doc = chi; }
    if (attesa) {
      const { t: prima, campi, nome, fino } = attesa; if (chi !== chiDi(prima) || Date.now() > fino) { attesa = null; return; }
      if (t.revision === prima.revision) { attesa.visto ??= Date.now(); if (Date.now() - attesa.visto > 3000 && !((await pc.chiama('ui.inspect')).jobs ?? []).length) attesa = null; return; } // annullata, oppure PhotoCraft sta ancora applicando
      attesa = null; if (t.history.at(-1) === MANIFEST.name) {
        const titolo = campi.consiglio === 'automatico' && nome?.[0] === 'automatico' ? nome[1] : campi.consiglio === 'manuale' ? 'Personalizzato' : campi.consiglio[0].toUpperCase() + campi.consiglio.slice(1);
        await spostaSuLivello(sicuro, 'BN · ' + titolo, t.hasSelection ? () => sicuro.cmd('plugin.run', { id: ID, params: campi }) : null); log(`${t.name}: livello "BN · ${titolo}" con maschera`); ultimo = await pc.cmd('document.inspect'); return;
      }
    }
    const a = inAttesa(t); if (!a) return;
    const segno = x => `${chi}|${a.livello.id}|${a.index}|${a.stile}|${x.revision}`; if (segno(t) === fatto) return;
    try { const r = await completa(pc, cartella, a); if (!a.livello.hasMask) await separa(sicuro, a, r.nome); fatto = segno(await pc.cmd('document.inspect')); log(`${t.name}, ${a.stile}: ${r.nome}\n    ${r.perche.join('\n    ')}`); }
    catch (e) { fatto = segno(await pc.cmd('document.inspect').catch(() => t)); log('Consiglio non riuscito: ' + e.message); }
  };
  return { giro, attento: () => !!finestra };
}
