// Modulo "Bianco e nero intelligente" per integrazione/avvia.mjs.
import { creaAzioni, creaSeguito } from './integrazione/ponte.mjs';
export const creaModulo = ({ pc, scambio, log }) => ({ nome: 'Bianco e nero intelligente', giro: creaSeguito(pc, scambio, log),
  async avvia() { const n = await creaAzioni(pc); if (n !== false) log(`Azioni aggiunte: ${n}`); return n !== false; } });
