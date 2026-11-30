// Dev helper: jump to each stop and shoot it, then build a contact sheet.
import { execSync } from 'node:child_process';
const ids = process.argv.slice(2).map(Number);
const list = ids.length ? ids : [...Array(14).keys()];
const steps = ['game', 'wait:900'];
for (const i of list) steps.push(`window.island.jump(${i})`, 'wait:1900', `shot:.raw/stop-${i}.png`);
execSync(`node scripts/look.mjs .raw/last.png --url http://localhost:4321/story/ --w 1200 --h 750 --wait 100 --eval "${steps.join(';;')}"`, { stdio: 'inherit' });
