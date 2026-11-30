// The reading page: small physical behaviours on an otherwise plain document,
// and the switch into the game, which is only downloaded when someone asks for it.
import { buzz, isMuted, setMuted, sfx, unlock } from './audio';
import type { Game } from './game';
import './toys';

const root = document.documentElement;
const $ = <T extends HTMLElement>(s: string) => document.querySelector(s) as T;
const $$ = <T extends HTMLElement>(s: string) => Array.from(document.querySelectorAll<T>(s));
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Audio can only start from a gesture; the first one anywhere unlocks it.
addEventListener('pointerdown', unlock, { once: true, passive: true });
addEventListener('keydown', unlock, { once: true });

// ---- sound switch (one state, two buttons) ----------------------------------------
function paintSound(): void {
  $$('#sound, #g-sound').forEach((b) => b.setAttribute('aria-pressed', String(!isMuted())));
}
$$('#sound, #g-sound').forEach((b) => b.addEventListener('click', () => {
  unlock();
  setMuted(!isMuted());
  paintSound();
  if (!isMuted()) sfx.toggle(true);
}));
paintSound();

// ---- everything pressable ticks; links and buttons get a hover blip -----------------
$$('#page a, #page button').forEach((n) => {
  if (fine) n.addEventListener('pointerenter', () => sfx.hover());
  n.addEventListener('click', () => { if (!n.matches('[data-copy], .cheque, .row__top, [data-mode-set]')) sfx.press(); });
});

// ---- work rows: a preview that follows the cursor, and a click that opens the row -----
const peek = $('#peek');
const peekImg = peek.querySelector('img')!;
const pk = { x: 0, y: 0, tx: 0, ty: 0, on: false, raf: 0, r: 0 };
function peekLoop(): void {
  pk.x += (pk.tx - pk.x) * 0.16; pk.y += (pk.ty - pk.y) * 0.16;
  const vx = pk.tx - pk.x;
  pk.r += (Math.max(-6, Math.min(6, vx * 0.05)) - pk.r) * 0.12;
  peek.style.transform = `translate3d(${pk.x}px, ${pk.y}px, 0) rotate(${pk.r.toFixed(2)}deg)`;
  pk.raf = pk.on || Math.abs(vx) > 0.5 ? requestAnimationFrame(peekLoop) : 0;
}
$$<HTMLLIElement>('.row').forEach((row) => {
  const top = row.querySelector<HTMLButtonElement>('.row__top')!;
  const shot = row.dataset.shot;
  if (fine && shot) {
    row.addEventListener('pointerenter', (e) => {
      if (row.classList.contains('is-open')) return;
      peekImg.src = shot;
      pk.tx = e.clientX + 24; pk.ty = e.clientY - 150;
      if (!pk.on) { pk.x = pk.tx; pk.y = pk.ty + 18; }
      pk.on = true; peek.classList.add('is-on');
      if (!pk.raf) pk.raf = requestAnimationFrame(peekLoop);
    });
    row.addEventListener('pointermove', (e) => { pk.tx = Math.min(innerWidth - 400, e.clientX + 24); pk.ty = Math.max(70, Math.min(innerHeight - 250, e.clientY - 150)); });
    row.addEventListener('pointerleave', () => { pk.on = false; peek.classList.remove('is-on'); });
  }
  top.addEventListener('click', () => {
    const open = !row.classList.contains('is-open');
    row.classList.toggle('is-open', open);
    top.setAttribute('aria-expanded', String(open));
    pk.on = false; peek.classList.remove('is-on');
    if (open) sfx.paper(); else sfx.paperClose();
  });
});

// ---- cheques: pick one up to read its story ----------------------------------------
const cheques = $$<HTMLButtonElement>('button.cheque');
cheques.forEach((c) => c.addEventListener('click', () => {
  cheques.forEach((o) => o.setAttribute('aria-expanded', String(o === c)));
  $$('.podium').forEach((p) => { p.hidden = p.id !== `podium-${c.dataset.podium}`; });
  sfx.summit(cheques.indexOf(c) * 3 + 2);
}));

// ---- install commands --------------------------------------------------------------
$$<HTMLButtonElement>('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(b.dataset.copy!); b.textContent = 'Copied'; sfx.waypoint(); }
  catch { b.textContent = 'Select and copy'; }
  setTimeout(() => { b.textContent = 'Copy'; }, 1600);
}));

// ---- the paper models lean toward the pointer, and each makes its own sound -----------
const toySound: Record<string, () => void> = {
  horn: () => sfx.horn(), chime: () => sfx.arrive(8), paper: () => sfx.paper(), summit: () => sfx.summit(5), rover: () => sfx.honk('rover'), radio: () => sfx.honk('rover'),
};
$$<HTMLImageElement>('.toy').forEach((toy) => {
  toy.tabIndex = -1;
  if (toy.classList.contains('ch__obj')) return void toy.addEventListener('click', () => toySound[toy.dataset.toy ?? '']?.());
  toy.addEventListener('click', () => {
    toySound[toy.dataset.toy ?? '']?.();
    if (!reduced) toy.animate([{ transform: 'translateY(0) rotate(0)' }, { transform: 'translateY(-14px) rotate(-3deg)' }, { transform: 'translateY(0) rotate(1.5deg)' }, { transform: 'translateY(0) rotate(0)' }], { duration: 520, easing: 'cubic-bezier(.2,.9,.3,1.2)' });
  });
  if (!fine || reduced) return;
  toy.addEventListener('pointermove', (e) => {
    const r = toy.getBoundingClientRect();
    const dx = (e.clientX - r.left) / r.width - 0.5, dy = (e.clientY - r.top) / r.height - 0.5;
    toy.style.transform = `perspective(700px) rotateY(${dx * 14}deg) rotateX(${-dy * 14}deg) translateY(-4px)`;
  });
  toy.addEventListener('pointerleave', () => { toy.style.transform = ''; });
});

// ---- the hero model drifts a little with the pointer; its places can be picked ---------
const stage = $('#stage');
if (fine && !reduced) {
  const hero = $('.hero');
  hero.addEventListener('pointermove', (e) => {
    const r = hero.getBoundingClientRect();
    stage.style.setProperty('--px', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
    stage.style.setProperty('--py', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
  });
}
$$('.spot').forEach((s) => s.addEventListener('pointerenter', () => buzz(4)));

// ---- top bar: solid once the hero has passed; current section marked --------------------
const bar = $('.bar');
const links = $$<HTMLAnchorElement>('.bar__nav a');
new IntersectionObserver(([e]) => bar.classList.toggle('is-solid', !e.isIntersecting), { rootMargin: '-64px 0px 0px 0px' }).observe($('.hero'));
const targets = links.map((a) => document.querySelector<HTMLElement>(a.getAttribute('href')!));
let spyQueued = false;
const spy = () => {
  spyQueued = false;
  let here = -1;
  targets.forEach((t, i) => { if (t && t.getBoundingClientRect().top < innerHeight * 0.45) here = i; });
  links.forEach((a, i) => a.classList.toggle('is-here', i === here));
};
addEventListener('scroll', () => { if (!spyQueued) { spyQueued = true; requestAnimationFrame(spy); } }, { passive: true });

// ---- Read / Play ------------------------------------------------------------------
let game: Game | null = null;
let loading: Promise<Game> | null = null;
let scrollY0 = 0;
function paintMode(mode: string): void {
  $$<HTMLButtonElement>('.modes__b').forEach((b) => { const on = b.dataset.modeSet === mode; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
  $('#game').setAttribute('aria-hidden', String(mode !== 'game'));
  $('#page').toggleAttribute('inert', mode === 'game');
}
async function setMode(mode: 'page' | 'game'): Promise<void> {
  if (root.dataset.mode === mode) return;
  unlock();
  sfx.press();
  if (mode === 'game') {
    scrollY0 = scrollY;
    root.dataset.mode = 'game';
    paintMode('game');
    history.replaceState(null, '', '#play');
    if (!game) {
      root.classList.add('is-loading');
      try {
        loading ??= import('./game').then((m) => m.createGame((msg) => { $('#g-step').textContent = msg; }));
        game = await loading;
      } catch (err) {
        console.error(err);
        $('#g-step').textContent = 'This browser could not start the 3D view. The page has everything.';
        loading = null;
        return;
      }
      root.classList.remove('is-loading');
    }
    if (root.dataset.mode === 'game') game.enter();
  } else {
    game?.exit();
    root.dataset.mode = 'page';
    paintMode('page');
    history.replaceState(null, '', location.pathname);
    scrollTo(0, scrollY0);
  }
}
$$<HTMLElement>('[data-mode-set]').forEach((b) => b.addEventListener('click', () => void setMode(b.dataset.modeSet as 'page' | 'game')));
function syncModeFromHash(): void {
  void setMode(location.hash === '#play' ? 'game' : 'page');
}
addEventListener('hashchange', syncModeFromHash);
syncModeFromHash();
(window as unknown as { setMode: typeof setMode }).setMode = setMode;
