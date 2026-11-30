// Screenshots of the live CHITTI site: desktop fold, two scrolled sections, and a phone view.
import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--hide-scrollbars'] });
const url = 'https://www.scorewithchitti.in/';
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 }).catch((e) => console.log('nav', e.message.slice(0, 80)));
await new Promise((r) => setTimeout(r, 4000));
const H = await page.evaluate(() => document.documentElement.scrollHeight);
console.log('height', H, await page.title());
await page.screenshot({ path: '.raw/shots/chitti-1.png' });
let n = 2;
for (const f of [0.22, 0.45, 0.7]) {
  await page.evaluate((y) => window.scrollTo(0, y), Math.round(H * f));
  await new Promise((r) => setTimeout(r, 1500));
  await page.screenshot({ path: `.raw/shots/chitti-${n++}.png` });
}
const m = await browser.newPage();
await m.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await m.goto(url, { waitUntil: 'networkidle2', timeout: 60000 }).catch(() => {});
await new Promise((r) => setTimeout(r, 3500));
await m.screenshot({ path: '.raw/shots/chitti-m1.png' });
await m.evaluate(() => window.scrollTo(0, 900));
await new Promise((r) => setTimeout(r, 1500));
await m.screenshot({ path: '.raw/shots/chitti-m2.png' });
await browser.close();
