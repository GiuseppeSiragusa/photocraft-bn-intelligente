// Lettura di luci, mezzitoni, ombre e metadati, e scelta della conversione in bianco e nero.
// Modulo puro: lo usano sia la pagina sia i test.
const HUE = ['rossi', 'gialli', 'verdi', 'ciani', 'blu', 'magenta'];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const pc = x => Math.round(x * 100) + '%';

export const LOOK = {
  equilibrato: { nome: 'Equilibrato', mix: [40, 60, 40, 60, 20, 80], dice: 'rispetta la luminosità naturale dei colori' },
  giallo: { nome: 'Filtro giallo', mix: [65, 85, 50, 40, 5, 65], dice: 'scurisce un po\' il cielo e schiarisce i toni caldi' },
  rosso: { nome: 'Filtro rosso', mix: [110, 95, 25, 0, -30, 80], dice: 'cielo scuro e nuvole in rilievo, effetto drammatico' },
  verde: { nome: 'Filtro verde', mix: [25, 75, 85, 55, 10, 25], dice: 'separa meglio le diverse tonalità di verde' },
  ritratto: { nome: 'Ritratto morbido', mix: [75, 75, 35, 45, 20, 75], dice: 'pelle luminosa e passaggi delicati' },
  orto: { nome: 'Ortocromatico', mix: [5, 45, 60, 90, 75, 40], dice: 'cieli chiari e rossi scuri, come le prime pellicole' },
};

// Stili di ritratto tarati su 76 ritratti in bianco e nero della galleria ArtPhotoLimited (gennaio 2027).
// toni: livelli a cui cadono il 5, 25, 50, 75 e 95% dei pixel. Classico e drammatico sono le mediane dei gruppi
// medio (46 foto) e scuro (17); luminoso (13) usa il quartile basso sui chiari, per non bruciare la pelle.
// La miscela dei colori non si può ricavare da foto già in bianco e nero: quella è una scelta nostra.
export const RITRATTI = {
  classico: { nome: 'Ritratto classico', mix: [65, 70, 35, 45, 20, 70], toni: [.05, .20, .41, .63, .89], dice: 'neri pieni, pelle a metà scala e luci nitide',
    limiti: { nero: [0, 12], bianco: [82, 100], mezzitoni: [-40, 40], ombre: [-40, 45], luci: [-45, 30], contrasto: [-10, 45] } },
  drammatico: { nome: 'Ritratto drammatico', mix: [50, 60, 30, 40, 15, 60], toni: [0, .04, .11, .32, .67], dice: 'sfondo quasi nero, il volto emerge dalla luce',
    limiti: { nero: [0, 15], bianco: [82, 100], mezzitoni: [-60, 20], ombre: [-70, 10], luci: [-45, 30], contrasto: [0, 50] } },
  luminoso: { nome: 'Ritratto luminoso', mix: [80, 80, 40, 50, 30, 75], toni: [.08, .35, .64, .85, .98], dice: 'sfondo chiaro e pelle luminosa, con i neri ancora presenti',
    limiti: { nero: [0, 10], bianco: [82, 100], mezzitoni: [-10, 60], ombre: [-20, 50], luci: [-30, 40], contrasto: [-10, 40] } },
};

// Toni di riferimento per le altre scene: mediane di foto in bianco e nero delle ricerche di Pexels (gennaio 2027):
// 120 paesaggi, 27 notturne, 75 architetture, 146 foto di ogni genere. Solo statistiche, nessuna foto è inclusa.
const LIM = { nero: [0, 12], bianco: [82, 100], mezzitoni: [-40, 40], ombre: [-40, 45], luci: [-45, 25], contrasto: [-10, 50] };
export const SCENE = {
  paesaggio: { toni: [.08, .24, .46, .69, .85], limiti: LIM },
  notte: { toni: [.02, .05, .11, .28, .62], limiti: { ...LIM, mezzitoni: [-45, 15], ombre: [-35, 10] } },
  architettura: { toni: [.05, .20, .39, .65, .86], limiti: LIM },
  generica: { toni: [.03, .14, .33, .58, .83], limiti: LIM },
};

/** La stessa curva tonale del plug-in. */
export function curva(v, p) {
  v = clamp((v - p.nero / 100) / Math.max(.05, (p.bianco - p.nero) / 100), 0, 1);
  v /= 1 + (1 / (.5 + p.mezzitoni / 400) - 2) * (1 - v);
  const u = 1 - v; v += p.ombre / 100 * v * u ** 3 + p.luci / 100 * u * v ** 3;
  return clamp(v + p.contrasto / 100 * (v * v * (3 - 2 * v) - v), 0, 1);
}

/** "1/250 s", "f/2.8", "0,5", 35 -> numero, oppure null. */
export function numero(x) {
  if (x == null) return null;
  const t = String(x).replace(',', '.'), f = t.match(/(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/);
  if (f) return +f[2] ? +f[1] / +f[2] : null;
  const n = t.match(/\d+(?:\.\d+)?/);
  return n && +n[0] > 0 ? +n[0] : null;
}

export function leggiMetadati(c = {}) {
  const m = { iso: numero(c.iso), t: numero(c.exposure), f: numero(c.fNumber), mm: numero(c.focalLength35mm) ?? numero(c.focalLength), mmEq: c.focalLength35mm != null };
  const ora = String(c.dateTaken ?? '').match(/[T ](\d{2}):\d{2}/);
  m.ora = ora ? +ora[1] : null;
  // Luce della scena: EV a ISO 100.
  m.ev = m.iso && m.t && m.f ? Math.log2(m.f * m.f / m.t) - Math.log2(m.iso / 100) : null;
  m.presenti = [m.iso, m.t, m.f, m.mm].some(v => v != null);
  return m;
}

export function grigio(r, g, b, w) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), md = r + g + b - mx - mn;
  let p, s;
  if (r >= g && r >= b) { p = 0; s = g >= b ? 1 : 5; } else if (g >= b) { p = 2; s = r >= b ? 1 : 3; } else { p = 4; s = g >= r ? 3 : 5; }
  return clamp(mn + (md - mn) * w[s] / 100 + (mx - md) * w[p] / 100, 0, 1);
}

const perc = (h, tot, q) => { let a = 0; for (let i = 0; i < 256; i++) { a += h[i]; if (a >= tot * q) return i / 255; } return 1; };

export function leggiToni(px) {
  const n = px.length / 4, passo = Math.max(1, Math.floor(n / 150000));
  const hist = new Uint32Array(256), campioni = [], tinte = new Float64Array(6);
  let pelle = 0, croma = 0, tot = 0, buio = 0, bruciato = 0, visibili = 0;
  for (let i = 0; i < n; i += passo) {
    const o = i * 4; if (px[o + 3] < 8) continue;
    const r = px[o] / 255, g = px[o + 1] / 255, b = px[o + 2] / 255;
    const l = .299 * r + .587 * g + .114 * b, mx = Math.max(r, g, b), c = mx - Math.min(r, g, b);
    hist[Math.round(l * 255)]++; tot++; croma += c; campioni.push(r, g, b);
    if (mx > .18) visibili++; if (mx <= 3 / 255) buio++; if (l >= 252 / 255) bruciato++;
    if (c > .06) {
      let h = mx === r ? ((g - b) / c + 6) % 6 : mx === g ? (b - r) / c + 2 : (r - g) / c + 4;
      tinte[Math.round(h) % 6] += c;
      const s = c / mx; if (h > .12 && h < .75 && s > .15 && s < .68 && mx > .18) pelle++;
    }
  }
  if (!tot) throw new Error('La foto non contiene pixel visibili.');
  const quota = (a, z) => { let q = 0; for (let i = a; i < z; i++) q += hist[i]; return q / tot; };
  const st = tinte.reduce((a, b) => a + b, 0) || 1;
  return { hist, campioni, tot, ombre: quota(0, 64), mezzi: quota(64, 192), luci: quota(192, 256), buio: buio / tot, bruciato: bruciato / tot,
    p5: perc(hist, tot, .05), p50: perc(hist, tot, .5), p95: perc(hist, tot, .95), croma: croma / tot, pelle: pelle / tot, pelleVisibile: visibili ? pelle / visibili : 0,
    tinte: Object.fromEntries(HUE.map((k, i) => [k, tinte[i] / st])) };
}

function scena(t, m, tipo) {
  const colore = t.croma > .03, cielo = colore ? t.tinte.ciani + t.tinte.blu : 0, verde = colore ? t.tinte.verdi + t.tinte.gialli * .5 : 0;
  const s = { notte: 0, ritratto: 0, paesaggio: 0 };
  if (m.ev != null && m.ev < 5) s.notte += .6;
  if (m.t >= 1) s.notte += .2;
  if (t.p50 < .18) s.notte += .4;
  // Sul totale della parte illuminata, così contano anche i volti su sfondo nero.
  if (t.pelle > .04) s.ritratto += t.pelleVisibile > .22 ? .5 : t.pelleVisibile > .1 ? .35 : 0;
  if (m.mm >= 50 && m.mm <= 135 && m.f && m.f <= 2.8) s.ritratto += .45;
  if (m.mm && m.mm <= 35) s.paesaggio += .25;
  if (m.f >= 8) s.paesaggio += .25;
  if (cielo > .35 || verde > .45) s.paesaggio += .3;
  const [trovato, forza] = Object.entries(s).sort((a, b) => b[1] - a[1])[0];
  return { tipo: tipo || (forza >= .5 ? trovato : 'generica'), manuale: !!tipo, punteggi: s, cielo, verde, colore };
}

/** Regolazioni che portano i livelli q (5, 25, 50, 75, 95%) verso i toni di riferimento, entro i limiti e senza forzare. */
export function cerca(q, toni, lim) {
  const pesi = [1, 1, 1.5, 1, 1], neutro = { nero: 0, bianco: 100, mezzitoni: 0, ombre: 0, luci: 0, contrasto: 10 }, v = {};
  for (const k in lim) v[k] = clamp(neutro[k], ...lim[k]);
  const distanza = () => q.reduce((a, x, i) => a + pesi[i] * (curva(x, v) - toni[i]) ** 2, 0);
  const sforzo = () => ['mezzitoni', 'ombre', 'luci', 'contrasto'].reduce((a, k) => a + ((v[k] - neutro[k]) / 100) ** 2, 0) * .015;
  const partenza = distanza(); let best = partenza + sforzo();
  for (let passo = 16; passo >= 1; passo /= 2) for (let giro = 0, mosso = true; mosso && giro < 60; giro++) {
    mosso = false;
    for (const k in lim) for (const d of [-passo, passo]) { const prima = v[k]; v[k] = clamp(prima + d, ...lim[k]); const c2 = distanza() + sforzo(); if (c2 < best - 1e-9) { best = c2; mosso = true; } else v[k] = prima; }
  }
  return { v, partenza, arrivo: distanza() };
}

function adatta(h, tot, st, taglio, t, m) {
  const rumore = m.iso ? clamp(Math.log2(m.iso / 800) / 4, 0, 1) : 0, lim = structuredClone(st.limiti);
  lim.ombre[1] = Math.round(lim.ombre[1] * (1 - .6 * rumore)); lim.contrasto[1] = Math.round(lim.contrasto[1] * (1 - .3 * rumore));
  if (t.bruciato > .01 || m.ev > 13) lim.luci[1] = Math.min(lim.luci[1], 0);
  // Non tagliare più di circa l'1% dei pixel a nero (4% nel drammatico) o lo 0,5% a bianco.
  lim.nero[1] = Math.min(lim.nero[1], Math.floor(perc(h, tot, taglio) * 100)); lim.bianco[0] = Math.min(100, Math.max(lim.bianco[0], Math.ceil(perc(h, tot, .995) * 100)));
  return { ...cerca([.05, .25, .5, .75, .95].map(x => perc(h, tot, x)), st.toni, lim), rumore };
}

function valori(key, t, m, sc) {
  const w = LOOK[key].mix, h = new Uint32Array(256), c = t.campioni, tot = c.length / 3;
  let somma = 0, q2 = 0, fuori = 0;
  for (let i = 0; i < c.length; i += 3) {
    const v = grigio(c[i], c[i + 1], c[i + 2], w); h[Math.round(v * 255)]++; somma += v; q2 += v * v;
    if (v <= 0 || v >= .995) fuori++;
  }
  // Una foto scura di proposito resta scura: meno luce c'è in partenza, meno si aprono ombre e mezzitoni.
  const st = structuredClone(SCENE[sc.tipo] ?? SCENE.generica), apri = clamp((t.p50 - .04) / .2, .1, 1);
  if (sc.tipo !== 'notte') { st.limiti.mezzitoni[1] = Math.round(40 * apri); st.limiti.ombre[1] = Math.round(45 * apri); }
  const { v, rumore } = adatta(h, tot, st, .01, t, m);
  if (key === 'rosso') v.contrasto = Math.min(50, v.contrasto + 8);
  const sigma = Math.sqrt(Math.max(0, q2 / tot - (somma / tot) ** 2));
  return { sigma, fuori: fuori / tot, rumore,
    valori: { ...Object.fromEntries(HUE.map((n, i) => [n, w[i]])), ...v, grana: 0, viraggio: 0 } };
}

function adattaRitratto(key, t, m) {
  const st = RITRATTI[key], c = t.campioni, tot = c.length / 3, h = new Uint32Array(256);
  for (let i = 0; i < c.length; i += 3) h[Math.round(grigio(c[i], c[i + 1], c[i + 2], st.mix) * 255)]++;
  const { v, partenza } = adatta(h, tot, st, key === 'drammatico' ? .04 : .01, t, m); // partenza: quanto la foto somiglia già allo stile
  return { key, nome: st.nome, dice: st.dice, punti: -partenza + (key === 'classico' ? .01 : 0), valori: { ...Object.fromEntries(HUE.map((n, i) => [n, st.mix[i]])), ...v, grana: 0, viraggio: 0 } };
}

/** tipo: '' (automatico), 'ritratto', 'paesaggio', 'notte', 'architettura' (solo su scelta) o 'generica'. */
export function consiglia(px, camera, tipo = '', chiave = '') { // chiave: stile già scelto, da mettere per primo
  const t = leggiToni(px), m = leggiMetadati(camera), sc = scena(t, m, tipo), eRitratto = sc.tipo === 'ritratto';
  const bonus = { equilibrato: .02, giallo: .015, rosso: 0, verde: 0, ritratto: 0, orto: -.03 };
  if (sc.tipo === 'paesaggio') { bonus.rosso += .06 * Math.min(1, sc.cielo * 2); bonus.giallo += .04; bonus.verde += .09 * sc.verde; bonus.ritratto -= .05; }
  if (sc.tipo === 'architettura') { bonus.giallo += .04; bonus.rosso += .04 * Math.min(1, sc.cielo * 2); bonus.ritratto -= .05; }
  // Con un cielo blu l'ortocromatico lo schiarirebbe: in paesaggi e architetture il cielo deve restare più scuro.
  if (sc.tipo === 'paesaggio' || sc.tipo === 'architettura') bonus.orto -= .3 * Math.min(1, sc.cielo * 2);
  if (sc.tipo === 'notte') { bonus.equilibrato += .05; bonus.rosso -= .04; }
  const scelte = (eRitratto ? Object.keys(RITRATTI).map(key => adattaRitratto(key, t, m)) : Object.keys(LOOK).map(key => {
    const v = valori(key, t, m, sc);
    // Separazione dei toni, meno i toni persi; con ISO alti i filtri forti amplificano il rumore del blu.
    const punti = (sc.colore ? v.sigma : 0) - Math.max(0, v.fuori - t.bruciato - t.buio) * .8 - v.rumore * (key === 'rosso' ? .08 : key === 'orto' ? .05 : 0) + bonus[key];
    return { key, nome: LOOK[key].nome, dice: LOOK[key].dice, punti, valori: v.valori };
  })).sort((a, b) => b.punti - a.punti).slice(0, 3);

  const scelto = scelte.findIndex(s => s.key === chiave); if (scelto > 0) scelte.unshift(...scelte.splice(scelto, 1));
  const v = scelte[0].valori, perche = [];
  const nomi = { notte: 'una scena notturna o con poca luce', ritratto: 'un ritratto', paesaggio: 'un paesaggio o un esterno' };
  perche.push(sc.manuale ? 'Tipo di foto scelto da te: i consigli seguono quello.' : sc.tipo === 'generica' ? 'Nessun tipo di scena prevale: la scelta si basa soprattutto sui toni.' : `Sembra ${nomi[sc.tipo]}, in base a toni, colori e dati di scatto.`);
  if (eRitratto) perche.push(`${scelte[0].nome}: ${scelte[0].dice}.${chiave ? '' : ' È lo stile della galleria di riferimento più vicino ai toni di questa foto.'}`);
  else if (!sc.colore) perche.push('La foto ha pochissimo colore: il filtro colore cambia poco, contano le regolazioni dei toni.');
  else perche.push(`${scelte[0].nome}: ${scelte[0].dice}.`);
  if (t.bruciato > .01) perche.push(`${pc(t.bruciato)} dei pixel è bianco pieno: lì il dettaglio non si recupera, abbasso le luci vicine.`);
  else if (v.luci < -5) perche.push(`Luci al ${pc(t.luci)} della foto: le abbasso per tenere il dettaglio.`);
  if (v.ombre > 5) perche.push(`Ombre al ${pc(t.ombre)} della foto: le apro di ${v.ombre}.`);
  if (sc.tipo === 'notte' && v.mezzitoni < -5) perche.push(`Mezzitoni ${v.mezzitoni}: li tengo bassi per conservare l'atmosfera notturna.`);
  else if (Math.abs(v.mezzitoni) > 5) perche.push(`Mezzitoni ${v.mezzitoni > 0 ? 'più chiari' : 'più scuri'}, per avvicinarli ${eRitratto ? 'allo stile' : 'alle foto di riferimento'} (${v.mezzitoni > 0 ? '+' : ''}${v.mezzitoni}).`);
  if (m.iso >= 1600) perche.push(`ISO ${m.iso}: limito ombre e contrasto per non far emergere il rumore.`);
  if (m.ev > 13 && v.luci < 0) perche.push('Dati di scatto da pieno sole: proteggo un po\' di più le luci.');
  if (!m.presenti) perche.push('La foto non ha dati di scatto: il consiglio usa solo l\'immagine.');
  return { toni: t, meta: m, scena: sc, scelte, perche };
}
