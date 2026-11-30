// End-to-end drive test: be driven to every place in order and report what went wrong on the way.
import puppeteer from 'puppeteer-core';
const vehicle = +(process.argv[2] ?? 0);
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
await page.goto('http://localhost:4321/story/', { waitUntil: 'networkidle0' });
await page.evaluate(() => window.setMode('game'));
await page.waitForFunction('window.island && !document.documentElement.classList.contains("is-loading")', { timeout: 60000 });
await new Promise((r) => setTimeout(r, 4500));
if (vehicle) { await page.evaluate((v) => window.island.setVehicle(v), vehicle); await new Promise((r) => setTimeout(r, 1500)); }
let prev = { hops: 0, respawns: 0, lifts: 0 };
for (let i = 1; i <= 13; i++) {
  const t0 = Date.now();
  await page.evaluate((k) => window.island.travelTo(k), i);
  let st, ok = false;
  while (Date.now() - t0 < 70000) {
    await new Promise((r) => setTimeout(r, 500));
    st = await page.evaluate(() => window.island.state());
    if (st.near === i && !st.auto) { ok = true; break; }
  }
  console.log(`${String(i).padStart(2)} ${ok ? 'ok  ' : 'FAIL'} ${((Date.now() - t0) / 1000).toFixed(1)}s hops+${st.hops - prev.hops} respawns+${st.respawns - prev.respawns} lifts+${st.lifts - prev.lifts} up=${st.up} at ${st.x},${st.z}`);
  prev = st;
  if (process.argv[3]) await page.screenshot({ path: `.raw/leg-${i}.png` });
}
console.log('hops at:', (await page.evaluate(() => window.island.state())).hopAt.join(' | '));
console.log('errors:', errors.length ? errors : 'none');
await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 3000))]);
process.exit(0);
