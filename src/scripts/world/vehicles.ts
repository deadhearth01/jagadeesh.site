// The garage. Four vehicles, each with its own springs, weight and manners,
// and each modelled in the same card-and-ink language as the island.
import * as THREE from 'three';
import { box, cyl, group, sphere, torus } from './kit';
import { ACCENT, CARD, INK, MARIGOLD, PAPER, mat } from './palette';
import type { VehicleSpec } from './physics';

export interface VehicleModel {
  body: THREE.Group; // follows the chassis
  wheels: (THREE.Object3D | null)[]; // one per physics wheel; null for hidden stabilisers
  lean?: THREE.Group; // inner group a two-wheeler tips into corners
  bars?: THREE.Object3D; // handlebars / front fork that turn with the steering
  tail: THREE.Mesh[]; // brake lamps
}

export const SPECS: VehicleSpec[] = [
  {
    id: 'rover', name: 'Rover', blurb: 'Six-wheel drive. Slow, calm, climbs anything.',
    mass: 230, half: [1.15, 0.26, 0.6], lift: 0.3, axleY: -0.02,
    wheels: [-0.98, 0, 0.98].flatMap((x) => [-0.82, 0.82].map((z) => ({ x, z, r: 0.42, steer: x > 0 ? 1 : x < 0 ? -0.55 : 0, drive: true }))),
    engine: 4300, top: 11.5, steer: 0.5, rest: 0.4, stiff: 40, travel: 0.36, slip: 3.4, roll: 0.01,
  },
  {
    id: 'hatch', name: 'Hatchback', blurb: 'Quick and low. Mind the terraces.',
    mass: 270, half: [1.3, 0.28, 0.7], lift: 0.22, axleY: -0.04,
    wheels: [0.9, -0.86].flatMap((x) => [-0.74, 0.74].map((z) => ({ x, z, r: 0.36, steer: x > 0 ? 1 : 0, drive: true }))),
    engine: 5200, top: 19, steer: 0.52, rest: 0.3, stiff: 52, travel: 0.28, slip: 2.6, roll: 0.03,
  },
  {
    id: 'auto', name: 'Auto-rickshaw', blurb: 'Three wheels and a horn. Tips if you are rude to it.',
    mass: 190, half: [1.05, 0.3, 0.62], lift: 0.3, axleY: -0.04,
    wheels: [{ x: 0.98, z: 0, r: 0.3, steer: 1, drive: false }, { x: -0.72, z: -0.62, r: 0.3, steer: 0, drive: true }, { x: -0.72, z: 0.62, r: 0.3, steer: 0, drive: true }],
    engine: 3000, top: 13.5, steer: 0.68, rest: 0.3, stiff: 46, travel: 0.26, slip: 2.3, roll: 0.07,
  },
  {
    id: 'cycle', name: 'Cycle', blurb: 'Light, narrow, and leans into every corner.',
    mass: 70, half: [0.75, 0.22, 0.2], lift: 0.34, axleY: 0,
    wheels: [
      { x: 0.66, z: 0, r: 0.42, steer: 1, drive: false }, { x: -0.62, z: 0, r: 0.42, steer: 0, drive: true },
      { x: -0.1, z: -0.4, r: 0.42, steer: 0, drive: false, hidden: true }, { x: -0.1, z: 0.4, r: 0.42, steer: 0, drive: false, hidden: true },
    ],
    engine: 1150, top: 10.5, steer: 0.62, rest: 0.3, stiff: 44, travel: 0.24, slip: 2.8, roll: 0.0,
  },
];

/** Distance from the centre of mass down to the ground when the springs are settled. */
export const rideHeight = (s: VehicleSpec) => -s.axleY + s.rest * 0.82 + s.wheels[0].r;

function tyre(r: number, width: number, hub: string, treads = 6): THREE.Group {
  const g = new THREE.Group();
  const t = new THREE.CylinderGeometry(r, r, width, 22); t.rotateX(Math.PI / 2);
  const h = new THREE.CylinderGeometry(r * 0.5, r * 0.5, width + 0.02, 8); h.rotateX(Math.PI / 2);
  const tm = new THREE.Mesh(t, mat(INK)), hm = new THREE.Mesh(h, mat(hub));
  tm.castShadow = hm.castShadow = true;
  g.add(tm, hm);
  for (let k = 0; k < treads; k++) {
    const a = (k / treads) * Math.PI * 2;
    const b = new THREE.Mesh(new THREE.BoxGeometry(r * 0.24, r * 0.16, width + 0.03), mat('#34388C'));
    b.position.set(Math.cos(a) * r, Math.sin(a) * r, 0); b.rotation.z = a + Math.PI / 2;
    g.add(b);
  }
  return g;
}
function spoked(r: number): THREE.Group {
  const g = new THREE.Group();
  const rim = torus(r - 0.04, 0.045, INK, 0, 0, 0);
  g.add(rim);
  for (let k = 0; k < 8; k++) { const s = box(0.018, (r - 0.06) * 2, 0.018, CARD, 0, -(r - 0.06), 0); s.rotation.z = (k / 8) * Math.PI; g.add(s); }
  const hub = cyl(0.06, 0.06, 0.12, ACCENT, 8, 0, -0.06, 0); hub.rotation.x = Math.PI / 2; hub.position.set(0, 0, 0);
  g.add(hub);
  return g;
}
const lamp = (color: string) => new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.22), new THREE.MeshBasicMaterial({ color }));

function rover(s: VehicleSpec): VehicleModel {
  const b = new THREE.Group();
  const y0 = -rideHeight(s); // model is built from the ground up
  const g = group(
    box(2.3, 0.34, 1.26, PAPER, 0, 0.62, 0), box(2.42, 0.07, 1.36, INK, 0, 0.58, 0),
    box(1.5, 0.42, 1.0, PAPER, -0.22, 0.96, 0), box(0.5, 0.2, 0.9, ACCENT, 0.88, 0.96, 0),
    box(1.46, 0.06, 1.3, INK, -0.22, 1.4, 0), box(1.4, 0.012, 0.02, '#5560C8', -0.22, 1.461, 0),
  );
  for (let i = -2; i <= 2; i++) g.add(box(0.02, 0.012, 1.24, '#5560C8', -0.22 + i * 0.28, 1.461, 0));
  for (const side of [-1, 1]) g.add(box(2.1, 0.09, 0.07, INK, 0, 0.44, side * 0.7), box(0.09, 0.26, 0.07, INK, 0, 0.44, side * 0.7));
  // mast camera: the face
  const head = group(box(0.62, 0.36, 0.44, PAPER, 0, 0, 0), box(0.66, 0.06, 0.48, INK, 0, 0.34, 0));
  for (const side of [-1, 1]) {
    const lens = cyl(0.13, 0.13, 0.08, INK, 14, 0, 0, 0); lens.rotation.z = Math.PI / 2; lens.position.set(0.33, 0.17, side * 0.115);
    head.add(lens, sphere(0.045, '#FFFFFF', 0.375, 0.21, side * 0.115 - 0.03, 8));
  }
  head.position.set(0.55, 1.96, 0);
  g.add(cyl(0.06, 0.07, 0.62, INK, 8, 0.55, 1.38, 0), head, cyl(0.025, 0.03, 1.5, INK, 6, -0.86, 1.42, 0.42));
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, -0.36, 0, -0.62, -0.18, 0], 3)); pg.computeVertexNormals();
  const pennant = new THREE.Mesh(pg, new THREE.MeshLambertMaterial({ color: ACCENT, side: THREE.DoubleSide }));
  pennant.position.set(-0.86, 2.9, 0.42); pennant.castShadow = true;
  const head1 = lamp('#FFF3C4'); head1.scale.z = 2.2; head1.position.set(1.17, 0.92, 0);
  const t1 = lamp('#7A1F12'), t2 = lamp('#7A1F12'); t1.position.set(-1.17, 0.8, 0.4); t2.position.set(-1.17, 0.8, -0.4);
  g.add(pennant, head1, t1, t2);
  g.position.y = y0;
  b.add(g);
  b.userData.head = head; b.userData.pennant = pennant;
  return { body: b, wheels: s.wheels.map((w) => tyre(w.r, 0.3, MARIGOLD)), tail: [t1, t2] };
}

function hatch(s: VehicleSpec): VehicleModel {
  const b = new THREE.Group();
  const g = new THREE.Group();
  // side profile, extruded: bonnet, screen, roof, hatch
  const shape = new THREE.Shape();
  const P: [number, number][] = [[-1.42, 0.3], [1.42, 0.3], [1.46, 0.62], [1.1, 0.8], [0.42, 0.86], [0.02, 1.34], [-1.0, 1.36], [-1.34, 0.98], [-1.44, 0.7]];
  P.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  const shell = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 1.36, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }), mat(PAPER));
  shell.position.z = -0.68; shell.castShadow = true; shell.receiveShadow = true;
  g.add(shell);
  // glazing as inset ink panels
  const glass = new THREE.Shape();
  [[0.36, 0.9], [0.02, 1.27], [-0.94, 1.29], [-1.2, 0.98], [-1.1, 0.9]].forEach(([x, y], i) => (i ? glass.lineTo(x, y) : glass.moveTo(x, y)));
  const gl = new THREE.Mesh(new THREE.ExtrudeGeometry(glass, { depth: 1.5, bevelEnabled: false }), mat(INK));
  gl.position.z = -0.75;
  g.add(gl, box(0.06, 0.4, 1.5, PAPER, -0.42, 0.9, 0));
  const ws = box(0.04, 0.6, 1.16, INK, 0, 0, 0); ws.position.set(0.25, 1.1, 0); ws.rotation.z = 0.7; g.add(ws);
  g.add(box(2.96, 0.08, 1.5, INK, 0, 0.28, 0), box(0.5, 0.05, 1.3, ACCENT, -0.5, 1.39, 0));
  const h1 = lamp('#FFF3C4'), h2 = lamp('#FFF3C4'); h1.position.set(1.5, 0.62, 0.48); h2.position.set(1.5, 0.62, -0.48);
  const t1 = lamp('#7A1F12'), t2 = lamp('#7A1F12'); t1.position.set(-1.5, 0.84, 0.5); t2.position.set(-1.5, 0.84, -0.5);
  g.add(h1, h2, t1, t2, box(0.04, 0.16, 0.5, INK, 1.49, 0.44, 0));
  g.position.y = -rideHeight(s);
  b.add(g);
  return { body: b, wheels: s.wheels.map((w) => tyre(w.r, 0.26, CARD, 0)), tail: [t1, t2] };
}

function auto(s: VehicleSpec): VehicleModel {
  const b = new THREE.Group();
  const g = new THREE.Group();
  const YEL = MARIGOLD;
  // tub and nose
  g.add(box(1.5, 0.62, 1.3, YEL, -0.3, 0.3, 0), box(2.3, 0.07, 1.34, INK, -0.1, 0.28, 0));
  const nose = new THREE.Shape();
  [[0.44, 0.3], [1.16, 0.3], [1.24, 0.5], [0.96, 0.98], [0.44, 0.98]].forEach(([x, y], i) => (i ? nose.lineTo(x, y) : nose.moveTo(x, y)));
  const nm = new THREE.Mesh(new THREE.ExtrudeGeometry(nose, { depth: 0.84, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 }), mat(YEL));
  nm.position.z = -0.42; nm.castShadow = true;
  g.add(nm);
  // canopy on four posts, black like the real ones
  g.add(box(2.0, 0.1, 1.36, INK, -0.14, 1.78, 0), box(1.9, 0.16, 1.26, INK, -0.14, 1.66, 0));
  for (const [x, z] of [[0.7, 0.6], [0.7, -0.6], [-0.98, 0.6], [-0.98, -0.6]] as const) g.add(box(0.06, 0.8, 0.06, INK, x, 0.9, z));
  const ws = box(0.03, 0.72, 1.1, '#3B3F9E', 0, 0, 0); ws.position.set(0.84, 1.34, 0); ws.rotation.z = 0.26; g.add(ws);
  g.add(box(0.5, 0.5, 1.2, INK, -0.74, 0.92, 0), box(0.6, 0.12, 1.2, PAPER, -0.4, 0.92, 0)); // bench
  const bars = group(box(0.05, 0.05, 0.7, INK, 0, 0, 0), cyl(0.03, 0.03, 0.5, INK, 6, 0, -0.5, 0));
  bars.position.set(0.72, 1.16, 0); g.add(bars);
  const h1 = lamp('#FFF3C4'); h1.position.set(1.25, 0.72, 0); h1.scale.set(1, 1.4, 0.9);
  const t1 = lamp('#7A1F12'), t2 = lamp('#7A1F12'); t1.position.set(-1.06, 0.6, 0.5); t2.position.set(-1.06, 0.6, -0.5);
  g.add(h1, t1, t2, box(0.04, 0.2, 0.6, PAPER, -1.06, 0.36, 0));
  g.position.y = -rideHeight(s);
  b.add(g);
  return { body: b, wheels: s.wheels.map((w) => tyre(w.r, 0.22, CARD, 0)), bars, tail: [t1, t2] };
}

function cycle(s: VehicleSpec): VehicleModel {
  const b = new THREE.Group();
  const lean = new THREE.Group();
  const g = new THREE.Group();
  const tube = (x1: number, y1: number, x2: number, y2: number, color = INK, r = 0.035) => {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const m = cyl(r, r, len, color, 8, 0, 0, 0);
    m.position.set((x1 + x2) / 2, (y1 + y2) / 2, 0); m.rotation.z = Math.atan2(y2 - y1, x2 - x1) - Math.PI / 2;
    return m;
  };
  const R = 0.42;
  // diamond frame
  g.add(tube(-0.62, R, -0.1, R + 0.02), tube(-0.1, R, -0.28, 1.02), tube(-0.28, 1.02, 0.46, 1.06, ACCENT, 0.04), tube(-0.1, R, 0.46, 1.06, ACCENT, 0.04), tube(-0.62, R, -0.28, 1.02));
  g.add(tube(-0.28, 1.02, -0.32, 1.2), box(0.36, 0.06, 0.16, INK, -0.36, 1.2, 0)); // seat
  g.add(box(0.46, 0.04, 0.36, CARD, -0.74, 0.92, 0), tube(-0.62, R, -0.74, 0.92, INK, 0.02)); // rack
  const pedals = group(cyl(0.11, 0.11, 0.05, INK, 12, 0, -0.025, 0), box(0.03, 0.4, 0.03, INK, 0, -0.2, 0.12), box(0.14, 0.03, 0.1, CARD, 0, 0.18, 0.16), box(0.14, 0.03, 0.1, CARD, 0, -0.22, -0.16));
  pedals.children[0].rotation.x = Math.PI / 2; pedals.position.set(-0.1, R, 0);
  g.add(pedals);
  // fork and bars turn together
  const bars = group(tube(0, 0, 0.2, -0.66), box(0.05, 0.05, 0.66, INK, -0.02, 0.08, 0), box(0.12, 0.07, 0.1, CARD, -0.02, 0.06, 0.34), box(0.12, 0.07, 0.1, CARD, -0.02, 0.06, -0.34));
  const basket = group(box(0.34, 0.26, 0.42, CARD, 0.3, -0.22, 0)); bars.add(basket);
  bars.position.set(0.46, 1.08, 0);
  g.add(bars);
  const t1 = lamp('#7A1F12'); t1.scale.set(1, 0.7, 0.4); t1.position.set(-0.98, 0.9, 0);
  g.add(t1);
  g.position.y = -rideHeight(s);
  lean.add(g);
  b.add(lean);
  b.userData.pedals = pedals;
  const wheels: (THREE.Object3D | null)[] = s.wheels.map((w) => (w.hidden ? null : spoked(w.r)));
  return { body: b, wheels, lean, bars, tail: [t1] };
}

export function buildVehicle(s: VehicleSpec): VehicleModel {
  const m = s.id === 'rover' ? rover(s) : s.id === 'hatch' ? hatch(s) : s.id === 'auto' ? auto(s) : cycle(s);
  m.body.traverse((c) => { if ((c as THREE.Mesh).isMesh) c.castShadow = true; });
  return m;
}
