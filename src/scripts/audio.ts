// Every sound is synthesised in the browser: no audio files to download.
// Each kind of element has its own voice, and the same events drive haptics on phones.

type Ctx = AudioContext;
let ctx: Ctx | null = null;
let master: GainNode;
let engineGain: GainNode, engineFilter: BiquadFilterNode, engA: OscillatorNode, engB: OscillatorNode;
let seaGain: GainNode, windGain: GainNode, skidGain: GainNode;
let muted = false;
try { muted = localStorage.getItem('island-muted') === '1'; } catch { /* private mode */ }

const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31]; // major pentatonic, one step per stop
const hz = (semi: number, base = 196) => base * Math.pow(2, semi / 12);

function noiseBuffer(c: Ctx, seconds: number): AudioBuffer {
  const b = c.createBuffer(1, Math.floor(c.sampleRate * seconds), c.sampleRate);
  const d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.04 * w) / 1.04; d[i] = last * 3.2 + w * 0.12; }
  return b;
}

export function unlock(): void {
  if (ctx) { if (ctx.state === 'suspended') void ctx.resume(); return; }
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.9;
  const comp = ctx.createDynamicsCompressor();
  master.connect(comp).connect(ctx.destination);

  // engine: two detuned saws through a low-pass. Pitch and brightness follow speed.
  engineGain = ctx.createGain(); engineGain.gain.value = 0;
  engineFilter = ctx.createBiquadFilter(); engineFilter.type = 'lowpass'; engineFilter.frequency.value = 220; engineFilter.Q.value = 3;
  engA = ctx.createOscillator(); engA.type = 'sawtooth'; engA.frequency.value = 52;
  engB = ctx.createOscillator(); engB.type = 'square'; engB.frequency.value = 78.4;
  const bGain = ctx.createGain(); bGain.gain.value = 0.35;
  engA.connect(engineFilter); engB.connect(bGain).connect(engineFilter);
  engineFilter.connect(engineGain).connect(master);
  engA.start(); engB.start();

  // sea and wind: one looping noise bed each
  const bed = noiseBuffer(ctx, 4);
  const mkBed = (type: BiquadFilterType, f: number, q: number) => {
    const src = ctx!.createBufferSource(); src.buffer = bed; src.loop = true;
    const filt = ctx!.createBiquadFilter(); filt.type = type; filt.frequency.value = f; filt.Q.value = q;
    const g = ctx!.createGain(); g.gain.value = 0;
    src.connect(filt).connect(g).connect(master); src.start();
    return { g, filt };
  };
  const sea = mkBed('lowpass', 520, 0.4); seaGain = sea.g;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.13;
  const lfoGain = ctx.createGain(); lfoGain.gain.value = 240;
  lfo.connect(lfoGain).connect(sea.filt.frequency); lfo.start();
  windGain = mkBed('bandpass', 900, 1.6).g;
  skidGain = mkBed('bandpass', 1900, 5).g;
}

export function setMuted(m: boolean): void {
  muted = m;
  try { localStorage.setItem('island-muted', m ? '1' : '0'); } catch { /* private mode */ }
  if (ctx) master.gain.setTargetAtTime(m ? 0 : 0.9, ctx.currentTime, 0.03);
}
export const isMuted = () => muted;

// Each vehicle has its own engine note: base pitch, how far it climbs, how bright it gets, how loud.
const ENGINES: Record<string, [number, number, number, number]> = {
  rover: [46, 40, 520, 1], // electric whirr, low and even
  hatch: [58, 92, 900, 1.1], // revs out
  auto: [84, 70, 1300, 1.25], // two-stroke rattle
  cycle: [0, 0, 0, 0], // silent; the freewheel ticks instead
};
let engine = ENGINES.rover;
export function setEngine(kind: string): void { engine = ENGINES[kind] ?? ENGINES.rover; }

/** Continuous beds. speed 0..1, coast 0..1 (1 = at the water), height 0..1. */
export function ambience(speed: number, coast: number, height: number): void {
  if (!ctx) return;
  const t = ctx.currentTime;
  const [base, range, bright, vol] = engine;
  engineGain.gain.setTargetAtTime(speed > 0.02 ? (0.03 + speed * 0.05) * vol : 0, t, 0.08);
  engA.frequency.setTargetAtTime(base + speed * range, t, 0.1);
  engB.frequency.setTargetAtTime((base + speed * range) * 1.503, t, 0.1);
  engineFilter.frequency.setTargetAtTime(180 + speed * bright, t, 0.1);
  seaGain.gain.setTargetAtTime(0.05 + coast * 0.2, t, 0.5);
  windGain.gain.setTargetAtTime(height * 0.11, t, 0.5);
}
/** Tyres letting go: 0 is grip, 1 is a full slide. */
export function skidSound(amount: number): void {
  if (!ctx) return;
  skidGain.gain.setTargetAtTime(amount > 0.15 ? Math.min(0.11, amount * 0.12) : 0, ctx.currentTime, 0.05);
}
export function hush(): void {
  if (!ctx) return;
  const t = ctx.currentTime;
  engineGain.gain.setTargetAtTime(0, t, 0.05);
  skidGain.gain.setTargetAtTime(0, t, 0.05);
}

function tone(freq: number, dur: number, type: OscillatorType, vol: number, when = 0, slideTo?: number): void {
  if (!ctx || muted) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function burst(dur: number, type: BiquadFilterType, f0: number, f1: number, vol: number, when = 0, q = 0.8): void {
  if (!ctx || muted) return;
  const t = ctx.currentTime + when;
  const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx, dur + 0.05);
  const filt = ctx.createBiquadFilter(); filt.type = type; filt.Q.value = q;
  filt.frequency.setValueAtTime(f0, t); filt.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filt).connect(g).connect(master); src.start(t); src.stop(t + dur + 0.05);
}
/** A struck wooden bar: fundamental plus a short bright partial. */
function mallet(freq: number, vol = 0.22, when = 0): void {
  tone(freq, 0.9, 'sine', vol, when);
  tone(freq * 4, 0.12, 'sine', vol * 0.35, when);
  tone(freq * 10, 0.04, 'sine', vol * 0.12, when);
}

// ---- haptics --------------------------------------------------------------------
let iosSwitch: HTMLLabelElement | null = null;
export function buzz(pattern: number | number[]): void {
  try {
    if (navigator.vibrate) { navigator.vibrate(pattern); return; }
    // Safari on iPhone has no vibrate(), but toggling a native switch taps the Taptic Engine.
    if (!iosSwitch) {
      const id = 'haptic-switch';
      const input = document.createElement('input');
      input.type = 'checkbox'; input.id = id; input.setAttribute('switch', ''); input.tabIndex = -1; input.setAttribute('aria-hidden', 'true');
      iosSwitch = document.createElement('label');
      iosSwitch.htmlFor = id; iosSwitch.setAttribute('aria-hidden', 'true');
      const wrap = document.createElement('div');
      wrap.style.cssText = 'position:fixed;left:-99px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none';
      wrap.append(input, iosSwitch);
      document.body.append(wrap);
    }
    iosSwitch.click();
  } catch { /* haptics are a bonus */ }
}

// ---- one voice per kind of element ---------------------------------------------------
export const sfx = {
  /** pointer moves onto a control */
  hover: () => tone(1480, 0.035, 'sine', 0.035),
  /** a button is pressed */
  press: () => { tone(310, 0.07, 'triangle', 0.16, 0, 190); burst(0.03, 'highpass', 3200, 2400, 0.1); buzz(8); },
  /** a wheel climbs or drops one terrace */
  step: (up: boolean) => { tone(up ? 124 : 96, 0.07, 'sine', 0.14, 0, up ? 150 : 70); buzz(4); },
  /** the rover pulls up at place n */
  arrive: (n: number) => { const s = SCALE[n % SCALE.length]; mallet(hz(s), 0.2); mallet(hz(s + 7), 0.16, 0.11); buzz([10, 40, 16]); },
  /** a hackathon summit */
  summit: (n: number) => { const s = SCALE[n % SCALE.length]; [0, 4, 7, 12].forEach((k, i) => mallet(hz(s + k, 392), 0.16, i * 0.085)); tone(hz(s + 24, 392), 0.5, 'triangle', 0.05, 0.36); buzz([12, 30, 12, 30, 28]); },
  /** each vehicle's own horn */
  honk: (kind: string) => {
    if (kind === 'cycle') { tone(2090, 0.5, 'sine', 0.12); tone(3140, 0.35, 'sine', 0.05); tone(2090, 0.5, 'sine', 0.1, 0.16); buzz(8); }
    else if (kind === 'auto') { tone(330, 0.16, 'square', 0.07, 0, 300); tone(262, 0.22, 'square', 0.07, 0.17, 240); buzz([20, 30, 30]); }
    else if (kind === 'hatch') { tone(415, 0.34, 'square', 0.05); tone(523, 0.34, 'square', 0.05); buzz(40); }
    else { [0, 0.09, 0.18, 0.36].forEach((w, i) => tone(i === 3 ? 1320 : 990, i === 3 ? 0.16 : 0.05, 'square', 0.03, w)); buzz([8, 30, 8]); }
  },
  /** something loose gets knocked: pitch falls with weight */
  knock: (weight: number, hard: number) => { const v = Math.min(0.22, 0.05 + hard * 0.02); tone(520 - weight * 34, 0.08, 'triangle', v, 0, 180); burst(0.05, 'bandpass', 1400, 500, v * 0.7, 0, 2); buzz(Math.round(6 + hard * 2)); },
  /** a bicycle freewheel click */
  freewheel: () => tone(2600, 0.012, 'square', 0.018),
  /** a survey marker picked up: the note climbs while the streak holds */
  coin: (streak: number) => { const f = 880 * Math.pow(2, Math.min(12, streak) / 12); tone(f, 0.09, 'triangle', 0.1); tone(f * 1.5, 0.22, 'sine', 0.09, 0.07); buzz(7); },
  /** one bar of the scale: lists play a tune as the pointer runs down them */
  note: (i: number) => mallet(hz(SCALE[i % SCALE.length], 392), 0.08),
  /** changing vehicle */
  swap: () => { burst(0.2, 'bandpass', 400, 2400, 0.12, 0, 2); mallet(392, 0.14, 0.08); mallet(587, 0.14, 0.18); buzz([10, 30, 10]); },
  /** the wheels come back down after air */
  land: (hard: number) => { tone(84, 0.14, 'sine', Math.min(0.3, 0.1 + hard * 0.03), 0, 46); burst(0.1, 'lowpass', 600, 200, 0.1); buzz(Math.round(10 + hard * 3)); },
  /** the harbour */
  horn: () => { if (!ctx || muted) return; tone(98, 1.3, 'sawtooth', 0.07); tone(123.5, 1.3, 'sawtooth', 0.05); burst(1.3, 'lowpass', 300, 240, 0.05); buzz([60, 40, 90]); },
  /** a container is picked */
  crate: () => { tone(160, 0.12, 'square', 0.07, 0, 90); burst(0.09, 'bandpass', 900, 400, 0.14, 0, 3); buzz(14); },
  /** a field note slides open / shut */
  paper: () => { burst(0.26, 'highpass', 1800, 5200, 0.14); burst(0.1, 'bandpass', 700, 1400, 0.07, 0.05); buzz(10); },
  paperClose: () => { burst(0.18, 'highpass', 4800, 1500, 0.11); buzz(6); },
  /** the camera lifts to the whole map / drops back */
  lift: () => { burst(0.55, 'bandpass', 240, 1900, 0.1, 0, 1.4); tone(220, 0.5, 'sine', 0.05, 0, 520); buzz(12); },
  drop: () => { burst(0.5, 'bandpass', 1900, 220, 0.1, 0, 1.4); tone(520, 0.45, 'sine', 0.05, 0, 200); buzz(12); },
  /** the rover touches the shoreline */
  splash: () => { burst(0.35, 'lowpass', 1400, 300, 0.13); buzz(20); },
  /** the rover bumps a building */
  thud: () => { tone(72, 0.12, 'sine', 0.22, 0, 44); buzz(18); },
  /** radio chatter at the relay and the mast */
  radio: () => { [0, 0.09, 0.18, 0.36].forEach((w, i) => tone(i === 3 ? 1320 : 990, i === 3 ? 0.16 : 0.05, 'square', 0.03, w)); },
  /** a destination is set by clicking the ground */
  waypoint: () => { tone(660, 0.06, 'sine', 0.09); tone(990, 0.08, 'sine', 0.07, 0.05); buzz(6); },
  toggle: (on: boolean) => { tone(on ? 520 : 390, 0.07, 'triangle', 0.14); tone(on ? 780 : 260, 0.09, 'triangle', 0.1, 0.06); },
};
