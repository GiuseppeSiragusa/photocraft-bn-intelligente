// Calcoli e filtro, senza PhotoCraft: node test/test.mjs
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import path from 'node:path';
import { creaMotore } from '../app/motore.mjs'; import { correzioni } from '../integrazione/ponte.mjs'; import { consiglia, leggiMetadati, grigio, curva, cerca, RITRATTI, SCENE } from '../app/analisi.mjs';
const radice = path.resolve(import.meta.dirname, '..'), m = await creaMotore(readFileSync(radice + '/plugin/bn-intelligente.wasm')), def = Object.fromEntries(Object.entries(m.manifest.params).map(([k, s]) => [k, s.default]));
const ok = t => console.log('ok  ' + t);
const rampa = Uint8ClampedArray.from({ length: 1024 }, (_, i) => i % 4 === 3 ? 255 : i >> 2);
const neutri = { ...def, contrasto: 0 }; assert.deepEqual([...m.applica(rampa, 256, 1, neutri)], [...rampa]); ok('un grigio senza regolazioni resta identico');
let n = 0; for (const om of [-100, 0, 100]) for (const me of [-100, 0, 100]) for (const lu of [-100, 0, 100]) for (const co of [-100, 0, 100]) for (const ne of [0, 40]) {
  const o = m.applica(rampa, 256, 1, { ...def, ombre: om, mezzitoni: me, luci: lu, contrasto: co, nero: ne, bianco: ne ? 60 : 100 }); for (let i = 4; i < 1024; i += 4) assert(o[i] >= o[i - 4], `inversione ${[om, me, lu, co]}`); n++; }
ok(`curva senza inversioni di tono in ${n} combinazioni estreme`);
const stili = JSON.parse(readFileSync(radice + '/plugin/stili.json'));
for (const [n, v] of Object.entries(stili)) {
  const col = Uint8ClampedArray.from({ length: 4000 }, (_, i) => i % 4 === 3 ? 255 : (i * 7919) % 256), rif = m.applica(col, 1000, 1, { ...def, ...v });
  assert.deepEqual([...m.applica(col, 1000, 1, { ...def, consiglio: n })], [...rif], n); assert.notDeepEqual([...rif], [...m.applica(col, 1000, 1, def)]);
  const c = { ...def, rossi: -20, ombre: 30, mezzitoni: -25, contrasto: 5, grana: 9 }; assert.deepEqual([...m.applica(col, 1000, 1, { ...c, ...correzioni(n, c), consiglio: n })], [...m.applica(col, 1000, 1, c)], n + ' con correzioni');
  for (const t of [-100, 100]) { const o = m.applica(rampa, 256, 1, { ...def, consiglio: n, ombre: t, mezzitoni: t, luci: t, contrasto: t }); for (let i = 4; i < 1024; i += 4) assert(o[i] >= o[i - 4]); }
} ok('ogni profilo cambia la foto da solo; i cursori lo correggono e portano ai valori calcolati');
assert(Object.entries(m.manifest.params).every(([k, p]) => k === 'consiglio' || p.type === 'number')); assert.deepEqual([...m.applica(rampa, 256, 1, { ...def, ombre: 30.4, rossi: -20.5 })], [...m.applica(rampa, 256, 1, { ...def, ombre: 30, rossi: -20 })]); ok('tutti i valori sono cursori trascinabili e accettano decimali');
const w = [110, 95, 25, 0, -30, 80], caso = new Uint8ClampedArray(4000).map((_, i) => i % 4 === 3 ? 255 : Math.random() * 256), chiavi = Object.keys(def).slice(1, 7);
const o = m.applica(caso, 1000, 1, { ...neutri, ...Object.fromEntries(chiavi.map((k, i) => [k, w[i]])) }); for (let i = 0; i < 4000; i += 4) assert(Math.abs(o[i] - 255 * grigio(caso[i] / 255, caso[i + 1] / 255, caso[i + 2] / 255, w)) <= 1); ok('analisi e plug-in miscelano i colori allo stesso modo');
for (const p of [{ nero: 5, bianco: 90, mezzitoni: -40, ombre: -60, luci: 30, contrasto: 45 }, { nero: 0, bianco: 85, mezzitoni: 55, ombre: 40, luci: -45, contrasto: -10 }]) {
  const o = m.applica(rampa, 256, 1, { ...def, ...p }); for (let i = 0; i < 256; i++) assert(Math.abs(o[i * 4] - 255 * curva(i / 255, p)) <= 1); } ok('analisi e plug-in usano la stessa curva tonale');
// Ritratti sintetici: volto sfumato su uno sfondo, con carnagioni e luci diverse.
const volto = (pelle, sfondo) => { const W = 300, d = new Uint8ClampedArray(W * W * 4); for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const a = (x - 150) / 85, b = (y - 150) / 110, r = a * a + b * b, l = r < 1 ? 1.1 - .75 * Math.max(0, a * .6 + .4) - .2 * r : 1, c = r < 1 ? pelle : sfondo.map(v => v * (.8 + .4 * y / W)), o = (y * W + x) * 4; for (let k = 0; k < 3; k++) d[o + k] = c[k] * l; d[o + 3] = 255; } return d; };
for (const [nome, px, atteso] of [['pelle chiara, sfondo medio', volto([225, 172, 145], [95, 100, 105]), 'classico'], ['pelle scura, sfondo nero', volto([120, 76, 55], [6, 6, 7]), 'drammatico'], ['pelle chiara, sfondo bianco', volto([232, 190, 168], [225, 226, 228]), 'luminoso'], ['pelle scura, sfondo medio', volto([128, 82, 60], [110, 112, 115]), 'classico']]) {
  const c = consiglia(px, {}); assert.equal(c.scena.tipo, 'ritratto', nome + ' ' + JSON.stringify(c.scena.punteggi));
  const righe = c.scelte.map(s => { const o = m.applica(px, 300, 300, s.valori), g = Array.from({ length: 90000 }, (_, i) => o[i * 4] / 255).sort((a, b) => a - b), q = [.05, .25, .5, .75, .95].map(z => g[Math.floor(z * 89999)]); return `${s.key} toni ${q.map(v => Math.round(v * 100)).join('/')} (riferimento ${RITRATTI[s.key].toni.map(v => Math.round(v * 100)).join('/')})`; });
  console.log(`    ${nome}: ${righe.join('\n      ')}`); assert.equal(c.scelte[0].key, atteso, nome); }
assert.equal(consiglia(volto([225, 172, 145], [95, 100, 105]), {}, 'paesaggio').scena.tipo, 'paesaggio'); ok('ritratti riconosciuti e stile scelto in base ai toni; tipo manuale rispettato');
const mt = leggiMetadati({ iso: 'ISO 100', exposure: '1/500 s', fNumber: 'f/8', focalLength: '24 mm' }); assert(Math.abs(mt.ev - 14.97) < .05 && mt.mm === 24); ok('lettura metadati, EV ' + mt.ev.toFixed(1)); assert.equal(leggiMetadati({}).ev, null);
// Foto a colori di Pexels (mediane): con i valori standard del plug-in si devono avvicinare ai riferimenti in bianco e nero.
for (const [n, q, rif] of [['paesaggio', [.133, .298, .498, .659, .788], SCENE.paesaggio], ['notte', [.035, .063, .196, .341, .569], SCENE.notte], ['architettura', [.098, .227, .388, .588, .792], SCENE.architettura], ['automatico', [.157, .302, .514, .686, .8], SCENE.generica]]) {
  const d = v => q.reduce((a, x, i) => a + Math.abs(curva(x, v) - rif.toni[i]), 0) / 5, std = { nero: 0, bianco: 100, ...stili[n] }, c = cerca(q, rif.toni, rif.limiti);
  console.log(`    ${n}: distanza media ${(d({ ...def, contrasto: 0 }) * 100).toFixed(1)} -> standard ${(d(std) * 100).toFixed(1)}, calcolato ${(d(c.v) * 100).toFixed(1)}`);
  assert(d(std) < .7 * d({ ...def, contrasto: 0 }) && d(c.v) < .7 * d({ ...def, contrasto: 0 }), n); }
ok('paesaggio, notte, architettura e automatico si avvicinano ai toni di riferimento');
const scura = Uint8ClampedArray.from({ length: 90000 * 4 }, (_, i) => i % 4 === 3 ? 255 : (i >> 2) % 300 > 255 ? 210 : 12 + (i >> 2) % 7), cs = consiglia(scura, {}).scelte[0].valori;
assert(cs.ombre <= 10 && cs.mezzitoni <= 10, JSON.stringify(cs)); ok('una foto scura di proposito resta scura');
// I limiti dei cursori valgono con ogni profilo: oltre il massimo o il minimo il risultato non cambia più.
for (const n of Object.keys(stili)) for (const k of ['ombre', 'nero', 'contrasto']) { const p = m.manifest.params[k], s = stili[n][k] ?? p.default, v = x => [...m.applica(rampa, 256, 1, { ...def, consiglio: n, [k]: x })];
  const pari = x => [...m.applica(rampa, 256, 1, { ...def, ...stili[n], [k]: x })]; assert.deepEqual(v(p.max), pari(Math.min(p.max, p.max - p.default + s)), `${n} ${k} max`); assert.deepEqual(v(p.min), pari(Math.max(p.min, p.min - p.default + s)), `${n} ${k} min`); }
ok('limiti dei cursori rispettati in tutti i profili');
// Cielo blu sopra facciate chiare: il cielo deve uscire più scuro delle facciate.
const citta = Uint8ClampedArray.from({ length: 200 * 200 * 4 }, (_, i) => { const p = i >> 2, y = p / 200 | 0, x = p % 200; return i % 4 === 3 ? 255 : (y < 110 ? [70 + y / 2, 130 + y / 2, 215] : x % 20 < 6 ? [50, 52, 58] : [200, 180, 150])[i % 4]; });
for (const tipo of ['architettura', 'paesaggio']) { const c = consiglia(citta, {}, tipo), o = m.applica(citta, 200, 200, c.scelte[0].valori), cielo = o[(50 * 200 + 100) * 4], muro = o[(150 * 200 + 110) * 4];
  console.log(`    ${tipo}: ${c.scelte[0].nome}, cielo ${cielo}, facciata ${muro}`); assert.equal(c.scena.tipo, tipo); assert.notEqual(c.scelte[0].key, 'orto'); assert(cielo < muro - 40); }
ok('con il cielo blu, architettura e paesaggio lo scuriscono');
