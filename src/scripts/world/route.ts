// The road. One graded ribbon from the landing to the signal mast, laid over the terraces the way a
// real road is cut and filled, so there is always a smooth line to drive and a bumpy island to leave it for.
import * as THREE from 'three';
import { STOPS } from '../../data/journey';
import type { Kind } from '../../data/journey';
import { NX, NZ, SITE_Y, WORLD, X0, Z0, groundY } from './height';

// Where a vehicle pulls up at each kind of place, relative to its centre.
export const PARK: Record<Kind, [number, number]> = {
  start: [2.6, 1.6], camp: [0.2, 5.8], tower: [0, 7.4], shed: [0.8, 5.6], library: [-1.6, 6.4], peak: [0.3, 4.3],
  lab: [0.8, 6.8], relay: [-1.6, 6.6], hq: [-1.2, 6.6], harbour: [4.0, 3.6], commons: [0, 5.6], mast: [1.4, 5.4],
};
// The road never cuts through a place. It comes in on one side, passes the parking spot in front
// (every sign faces the road), and leaves on the other. Points are relative to the place's centre.
const VIA: Record<Kind, { in: [number, number][]; out: [number, number][] }> = {
  start: { in: [], out: [[8, 2.2]] },
  camp: { in: [[-8, 5]], out: [[8.5, 5]] },
  tower: { in: [[-7.5, 5.6]], out: [[7.5, 5.6]] },
  shed: { in: [[-8, 5]], out: [[9.6, 5.6]] },
  library: { in: [[-7.5, 5.6]], out: [[9, 6]] },
  peak: { in: [[-7.5, 4.8]], out: [[7.5, 4.8]] },
  lab: { in: [[-8.5, 6.6]], out: [[8.5, 6.6]] },
  relay: { in: [[-8.5, 6.2]], out: [[7.5, 6]] },
  hq: { in: [[-9, 6]], out: [[9, 6]] },
  harbour: { in: [[-14.5, 4], [-5, 4.2]], out: [[4.1, -3.2], [4.6, -9.5]] },
  commons: { in: [[-8.5, 5.4]], out: [[8.5, 5.4]] },
  mast: { in: [[-6.5, 5.6]], out: [] },
};

export const park: THREE.Vector3[] = STOPS.map((s) => new THREE.Vector3(s.pos[0] + PARK[s.kind][0], SITE_Y[s.id], s.pos[1] + PARK[s.kind][1]));
const control: THREE.Vector3[] = STOPS.flatMap((s, i) => {
  const rel = (q: [number, number]) => new THREE.Vector3(s.pos[0] + q[0], 0, s.pos[1] + q[1]);
  return [...VIA[s.kind].in.map(rel), new THREE.Vector3(park[i].x, 0, park[i].z), ...VIA[s.kind].out.map(rel)];
});

export const SAMPLES = 1300;
const curve = new THREE.CatmullRomCurve3(control, false, 'centripetal');
export const route: THREE.Vector3[] = curve.getSpacedPoints(SAMPLES);
export const SEG = curve.getLength() / SAMPLES;
export const ROAD_HALF = 2.5;

// unit normals to the left of travel
const normal = route.map((_, k) => {
  const a = route[Math.max(0, k - 1)], b = route[Math.min(SAMPLES, k + 1)];
  const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
  return { x: dz / l, z: -dx / l };
});

// Grade the road: never below the ground across its width, and smooth along its length.
{
  const need = route.map((p, k) => {
    let y = -Infinity;
    for (const o of [-ROAD_HALF, -ROAD_HALF / 2, 0, ROAD_HALF / 2, ROAD_HALF]) y = Math.max(y, groundY(p.x + normal[k].x * o, p.z + normal[k].z * o));
    return y + 0.07;
  });
  let y = need.slice();
  for (let pass = 0; pass < 5; pass++) {
    const out = y.slice();
    const win = 13;
    for (let k = 0; k <= SAMPLES; k++) {
      let s = 0, n = 0;
      for (let j = Math.max(0, k - win); j <= Math.min(SAMPLES, k + win); j++) { s += y[j]; n++; }
      out[k] = Math.max(need[k], s / n);
    }
    y = out;
  }
  route.forEach((p, k) => { p.y = y[k]; });
}

export const stopSample = park.map((p) => nearestSample(p.x, p.z));
export function nearestSample(x: number, z: number): number {
  let best = 0, bd = Infinity;
  for (let k = 0; k <= SAMPLES; k++) { const d = (route[k].x - x) ** 2 + (route[k].z - z) ** 2; if (d < bd) { bd = d; best = k; } }
  return best;
}

// The road stamped onto the same grid as the island, so physics and scattering can ask about it cheaply.
const ROAD_Y = new Float32Array(NX * NZ);
const ROAD_W = new Float32Array(NX * NZ);
{
  const reach = ROAD_HALF + 1.5;
  for (let k = 0; k <= SAMPLES; k++) {
    const p = route[k];
    const i0 = Math.max(0, Math.floor((p.x - reach - X0) / WORLD.cell)), i1 = Math.min(NX - 1, Math.ceil((p.x + reach - X0) / WORLD.cell));
    const j0 = Math.max(0, Math.floor((p.z - reach - Z0) / WORLD.cell)), j1 = Math.min(NZ - 1, Math.ceil((p.z + reach - Z0) / WORLD.cell));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d = Math.hypot(X0 + i * WORLD.cell - p.x, Z0 + j * WORLD.cell - p.z);
      const w = d <= ROAD_HALF + 0.2 ? 1 : Math.max(0, 1 - (d - ROAD_HALF - 0.2) / 1.3);
      if (w > ROAD_W[j * NX + i]) { ROAD_W[j * NX + i] = w; ROAD_Y[j * NX + i] = p.y; }
    }
  }
}
/** Weight 0..1 of the road at a grid cell, and its surface height. */
export const roadAtCell = (i: number, j: number): [number, number] => [ROAD_W[j * NX + i], ROAD_Y[j * NX + i]];
export function onRoad(x: number, z: number): number {
  const i = Math.round((x - X0) / WORLD.cell), j = Math.round((z - Z0) / WORLD.cell);
  return i < 0 || j < 0 || i >= NX || j >= NZ ? 0 : ROAD_W[j * NX + i];
}

/** The ribbon itself, with card skirts down to the ground and a dashed centre line. */
export function buildRoad(surface: string, skirt: string, line: string): THREE.Group {
  const g = new THREE.Group();
  const pos: number[] = [], col: number[] = [], nor: number[] = [];
  const cS = new THREE.Color(surface), cK = new THREE.Color(skirt), cE = new THREE.Color('#FFFFFF');
  const quad = (a: number[], b: number[], c: number[], d: number[], cc: THREE.Color, n: number[]) => {
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let q = 0; q < 6; q++) { col.push(cc.r, cc.g, cc.b); nor.push(...n); }
  };
  const W = ROAD_HALF, E = 0.22;
  for (let k = 0; k < SAMPLES; k++) {
    const p = route[k], q = route[k + 1], n0 = normal[k], n1 = normal[k + 1];
    const L0 = [p.x + n0.x * W, p.y, p.z + n0.z * W], R0 = [p.x - n0.x * W, p.y, p.z - n0.z * W];
    const L1 = [q.x + n1.x * W, q.y, q.z + n1.z * W], R1 = [q.x - n1.x * W, q.y, q.z - n1.z * W];
    const l0 = [p.x + n0.x * (W - E), p.y + 0.004, p.z + n0.z * (W - E)], r0 = [p.x - n0.x * (W - E), p.y + 0.004, p.z - n0.z * (W - E)];
    const l1 = [q.x + n1.x * (W - E), q.y + 0.004, q.z + n1.z * (W - E)], r1 = [q.x - n1.x * (W - E), q.y + 0.004, q.z - n1.z * (W - E)];
    quad(L0, L1, R1, R0, cS, [0, 1, 0]);
    quad(L0, L1, l1, l0, cE, [0, 1, 0]); // kerb lines
    quad(r0, r1, R1, R0, cE, [0, 1, 0]);
    const drop = 1.6;
    quad(L0, L1, [L1[0], L1[1] - drop, L1[2]], [L0[0], L0[1] - drop, L0[2]], cK, [n0.x, 0, n0.z]);
    quad(R0, R1, [R1[0], R1[1] - drop, R1[2]], [R0[0], R0[1] - drop, R0[2]], cK, [-n0.x, 0, -n0.z]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  mesh.receiveShadow = true; mesh.castShadow = false;
  g.add(mesh);

  const dashes = new THREE.InstancedMesh(new THREE.BoxGeometry(1.15, 0.03, 0.16), new THREE.MeshBasicMaterial({ color: line }), Math.ceil(SAMPLES / 4));
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e = new THREE.Euler();
  let n = 0;
  for (let k = 2; k < SAMPLES - 2; k += 4) {
    const a = route[k - 1], b = route[k + 1], p = route[k];
    e.set(0, Math.atan2(-(b.z - a.z), b.x - a.x), Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z)), 'YZX');
    q4.setFromEuler(e);
    m4.compose(new THREE.Vector3(p.x, p.y + 0.02, p.z), q4, new THREE.Vector3(1, 1, 1));
    dashes.setMatrixAt(n++, m4);
  }
  dashes.count = n;
  g.add(dashes);
  return g;
}
