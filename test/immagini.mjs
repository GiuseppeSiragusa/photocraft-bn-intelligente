// Foto sintetiche in formato PPM (480x300: sotto i 150.000 pixel leggiPpm le legge intere).
const W = 480, H = 300;
const ppm = f => { const b = Buffer.alloc(W * H * 3); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = f(x / W, y / H, x, y); for (let k = 0; k < 3; k++) b[(y * W + x) * 3 + k] = Math.max(0, Math.min(255, c[k])); } return Buffer.concat([Buffer.from(`P6\n${W} ${H}\n255\n`), b]); };
const rumore = (x, y) => ((x * 73 ^ y * 151) % 17) - 8;
export const paesaggio = ppm((u, v, x, y) => { const r = rumore(x, y); if (v < .5) { const n = Math.sin(u * 14) * Math.sin(v * 22) > .6 ? 70 : 0; return [70 + 90 * v + n, 130 + 90 * v + n, 215 + n / 2]; } return [60 + 50 * v + r, 115 + 40 * (1 - v) + r, 40 + r]; });
export const notte = ppm((u, v, x, y) => { const luce = Math.exp(-((u - .7) ** 2 + (v - .6) ** 2) * 250) * 230, r = rumore(x, y) / 4; return [10 + luce + r, 12 + luce * .8 + r, 24 + luce * .45 + r]; });
