// The island as numbers: a continuous height field, read as flat terraces like a layered-paper model.
// No rendering code here, so the page can draw the same island as contour lines at build time.
import { STOPS } from '../../data/journey';

export const WORLD = { w: 300, d: 200, cell: 0.8, step: 0.3, lift: 0.2 };

export const NX = Math.round(WORLD.w / WORLD.cell) + 1;
export const NZ = Math.round(WORLD.d / WORLD.cell) + 1;
export const X0 = -WORLD.w / 2;
export const Z0 = -WORLD.d / 2;

// ---- deterministic value noise ------------------------------------------------
export function hash(ix: number, iz: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
const fade = (t: number) => t * t * (3 - 2 * t);
function vnoise(x: number, z: number): number {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = fade(x - ix), fz = fade(z - iz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}
export function fbm(x: number, z: number): number {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < 4; i++) { s += a * vnoise(x * f, z * f); a *= 0.5; f *= 2.03; }
  return s / 0.9375;
}
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Peak height in world units for a prize in rupees. ₹10,000 = 2.2 units. */
export const peakHeight = (prize: number) => (prize / 10000) * 2.2;

function rawHeight(x: number, z: number): number {
  const spine = 9 * Math.sin(x / 34);
  const ex = x / 131;
  const ez = (z - spine) / (58 + 9 * Math.sin(x / 21 + 1.3));
  const warp = (fbm(x * 0.021 + 11.3, z * 0.021 + 3.7) - 0.5) * 0.55;
  const m = 1 - Math.sqrt(ex * ex + ez * ez) + warp;
  let h = m > 0 ? Math.pow(m, 0.8) * 3.6 : m * 7;
  h += (fbm(x * 0.05 + 40, z * 0.05 + 9) - 0.5) * 3.0 * smooth(0.04, 0.45, m);
  for (const s of STOPS) {
    if (!s.prize) continue;
    const dx = x - s.pos[0], dz = z - s.pos[1];
    const sz = dz > 0 ? 15 : 7.5; // long southern shoulder, steep north face
    h += peakHeight(s.prize) * Math.exp(-(dx * dx) / (2 * 9.5 * 9.5) - (dz * dz) / (2 * sz * sz));
  }
  // the harbour cove
  const hb = STOPS.find((s) => s.kind === 'harbour')!;
  const cx = hb.pos[0] + 2, cz = hb.pos[1] + 17;
  h -= 5.5 * Math.exp(-(((x - cx) / 15) ** 2 + ((z - cz) / 8) ** 2));
  return h;
}

// ---- the grid -----------------------------------------------------------------
export const H = new Float32Array(NX * NZ);
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) H[j * NX + i] = rawHeight(X0 + i * WORLD.cell, Z0 + j * WORLD.cell);

/** Radius of level ground each kind of place needs. */
export const SITE_RADIUS: Record<string, number> = {
  start: 6, camp: 8, tower: 6, shed: 7, library: 7.5, peak: 5.6, lab: 8.5, relay: 6.5, hq: 9, harbour: 13, commons: 9, mast: 6,
};

// Level the ground under every place so buildings sit flat.
export const SITE_Y: Record<string, number> = {};
for (const s of STOPS) {
  const r = SITE_RADIUS[s.kind];
  let target = Math.max(0.62, rawHeight(s.pos[0], s.pos[1]));
  if (s.kind === 'harbour') target = 0.62;
  target = Math.floor(target / WORLD.step) * WORLD.step + WORLD.step * 0.5;
  const i0 = Math.floor((s.pos[0] - r * 1.9 - X0) / WORLD.cell), i1 = Math.ceil((s.pos[0] + r * 1.9 - X0) / WORLD.cell);
  const j0 = Math.floor((s.pos[1] - r * 1.9 - Z0) / WORLD.cell), j1 = Math.ceil((s.pos[1] + r * 1.9 - Z0) / WORLD.cell);
  for (let j = Math.max(0, j0); j <= Math.min(NZ - 1, j1); j++) {
    for (let i = Math.max(0, i0); i <= Math.min(NX - 1, i1); i++) {
      const x = X0 + i * WORLD.cell, z = Z0 + j * WORLD.cell;
      let d = Math.hypot(x - s.pos[0], z - s.pos[1]);
      if (s.kind === 'harbour') {
        // a straight quay edge on the south side
        const south = z - (s.pos[1] + 7.5);
        if (south > 0 && Math.abs(x - s.pos[0]) < r + 4) { H[j * NX + i] = Math.min(H[j * NX + i], -1.2 - south * 0.3); continue; }
      }
      const w = 1 - smooth(r, r * 1.9, d);
      if (w > 0) H[j * NX + i] = H[j * NX + i] * (1 - w) + target * w;
    }
  }
  SITE_Y[s.id] = Math.floor(target / WORLD.step) * WORLD.step + WORLD.lift;
}

/** Continuous height (negative = under water). */
export function heightAt(x: number, z: number): number {
  const gx = (x - X0) / WORLD.cell, gz = (z - Z0) / WORLD.cell;
  if (gx < 0 || gz < 0 || gx >= NX - 1 || gz >= NZ - 1) return -8;
  const i = Math.floor(gx), j = Math.floor(gz);
  const fx = gx - i, fz = gz - j;
  const a = H[j * NX + i], b = H[j * NX + i + 1], c = H[(j + 1) * NX + i], d = H[(j + 1) * NX + i + 1];
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

/** Height of the terrace top you would stand on. */
export function groundY(x: number, z: number): number {
  const h = heightAt(x, z);
  return Math.floor(Math.max(h, 0) / WORLD.step) * WORLD.step + WORLD.lift;
}
export const isLand = (x: number, z: number, margin = 0.12) => heightAt(x, z) > margin;
