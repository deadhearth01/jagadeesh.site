// Dev helper: screenshot the running site. node scripts/look.mjs out.png [--w 1440] [--h 900] [--eval "js"] [--wait 1500] [--mobile]
import puppeteer from 'puppeteer-core';
const args = process.argv.slice(2);
const out = args[0];
const opt = (k, d) => { const i = args.indexOf('--' + k); return i > 0 ? args[i + 1] : d; };
const mobile = args.includes('--mobile');
const w = +opt('w', mobile ? 390 : 1440), h = +opt('h', mobile ? 844 : 900);
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage();
await page.setViewport({ width: w, height: h, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log('[' + m.type() + ']', m.text().slice(0, 300)); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message.slice(0, 400)));
await page.goto(opt('url', 'http://localhost:4321/'), { waitUntil: 'networkidle0', timeout: 60000 });
await page.evaluate(() => document.fonts.ready);
const steps = (opt('eval', '') || '').split(';;').filter(Boolean);
for (const s of steps) {
  if (s.startsWith('wait:')) await new Promise((r) => setTimeout(r, +s.slice(5)));
  else if (s.startsWith('key:')) { const [k, ms] = s.slice(4).split(','); await page.keyboard.down(k); await new Promise((r) => setTimeout(r, +ms || 100)); await page.keyboard.up(k); }
  else if (s.startsWith('click:')) { const [x, y] = s.slice(6).split(',').map(Number); await page.mouse.click(x, y); }
  else if (s.startsWith('shot:')) await page.screenshot({ path: s.slice(5) });
  else if (s.startsWith('full:')) await page.screenshot({ path: s.slice(5), fullPage: true });
  else if (s.startsWith('scroll:')) await page.evaluate((y) => window.scrollTo(0, y), +s.slice(7));
  else if (s.startsWith('hover:')) { const [x, y] = s.slice(6).split(',').map(Number); await page.mouse.move(x, y); }
  else if (s === 'game') { await page.evaluate(() => window.setMode('game')); await page.waitForFunction('window.island && !document.documentElement.classList.contains("is-loading")', { timeout: 40000 }).catch(() => console.log('game not ready')); }
  else { const r = await page.evaluate(s); if (r !== undefined) console.log('eval →', JSON.stringify(r)); }
}
await new Promise((r) => setTimeout(r, +opt('wait', 1200)));
await page.screenshot({ path: out });
await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 3000))]);
process.exit(0);
