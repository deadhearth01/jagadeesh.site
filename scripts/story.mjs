// Converts generated chapter scenes (.raw/story/*.png) into public/story/*.webp
import sharp from 'sharp';
import fs from 'node:fs';
fs.mkdirSync('public/story', { recursive: true });
for (const f of fs.readdirSync('.raw/story').filter((f) => f.endsWith('.png'))) {
  const i = await sharp(`.raw/story/${f}`).webp({ quality: 88 }).toFile(`public/story/${f.replace('.png', '.webp')}`);
  console.log(f, i.width, i.height, Math.round(i.size / 1024) + 'k');
}
