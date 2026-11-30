// contact sheet: node scripts/sheet.mjs out.png [--cols 2] [--tw 720] file1 file2 ...
import sharp from 'sharp';
let a = process.argv.slice(2);
const out = a.shift();
let cols = 4, tw = 480;
while (a[0]?.startsWith('--')) { const k = a.shift(), v = +a.shift(); if (k === '--cols') cols = v; if (k === '--tw') tw = v; }
const meta = await sharp(a[0]).metadata();
const th = Math.round(tw * meta.height / meta.width);
const rows = Math.ceil(a.length / cols);
const tiles = await Promise.all(a.map(async (f, i) => ({
  input: await sharp(f).resize(tw, th, { fit: 'cover', position: 'top' }).png().toBuffer(),
  left: (i % cols) * tw, top: Math.floor(i / cols) * th,
})));
await sharp({ create: { width: cols * tw, height: rows * th, channels: 3, background: '#888' } }).composite(tiles).png().toFile(out);
