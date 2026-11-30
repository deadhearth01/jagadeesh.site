// The small working things on the page. Each one demonstrates the paragraph it sits under.
import { buzz, sfx } from './audio';

const $ = <T extends HTMLElement>(s: string) => document.querySelector(s) as T;
const $$ = <T extends HTMLElement>(s: string) => Array.from(document.querySelectorAll<T>(s));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
// A missing element only switches off its own toy, never the page.
const guard = (fn: () => void) => { try { fn(); } catch (e) { console.warn('toy skipped', e); } };
const span = (cls: string, text: string) => { const s = document.createElement('span'); s.className = cls; s.textContent = text; return s; };

// ---- paper confetti -----------------------------------------------------------------
const cv = $<HTMLCanvasElement>('#confetti');
const cx = cv.getContext('2d')!;
interface Bit { x: number; y: number; vx: number; vy: number; r: number; vr: number; w: number; h: number; c: string; life: number }
let bits: Bit[] = [];
let running = false;
function fit(): void { const d = Math.min(2, devicePixelRatio); cv.width = innerWidth * d; cv.height = innerHeight * d; cx.setTransform(d, 0, 0, d, 0, 0); }
addEventListener('resize', fit); fit();
function frame(): void {
  cx.clearRect(0, 0, innerWidth, innerHeight);
  bits = bits.filter((b) => b.life > 0 && b.y < innerHeight + 40);
  for (const b of bits) {
    b.vy += 0.34; b.vx *= 0.985; b.x += b.vx; b.y += b.vy; b.r += b.vr; b.life -= 0.008;
    cx.save(); cx.translate(b.x, b.y); cx.rotate(b.r); cx.scale(1, Math.cos(b.r * 2.2)); // flutters like paper
    cx.globalAlpha = Math.min(1, b.life * 3); cx.fillStyle = b.c; cx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
    cx.restore();
  }
  if (bits.length) requestAnimationFrame(frame); else { running = false; cx.clearRect(0, 0, innerWidth, innerHeight); }
}
export function confetti(x: number, y: number, n = 46, colors = ['#f0502e', '#f5b31b', '#2b51e0', '#15183f', '#ffffff']): void {
  if (reduced) return;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.3, sp = 5 + Math.random() * 9;
    bits.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.36, w: 6 + Math.random() * 7, h: 4 + Math.random() * 5, c: colors[i % colors.length], life: 1 });
  }
  if (!running) { running = true; requestAnimationFrame(frame); }
}
const centre = (n: Element): [number, number] => { const r = n.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

// ---- the bar: your scroll is a rover on the route ---------------------------------------
const rover = $('#route-rover');
let ticking = false;
function progress(): void {
  ticking = false;
  const max = document.documentElement.scrollHeight - innerHeight;
  rover.style.setProperty('--p', String(max > 0 ? Math.min(1, scrollY / max) : 0));
}
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(progress); } }, { passive: true });
progress();

// ---- chapters read: the counter in the bar fills as the story goes by ------------------------
guard(() => {
  const read = new Set<string>();
  const foundEl = $('#found');
  const chapters = $$('.ch');
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting || read.has(e.target.id)) continue;
      read.add(e.target.id);
      foundEl.querySelector('b')!.textContent = `${String(read.size).padStart(2, '0')}/${chapters.length}`;
      foundEl.classList.add('is-on');
      foundEl.classList.remove('is-bump'); void foundEl.offsetWidth; foundEl.classList.add('is-bump');
      if (read.size > 1) sfx.note(read.size);
      if (read.size === chapters.length) setTimeout(() => { confetti(innerWidth / 2, innerHeight * 0.45, 130); sfx.summit(7); foundEl.querySelector('b')!.textContent = 'Story read'; }, 500);
    }
  }, { rootMargin: '-45% 0px -45% 0px' });
  chapters.forEach((c) => io.observe(c));
});

// ---- the scene at the top of each chapter drifts as it passes, like a model on a turntable ----
guard(() => {
  const arts = $$<HTMLElement>('.ch__art, .ch__obj');
  let queued = false;
  const move = () => {
    queued = false;
    for (const a of arts) {
      const r = a.parentElement!.getBoundingClientRect();
      if (r.bottom < -100 || r.top > innerHeight + 100) continue;
      const t = (r.top + r.height / 2 - innerHeight / 2) / innerHeight; // -1 above, +1 below
      a.style.setProperty('--drift', (t * -46).toFixed(1) + 'px');
      a.style.setProperty('--turn', (t * 1.6).toFixed(2) + 'deg');
    }
  };
  if (!reduced) { addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(move); } }, { passive: true }); move(); }
});

// ---- work rows play a scale as the pointer runs down them --------------------------------
if (fine) $$('.row').forEach((row, i) => row.addEventListener('pointerenter', () => sfx.note(i)));

// ---- networks: send a packet ---------------------------------------------------------------
guard(() => {
  const out = $('#net-out'), go = $<HTMLButtonElement>('#net-go');
  let seq = 0, busy = false;
  go.addEventListener('click', async () => {
    if (busy) return; busy = true;
    if (seq === 0) out.textContent = '$ ping island.local';
    for (let k = 0; k < 3; k++) {
      await wait(reduced ? 0 : 230);
      const ms = (8 + Math.random() * 22).toFixed(1);
      out.textContent += `\n64 bytes from 10.0.0.7: seq=${seq++} ttl=64 time=${ms} ms`;
      out.scrollTop = out.scrollHeight;
      sfx.coin(k);
    }
    if (seq > 8) { out.textContent = '$ ping island.local\n...\n' + out.textContent!.split('\n').slice(-3).join('\n'); }
    busy = false;
  });
});

// ---- agents: hand over the list -------------------------------------------------------------
guard(() => {
  const items = $$('#agent-list li'), go = $<HTMLButtonElement>('#agent-go');
  let busy = false;
  go.addEventListener('click', async () => {
    if (busy) return; busy = true;
    items.forEach((li) => li.classList.remove('is-done', 'is-doing'));
    go.textContent = 'Working';
    const t0 = performance.now();
    for (const [k, li] of items.entries()) {
      li.classList.add('is-doing');
      await wait(reduced ? 0 : 420 + Math.random() * 260);
      li.classList.replace('is-doing', 'is-done');
      sfx.coin(k * 2);
    }
    go.textContent = `Done in ${((performance.now() - t0) / 1000).toFixed(1)} s. Run it again`;
    sfx.arrive(6);
    confetti(...centre(go), 12);
    busy = false;
  });
});

// ---- hardware: a switch that does something ---------------------------------------------------
guard(() => {
  const sw = $<HTMLButtonElement>('#hw-switch'), read = $('#hw-read'), wrap = sw.parentElement!;
  sw.addEventListener('click', () => {
    const on = sw.getAttribute('aria-checked') !== 'true';
    sw.setAttribute('aria-checked', String(on));
    wrap.classList.toggle('is-on', on);
    read.textContent = on ? 'GPIO4 HIGH  wifi up' : 'GPIO4 LOW';
    sfx.toggle(on); buzz(on ? [10, 30, 10] : 8);
  });
});

// ---- Mitosis: one app becomes two ------------------------------------------------------------
guard(() => {
  const dock = $('#split-dock');
  const tints = ['#2b51e0', '#1f9e8f', '#f5b31b', '#f0502e', '#15183f'];
  const names = ['S', 'S²', 'S³', 'S⁴', 'S⁵'];
  const bind = (b: HTMLButtonElement) => b.addEventListener('click', () => {
    const n = dock.children.length;
    if (n >= 5) { sfx.thud(); dock.classList.remove('is-full'); void dock.offsetWidth; dock.classList.add('is-full'); return; }
    const c = b.cloneNode(true) as HTMLButtonElement;
    c.style.setProperty('--c', tints[n]);
    c.firstElementChild!.textContent = names[n];
    c.classList.add('is-new');
    dock.append(c); bind(c);
    sfx.swap(); buzz([8, 20, 8]);
  });
  bind(dock.querySelector('button')!);
  $('#split-reset').addEventListener('click', () => { while (dock.children.length > 1) dock.lastElementChild!.remove(); sfx.paperClose(); });
});

// ---- parda: a toy curtain ---------------------------------------------------------------------
guard(() => {
  const input = $<HTMLInputElement>('#parda-in'), out = $('#parda-out');
  let last = 0;
  function mask(text: string): string {
    const count: Record<string, number> = {}, seen = new Map<string, string>();
    const tag = (kind: string, raw: string) => { const k = kind + raw.toLowerCase(); if (!seen.has(k)) seen.set(k, `[${kind}_${(count[kind] = (count[kind] ?? 0) + 1)}]`); return seen.get(k)!; };
    return text
      .replace(/[\w.+-]+@[\w-]+\.[a-z]{2,}/gi, (m) => tag('EMAIL', m))
      .replace(/\b[\w.-]{2,}@[a-z]{2,}\b/gi, (m) => tag('UPI', m))
      .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/g, (m) => tag('PAN', m))
      .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, (m) => tag('CARD', m))
      .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, (m) => tag('AADHAAR', m))
      .replace(/(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g, (m) => tag('PHONE', m))
      .replace(/\b[A-Z][a-z]+(?:\s[A-Z][a-z]+)+\b/g, (m) => tag('NAME', m));
  }
  function paint(): void {
    const masked = mask(input.value);
    out.replaceChildren(...masked.split(/(\[[A-Z]+_\d+\])/).filter(Boolean).map((part) => (/^\[[A-Z]+_\d+\]$/.test(part) ? span('tag', part) : document.createTextNode(part))));
    const n = (masked.match(/\[[A-Z]+_\d+\]/g) ?? []).length;
    if (n > last) sfx.coin(n);
    last = n;
  }
  input.addEventListener('input', paint);
  paint();
});

// ---- PardaDB: same query, three people -----------------------------------------------------------
guard(() => {
  const views: Record<string, string[][]> = {
    admin: [['Asha Rao', '4111 1111 1111 1111', '₹82,450'], ['Imran Shaik', '5500 0000 0000 0004', '₹6,10,900']],
    support: [['A*** R**', '4111 •••• •••• 1111', 'hidden'], ['I**** S****', '5500 •••• •••• 0004', 'hidden']],
    analyst: [['tok_7f3a', 'tok_91bc', '₹50k to ₹1L'], ['tok_c02e', 'tok_44d7', '₹5L to ₹10L']],
  };
  const cells = $$('#roles-body td');
  const glyphs = '•*#01xtok_';
  function scramble(td: HTMLElement, to: string): void {
    if (reduced) { td.textContent = to; return; }
    let f = 0;
    const tick = () => {
      f++;
      td.textContent = to.split('').map((ch, i) => (i < f * 1.6 || ch === ' ' ? ch : glyphs[Math.floor(Math.random() * glyphs.length)])).join('');
      if (f * 1.6 < to.length) requestAnimationFrame(tick); else td.textContent = to;
    };
    tick();
  }
  $$<HTMLButtonElement>('.w-roles__tabs button').forEach((b) => b.addEventListener('click', () => {
    $$('.w-roles__tabs button').forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
    const rows = views[b.dataset.role!];
    cells.forEach((td, i) => { const to = rows[Math.floor(i / 3)][i % 3]; td.classList.toggle('is-masked', b.dataset.role !== 'admin'); scramble(td, to); });
    sfx.crate();
  }));
});

// ---- cheques: paper in the air ---------------------------------------------------------------------
$$<HTMLElement>('.cheque').forEach((c) => c.addEventListener('click', () => {
  const win = c.classList.contains('cheque--win');
  confetti(...centre(c), win ? 90 : 40, win ? ['#f5b31b', '#ffffff', '#15183f', '#f5b31b'] : undefined);
}));

// ---- path: the rover parks beside whichever year you are reading ----------------------------------------
guard(() => {
  const list = $('#path-list'), rov = list.querySelector<HTMLElement>('.path__rover')!;
  const rows = $$<HTMLLIElement>('#path-list li:not(.path__rover)');
  const park = (li: HTMLElement) => { rov.style.setProperty('--y', `${li.offsetTop + li.offsetHeight / 2}px`); };
  rows.forEach((li, i) => li.addEventListener('pointerenter', () => { park(li); sfx.note(rows.length - i); rov.classList.add('is-moving'); setTimeout(() => rov.classList.remove('is-moving'), 420); }));
  requestAnimationFrame(() => park(rows[0]));
});

// ---- the palindrome I could not write -----------------------------------------------------------------
guard(() => {
  const input = $<HTMLInputElement>('#pal-in'), out = $('#pal-out');
  let was = false;
  input.addEventListener('input', () => {
    const s = input.value.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (s.length < 2) { out.textContent = ''; out.className = ''; was = false; return; }
    const yes = s === [...s].reverse().join('');
    out.textContent = yes ? `Yes. “${input.value.trim()}” reads the same both ways.` : `No. Backwards it is “${[...s].reverse().join('')}”.`;
    out.className = yes ? 'is-yes' : 'is-no';
    if (yes && !was) { sfx.arrive(9); confetti(...centre(input), 22); }
    was = yes;
  });
});

// ---- copying the address ---------------------------------------------------------------------------------
$('#mail-copy')?.addEventListener('click', (e) => confetti(...centre(e.currentTarget as Element), 18, ['#ffffff', '#f5b31b', '#dbe4ff']));
