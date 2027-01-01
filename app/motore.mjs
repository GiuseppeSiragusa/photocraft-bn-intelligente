// Esegue il plug-in .wasm fuori da PhotoCraft (anteprima e test).
export async function creaMotore(bytes) {
  const { instance: { exports: x } } = await WebAssembly.instantiate(bytes);
  const mf = x.pc_manifest(), dec = new TextDecoder();
  const manifest = JSON.parse(dec.decode(new Uint8Array(x.memory.buffer, Number(mf & 0xffffffffn), Number(mf >> 32n))));
  const pp = x.pc_alloc(65536); let buf = 0, cap = 0;
  return { manifest, applica(rgba, w, h, valori) {
    const n = w * h * 4;
    if (n > cap) { buf = x.pc_alloc(n * 4); if (!buf) throw new Error('Memoria insufficiente'); cap = n; }
    const f = new Float32Array(x.memory.buffer, buf, n); for (let i = 0; i < n; i++) f[i] = rgba[i] / 255;
    const j = new TextEncoder().encode(JSON.stringify({ ...valori, _image: { x: 0, y: 0 } }));
    new Uint8Array(x.memory.buffer, pp, j.length).set(j);
    const e = x.pc_filter(buf, n * 4, w, h, 4, 8 | 256 | 3 << 16, pp, j.length); if (e) throw new Error('Filtro: errore ' + e);
    const out = new Uint8ClampedArray(n); for (let i = 0; i < n; i++) out[i] = f[i] * 255; return out;
  } };
}
