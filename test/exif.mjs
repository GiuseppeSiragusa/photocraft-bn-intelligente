// Aggiunge dati di scatto EXIF a una JPEG di prova.
export function conExif(jpg, { iso, t, f, mm }) {
  const ent = [[0x829a, 5, t], [0x829d, 5, f], [0x8827, 3, iso], [0x9003, 2, '2026:07:14 13:20:00\0'], [0x920a, 5, [mm, 1]], [0xa405, 3, mm]];
  const b = Buffer.alloc(400); b.write('II*\0', 0, 'latin1'); b.writeUInt32LE(8, 4); b.writeUInt16LE(1, 8);
  b.writeUInt16LE(0x8769, 10); b.writeUInt16LE(4, 12); b.writeUInt32LE(1, 14); b.writeUInt32LE(26, 18);
  b.writeUInt16LE(ent.length, 26); let d = 200, p = 28;
  for (const [tag, ty, v] of ent) { b.writeUInt16LE(tag, p); b.writeUInt16LE(ty, p + 2); b.writeUInt32LE(ty === 2 ? v.length : 1, p + 4);
    if (ty === 3) b.writeUInt16LE(v, p + 8); else { b.writeUInt32LE(d, p + 8); if (ty === 2) { b.write(v, d, 'latin1'); d += v.length; } else { b.writeUInt32LE(v[0], d); b.writeUInt32LE(v[1], d + 4); d += 8; } } p += 12; }
  const body = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), b]), h = Buffer.from([0xff, 0xe1, 0, 0]); h.writeUInt16BE(body.length + 2, 2);
  return Buffer.concat([jpg.subarray(0, 2), h, body, jpg.subarray(2)]);
}
