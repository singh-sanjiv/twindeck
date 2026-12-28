import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ASSETS_DIR = path.resolve(__dirname, '..', 'assets');
fs.mkdirSync(ASSETS_DIR, { recursive: true });

// Minimal CRC32 for PNG chunks
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  crcTable[n] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0; // filter: None
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
}

function sdRoundedBox(px, py, cx, cy, hx, hy, r) {
  const qx = Math.abs(px - cx) - hx + r;
  const qy = Math.abs(py - cy) - hy + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function blend(dst, idx, r, g, b, a) {
  const alpha = clamp(a, 0, 1);
  if (alpha <= 0) return;
  const inv = 1 - alpha;
  const dstA = dst[idx + 3] / 255;
  const outA = alpha + dstA * inv;
  if (outA <= 0) return;
  dst[idx]     = Math.round((r * alpha + dst[idx]     * dstA * inv) / outA);
  dst[idx + 1] = Math.round((g * alpha + dst[idx + 1] * dstA * inv) / outA);
  dst[idx + 2] = Math.round((b * alpha + dst[idx + 2] * dstA * inv) / outA);
  dst[idx + 3] = Math.round(outA * 255);
}

function renderIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const scale = size / 512;
  const aa = Math.max(1.2, 1.5 / scale);

  for (let y = 0; y < size; y++) {
    const py = (y + 0.5) / scale;
    for (let x = 0; x < size; x++) {
      const px = (x + 0.5) / scale;
      const idx = (y * size + x) * 4;

      // Outer rounded squircle container
      const dOuter = sdRoundedBox(px, py, 256, 256, 232, 232, 108);
      const outerAlpha = clamp(0.5 - dOuter / aa, 0, 1);
      if (outerAlpha > 0) {
        blend(rgba, idx, 19, 22, 28, outerAlpha); // #13161C
      }
      // Subtle border
      const dOuterBorder = Math.abs(dOuter) - 6;
      const borderAlpha = clamp(0.5 - dOuterBorder / aa, 0, 1);
      if (borderAlpha > 0) {
        blend(rgba, idx, 42, 49, 63, borderAlpha);
      }

      // Back card (white stroke)
      const dCard1 = sdRoundedBox(px, py, 202, 232, 94, 112, 34);
      const fill1 = clamp(0.5 - dCard1 / aa, 0, 1);
      if (fill1 > 0) blend(rgba, idx, 26, 32, 44, fill1);
      const stroke1 = clamp(0.5 - (Math.abs(dCard1) - 12) / aa, 0, 1);
      if (stroke1 > 0) blend(rgba, idx, 243, 245, 248, stroke1);

      // Front overlapping card (cobalt blue stroke)
      const dCard2 = sdRoundedBox(px, py, 310, 280, 94, 112, 34);
      const fill2 = clamp(0.5 - dCard2 / aa, 0, 1);
      if (fill2 > 0) blend(rgba, idx, 19, 22, 28, fill2);
      const stroke2 = clamp(0.5 - (Math.abs(dCard2) - 12) / aa, 0, 1);
      if (stroke2 > 0) blend(rgba, idx, 59, 130, 246, stroke2);

      // Emerald active dot inside front card
      const dDot = Math.hypot(px - 310, py - 280) - 24;
      const dotA = clamp(0.5 - dDot / aa, 0, 1);
      if (dotA > 0) blend(rgba, idx, 16, 185, 129, dotA);
    }
  }
  return encodePng(size, size, rgba);
}

function buildIco(pngBuffers, sizes) {
  const count = pngBuffers.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);     // reserved
  header.writeUInt16LE(1, 2);     // type = ICO
  header.writeUInt16LE(count, 4);

  const dirEntries = [];
  let offset = 6 + count * 16;

  for (let i = 0; i < count; i++) {
    const s = sizes[i];
    const buf = pngBuffers[i];
    const entry = Buffer.alloc(16);
    entry[0] = s >= 256 ? 0 : s;
    entry[1] = s >= 256 ? 0 : s;
    entry[2] = 0;
    entry[3] = 0;
    entry.writeUInt16LE(1, 4);  // color planes
    entry.writeUInt16LE(32, 6); // bpp
    entry.writeUInt32LE(buf.length, 8);
    entry.writeUInt32LE(offset, 12);
    dirEntries.push(entry);
    offset += buf.length;
  }

  return Buffer.concat([header, ...dirEntries, ...pngBuffers]);
}

const icon512 = renderIcon(512);
fs.writeFileSync(path.join(ASSETS_DIR, 'icon.png'), icon512);

const icoSizes = [16, 24, 32, 48, 64, 128, 256];
const icoPngs = icoSizes.map((s) => renderIcon(s));
fs.writeFileSync(path.join(ASSETS_DIR, 'icon.ico'), buildIco(icoPngs, icoSizes));

console.log(`Generated assets/icon.png (512x512) and assets/icon.ico (${icoSizes.join(', ')}px)`);
