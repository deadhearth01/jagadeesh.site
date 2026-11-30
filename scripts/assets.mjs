// Converts source screenshots into public/shots/*.webp
import sharp from 'sharp';
const src = {
  avni: '.raw/shots/avni.png', evanrios: '.raw/shots/evanrios.png', rioney: '.raw/shots/rioney.png',
  glowbiz: '.raw/shots/glowbiz.png', chams: '.raw/shots/chams.png', murams: '.raw/shots/murams.png',
  vijaya: '.raw/shots/vijaya.png', beercartel: '.raw/shots/beercartel.png', bunwigi: '.raw/shots/bunwigi.png',
  greedy: '.raw/shots/greedy.png', sug: '.raw/shots/sug.png', 'mitosis-site': '.raw/shots/mitosis.png',
  pardadb: '/Volumes/SSD_1TB/DEV/hackathons/ap-mega-hackathon-2026/pardadb/shots/shot_scan.png',
  'pardadb-guard': '/Volumes/SSD_1TB/DEV/hackathons/ap-mega-hackathon-2026/pardadb/shots/shot_guard.png',
  mitosis: '/Volumes/SSD_1TB/DEV/mac-apps/app-cloner/Assets/Screenshots/clone-light.png',
  chitti: '/Volumes/SSD_1TB/clients/chitti/design-files/CHITTI cover.png',
  icepass: '/Volumes/SSD_1TB/clients/icepass/.work/shots/desktop-hero-1.png',
  gni: '/Volumes/SSD_1TB/clients/gni/design/v2/renders/board-00.png',
  avnix: '/Volumes/SSD_1TB/clients/AvniX/dev/restaurants-software/.playwright-mcp/l-dark.png',
  parda: '/Volumes/SSD_1TB/DEV/pii/assets/logo/parda-logo.png',
};
for (const [k, f] of Object.entries(src)) {
  try {
    const i = await sharp(f).resize({ width: 1200, withoutEnlargement: true }).webp({ quality: 80 }).toFile(`public/shots/${k}.webp`);
    console.log(k, i.width, i.height, Math.round(i.size / 1024) + 'k');
  } catch (e) { console.log('FAIL', k, e.message); }
}
