// Dev helper: one screenshot of each chapter's scene and one of its body.
import puppeteer from 'puppeteer-core';
const mobile = process.argv.includes('--mobile');
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--hide-scrollbars'] });
const page = await browser.newPage();
await page.setViewport(mobile ? { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { width: 1440, height: 900 });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message.slice(0, 160)));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('vibrate')) errs.push('console: ' + m.text().slice(0, 160)); });
await page.goto('http://localhost:4321/story/', { waitUntil: 'networkidle0' });
await page.evaluate(() => { document.querySelectorAll('img[loading=lazy]').forEach((i) => (i.loading = 'eager')); document.documentElement.style.scrollBehavior = 'auto'; });
const ids = await page.evaluate(() => [...document.querySelectorAll('.ch')].map((c) => c.id));
const pre = mobile ? 'mch' : 'ch';
for (const id of ids) {
  await page.evaluate((i) => { const e = document.getElementById(i); window.scrollTo(0, e.offsetTop - 60); }, id);
  await new Promise((r) => setTimeout(r, 700));
  await page.screenshot({ path: `.raw/${pre}-${id}-a.png` });
  await page.evaluate((i) => { const e = document.querySelector('#' + i + ' .ch__body'); window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 70); }, id);
  await new Promise((r) => setTimeout(r, 700));
  await page.screenshot({ path: `.raw/${pre}-${id}-b.png` });
}
console.log(ids.join(' '), '| errors:', errs.length ? errs : 'none');
await browser.close();
