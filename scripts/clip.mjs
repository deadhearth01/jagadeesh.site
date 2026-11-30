// Records a short looping clip of the real game for the page. node scripts/clip.mjs
import puppeteer from 'puppeteer-core';
import sharp from 'sharp';
import fs from 'node:fs';
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'] });
const page = await browser.newPage();
await page.setViewport({ width: 960, height: 600, deviceScaleFactor: 1 });
await page.goto('http://localhost:4321/story/', { waitUntil: 'networkidle0' });
await page.evaluate(() => window.setMode('game'));
await page.waitForFunction('window.island && !document.documentElement.classList.contains("is-loading")', { timeout: 60000 });
await new Promise((r) => setTimeout(r, 4600));
await page.addStyleTag({ content: '.g-top,.rail,.note,.g-hint,.g-toast,#labels,.grain{display:none!important}' });
fs.mkdirSync('.raw/clip', { recursive: true });
const record = async (name, n, gap) => {
  const frames = [];
  for (let i = 0; i < n; i++) { frames.push(await page.screenshot({ type: 'png' })); await new Promise((r) => setTimeout(r, gap)); }
  const small = await Promise.all(frames.map((f) => sharp(f).resize(720).toBuffer()));
  const info = await sharp(small, { join: { animated: true } }).webp({ quality: 62, effort: 4, loop: 0, delay: Array(n).fill(90) }).toFile(`public/story/${name}.webp`);
  await sharp(small[Math.floor(n / 2)]).webp({ quality: 80 }).toFile(`public/story/${name}-poster.webp`);
  console.log(name, n, 'frames', Math.round(info.size / 1024) + 'k');
};
await page.evaluate(() => window.island.travelTo(1));
await new Promise((r) => setTimeout(r, 1200));
await record('play-drive', 34, 40);
await new Promise((r) => setTimeout(r, 4000));
await page.evaluate(() => window.island.travelTo(5));
await new Promise((r) => setTimeout(r, 15000));
await page.evaluate(() => { window.island.jump(4); });
await new Promise((r) => setTimeout(r, 1500));
await page.evaluate(() => window.island.travelTo(5));
await new Promise((r) => setTimeout(r, 2500));
await record('play-climb', 34, 40);
await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 3000))]);
process.exit(0);
