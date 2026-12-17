// Lê largura/altura de um WebP em public/ (para width/height no HTML).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const cache = new Map();

export function infoImagem(caminhoPublico, raiz = process.cwd()) {
  if (cache.has(caminhoPublico)) return cache.get(caminhoPublico);
  let info = null;
  try {
    const b = readFileSync(join(raiz, 'public', caminhoPublico));
    info = dimensoesWebp(b);
  } catch {
    info = null;
  }
  cache.set(caminhoPublico, info);
  return info;
}

export function dimensoesWebp(b) {
  if (b.length < 30 || b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WEBP') return null;
  const chunk = b.toString('ascii', 12, 16);
  if (chunk === 'VP8 ') {
    return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
  }
  if (chunk === 'VP8L') {
    const bits = b.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  if (chunk === 'VP8X') {
    return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) };
  }
  return null;
}
