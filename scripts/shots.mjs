// Captures above-the-fold screenshots of live sites into .raw/shots (source material for public/shots).
import puppeteer from 'puppeteer-core';
const sites = {
  avni: 'https://www.theavni.studio/',
  evanrios: 'https://www.evanriosprojects.com/',
  rioney: 'https://www.rioneyentertainment.in/',
  glowbiz: 'https://www.glowbizdisplays.com/',
  chams: 'https://www.chamsconstruction.com/',
  murams: 'https://www.muramsliving.com/',
  vijaya: 'https://vijayamilk.com/',
  beercartel: 'https://www.thebeercartel.in/',
  bunwigi: 'https://www.thebunwigi.com/',
  greedy: 'https://greedy-adventures.vercel.app/',
  sug: 'https://www.sugcreative.com/',
  mitosis: 'https://mitosis.theavni.studio/',
};
const only = process.argv.slice(2);
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--hide-scrollbars'],
});
for (const [name, url] of Object.entries(sites)) {
  if (only.length && !only.includes(name)) continue;
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  try {
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 45000 });
  } catch (e) { console.log(name, 'nav warn', e.message.slice(0, 80)); }
  await new Promise(r => setTimeout(r, 4500));
  await page.screenshot({ path: `.raw/shots/${name}.png` });
  console.log('ok', name);
  await page.close();
}
await browser.close();
