// One model per place on the island. Each is built from the kit, at human-readable scale:
// the rover is about 2.4 units long, a door is about 1.6 tall.
import * as THREE from 'three';
import type { Stop } from '../../data/journey';
import type { Solid } from './physics';
import { at, board, box, cyl, flag, group, label, panel, printed, prism, profile, sphere, torus, FONT_SANS, FONT_MONO } from './kit';
import { ACCENT, CARD, INK, MARIGOLD, PAPER, SAGE, SEA, TINTS, mat } from './palette';

export interface Landmark {
  group: THREE.Group;
  tick?: (t: number, dt: number) => void;
  solid: Solid[]; // what a vehicle cannot pass through, in the landmark's own coordinates
  top: number; // where the map label floats
  cloth: THREE.Mesh[];
}

const GLASS = '#2A2F86';
const SHADE = CARD;
const SIGNAL = ACCENT;
// The model keeps to card, ink and one accent. These two stand in where a second tone is needed.
const TEAL = '#D5D9E8';
const BLUE = '#C4C9E2';
const loader = new THREE.TextureLoader();
function photo(src: string): THREE.Texture {
  const t = loader.load(src);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const rupees = (n: number) => '₹' + n.toLocaleString('en-IN');

function windows(g: THREE.Group, w: number, y: number, z: number, n: number, h = 0.7, face: 1 | -1 = 1) {
  const gap = w / n;
  for (let i = 0; i < n; i++) g.add(box(gap * 0.56, h, 0.06, GLASS, -w / 2 + gap * (i + 0.5), y, z + face * 0.02));
}

// ---- 0. Landing ------------------------------------------------------------------
function landing(): Landmark {
  const g = new THREE.Group();
  g.add(cyl(4.6, 4.6, 0.1, PAPER, 40, 0, 0, 0), torus(4.1, 0.09, MARIGOLD, 0, 0.11, 0).rotateX(Math.PI / 2));
  g.add(torus(2.2, 0.06, INK, 0, 0.11, 0).rotateX(Math.PI / 2));
  // lander it arrived in
  const lander = new THREE.Group();
  lander.add(cyl(1.5, 1.9, 0.5, PAPER, 8, 0, 1.0, 0), cyl(1.0, 1.5, 0.9, SHADE, 8, 0, 1.5, 0), cyl(0.35, 1.0, 0.5, MARIGOLD, 8, 0, 2.4, 0));
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const leg = box(0.1, 1.5, 0.1, INK, 0, 0, 0);
    leg.position.set(Math.cos(a) * 1.9, 0.62, Math.sin(a) * 1.9);
    leg.rotation.z = -Math.cos(a) * 0.5;
    leg.rotation.x = Math.sin(a) * 0.5;
    lander.add(leg, cyl(0.3, 0.3, 0.08, INK, 10, Math.cos(a) * 2.25, 0.02, Math.sin(a) * 2.25));
  }
  const ramp = box(2.6, 0.08, 1.5, SHADE, 2.4, 0.5, 0);
  ramp.rotation.z = -0.36;
  lander.add(ramp);
  at(lander, -3.2, 0, -1.6, 0.2);
  g.add(lander);
  // a painted arrow pointing east
  const arrow = panel(5, 1.6, printed(5, 1.6, (c, w, h) => {
    c.strokeStyle = SIGNAL; c.lineWidth = 0.22; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(0.4, h / 2); c.lineTo(w - 0.5, h / 2); c.moveTo(w - 1.2, h / 2 - 0.5); c.lineTo(w - 0.5, h / 2); c.lineTo(w - 1.2, h / 2 + 0.5); c.stroke();
  }), { transparent: true });
  arrow.rotation.x = -Math.PI / 2;
  arrow.position.set(7.4, 0.06, 1.4);
  arrow.rotation.z = 0.5;
  g.add(arrow);
  const sign = at(board(3.4, 1.0, label('Drive east', { w: 3.4, h: 1.0, size: 0.5, weight: 800 }), 1.5), 3.6, 0, -4.2, -0.25);
  g.add(sign);
  return { group: g, solid: [{ x: -3.2, z: -1.6, r: 2.3, h: 4 }, { x: 3.6, z: -4.2, w: 3.7, d: 0.3, ry: -0.25, h: 3 }], top: 5, cloth: [] };
}

// ---- 1. Base camp (Rover Club) ------------------------------------------------------
function camp(): Landmark {
  const g = new THREE.Group();
  // hangar with a barrel roof
  const roofPts: [number, number][] = [];
  for (let k = 0; k <= 14; k++) { const a = Math.PI - (k / 14) * Math.PI; roofPts.push([Math.cos(a) * 3.2, Math.sin(a) * 2.2]); }
  const roof = profile(roofPts, 6.4, PAPER);
  roof.position.set(-2.6, 1.5, -2.4);
  g.add(box(6.4, 1.5, 6.4, PAPER, -2.6, 0, -2.4), roof);
  g.add(box(3.4, 2.5, 0.1, GLASS, -2.6, 0, 0.82)); // open door
  for (let k = 0; k < 5; k++) g.add(box(3.4, 0.05, 0.12, '#4A50B0', -2.6, 0.5 + k * 0.42, 0.84));
  for (let k = 0; k < 4; k++) g.add(box(6.5, 0.05, 0.06, INK, -2.6, 1.5, -5.2 + k * 1.9));
  g.add(box(6.6, 0.12, 6.6, INK, -2.6, 0, -2.4));
  // test ramp: a real wedge, and the physics agrees
  const wedge = profile([[-1.7, 0], [1.7, 0], [1.7, 1.0]], 2.2, PAPER);
  wedge.position.set(7.4, 0, -3.6);
  const stripes = at(box(3.5, 0.02, 0.3, SIGNAL, 0, 0, 0), 7.4, 0.52, -3.6);
  stripes.rotation.z = Math.atan2(1.0, 3.4);
  g.add(wedge, stripes, stripes.clone().translateZ(0.7), stripes.clone().translateZ(-0.7));
  // a second rover on the bench
  const bench = group(box(2.6, 0.9, 1.5, SHADE, 0, 0, 0), box(2.8, 0.1, 1.7, INK, 0, 0.9, 0), box(1.6, 0.3, 0.9, PAPER, 0, 1.2, 0));
  for (const s of [-1, 1]) for (const x of [-0.6, 0, 0.6]) {
    const w = cyl(0.22, 0.22, 0.16, INK, 12, x, 1.0, s * 0.55); w.rotation.x = Math.PI / 2; w.position.y = 1.22; bench.add(w);
  }
  at(bench, 3.4, 0, 3.4, 0.3);
  g.add(bench);
  // crates, cones, tent
  const f = at(flag(5.2, MARIGOLD), 2.4, 0, -4.6);
  g.add(f);
  g.add(at(board(3.2, 0.9, label('GITAM Rover Club', { w: 3.2, h: 0.9, size: 0.36, weight: 800 }), 0.8), -2.6, 0, 3.6, 0));
  return { group: g, solid: [{ x: -2.6, z: -2.4, w: 6.7, d: 6.7, h: 4.4 }, { x: 3.4, z: 3.4, w: 2.9, d: 1.8, ry: 0.3, h: 1.6 }, { x: -2.6, z: 3.6, w: 3.5, d: 0.3, h: 2.2 }, { x: 2.4, z: -4.6, r: 0.16, h: 5 }], top: 6.6, cloth: [f.userData.cloth] };
}

// ---- 2. Watchtower (security) -------------------------------------------------------
function tower(): Landmark {
  const g = new THREE.Group();
  g.add(cyl(1.5, 1.9, 0.5, INK, 8), cyl(0.9, 1.3, 5.6, PAPER, 8, 0, 0.5, 0));
  for (let k = 0; k < 4; k++) g.add(cyl(1.0 - k * 0.09 + 0.06, 1.0 - k * 0.09 + 0.06, 0.06, INK, 8, 0, 1.4 + k * 1.2, 0));
  g.add(cyl(2.1, 1.0, 0.5, SHADE, 8, 0, 6.1, 0), cyl(1.9, 1.9, 1.3, GLASS, 8, 0, 6.6, 0), cyl(2.3, 2.3, 0.14, INK, 8, 0, 7.9, 0), cyl(0, 2.2, 0.9, SIGNAL, 8, 0, 8.04, 0));
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + Math.PI / 8; g.add(box(0.08, 1.3, 0.08, PAPER, Math.cos(a) * 1.92, 6.6, Math.sin(a) * 1.92)); }
  // radar dish that sweeps
  const dish = new THREE.Group();
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.9, 18, 8, 0, Math.PI * 2, 0, 1.0), new THREE.MeshLambertMaterial({ color: PAPER, side: THREE.DoubleSide }));
  bowl.rotation.z = Math.PI / 2; bowl.position.set(-0.55, 0.5, 0); bowl.castShadow = true;
  dish.add(bowl, cyl(0.03, 0.03, 0.8, INK, 6, 0, 0, 0).rotateZ(Math.PI / 2).translateY(-0.1), sphere(0.09, SIGNAL, 0.3, 0.5, 0, 8));
  dish.position.set(0, 9.0, 0);
  g.add(cyl(0.07, 0.07, 0.5, INK, 6, 0, 8.9, 0), dish);
  // fence with a gate, and a padlock
  const fence: Solid[] = [];
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    if (k === 3 || k === 4) continue;
    g.add(box(0.1, 0.9, 0.1, INK, Math.cos(a) * 4.6, 0, Math.sin(a) * 4.6));
    const rail = box(2.08, 0.06, 0.05, INK, 0, 0, 0);
    const a2 = a + Math.PI / 14;
    rail.position.set(Math.cos(a2) * 4.55, 0.7, Math.sin(a2) * 4.55); rail.rotation.y = -a2 + Math.PI / 2;
    if (k !== 2) { g.add(rail, rail.clone().translateY(-0.35)); fence.push({ x: Math.cos(a2) * 4.55, z: Math.sin(a2) * 4.55, w: 2.15, d: 0.22, ry: -a2 + Math.PI / 2, h: 1.3 }); }
  }
  const lock = group(box(1.0, 0.8, 0.4, MARIGOLD, 0, 0, 0), torus(0.3, 0.07, INK, 0, 0.84, 0), box(0.12, 0.26, 0.42, INK, 0, 0.26, 0));
  at(lock, 3.0, 0, 3.4, -0.6);
  g.add(lock);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshBasicMaterial({ color: SIGNAL }));
  beacon.position.set(0, 9.0, 0);
  g.add(beacon);
  return {
    group: g, solid: [{ x: 0, z: 0, r: 1.95, h: 10 }, { x: 3.0, z: 3.4, w: 1.1, d: 0.5, ry: -0.6, h: 1.4 }, ...fence], top: 10.4, cloth: [],
    tick: (t) => { dish.rotation.y = t * 0.9; (beacon.material as THREE.MeshBasicMaterial).color.set(Math.sin(t * 4) > 0.2 ? SIGNAL : '#7A1F2A'); },
  };
}

// ---- 3. Drawing shed (clients) ------------------------------------------------------
function shed(): Landmark {
  const g = new THREE.Group();
  g.add(box(7.2, 2.6, 4.6, PAPER, -1.4, 0, -2.2), box(7.4, 0.12, 4.8, INK, -1.4, 0, -2.2));
  for (let k = 0; k < 3; k++) {
    const saw = profile([[0, 0], [2.4, 0], [0, 1.5]], 4.6, k === 1 ? SHADE : PAPER);
    saw.rotation.y = Math.PI; saw.position.set(-5 + 2.4 * (k + 1) + 0, 2.6, -2.2);
    g.add(saw, box(0.05, 1.3, 4.2, GLASS, -5 + 2.4 * (k + 1) + 0.03, 2.66, -2.2));
  }
  windows(g, 4.4, 0.9, 0.1, 4, 1.1);
  g.add(box(1.2, 1.9, 0.08, MARIGOLD, -4.2, 0, 0.12));
  // an easel carrying a website wireframe
  const wire = printed(3.2, 2.2, (c, w, h) => {
    c.fillStyle = PAPER; c.fillRect(0, 0, w, h);
    c.fillStyle = INK; c.fillRect(0, 0, w, 0.28);
    for (const [i, col] of [SIGNAL, MARIGOLD, TEAL].entries()) { c.fillStyle = col; c.beginPath(); c.arc(0.2 + i * 0.2, 0.14, 0.055, 0, 7); c.fill(); }
    c.fillStyle = INK; c.fillRect(0.3, 0.6, 1.5, 0.18); c.fillRect(0.3, 0.88, 1.1, 0.18);
    c.fillStyle = '#C9CCE6'; c.fillRect(0.3, 1.24, 1.3, 0.07); c.fillRect(0.3, 1.38, 1.0, 0.07);
    c.fillStyle = SIGNAL; c.fillRect(0.3, 1.62, 0.7, 0.24);
    c.fillStyle = MARIGOLD; c.fillRect(2.0, 0.55, 0.95, 1.35);
    c.strokeStyle = INK; c.lineWidth = 0.03; c.strokeRect(2.0, 0.55, 0.95, 1.35);
    c.beginPath(); c.moveTo(2.0, 0.55); c.lineTo(2.95, 1.9); c.moveTo(2.95, 0.55); c.lineTo(2.0, 1.9); c.stroke();
  });
  const easel = board(3.2, 2.2, wire, 0.9);
  easel.rotation.x = -0.12;
  g.add(at(easel, 3.9, 0, 0.6, -0.5));
  // a pencil the size of a tree
  const pencil = group(cyl(0.3, 0.3, 4.2, MARIGOLD, 6, 0, 0.7, 0), cyl(0.3, 0, 0.7, '#E8C9A0', 6, 0, 0, 0).rotateX(Math.PI).translateY(-0.7), cyl(0.31, 0.31, 0.22, SHADE, 6, 0, 4.9, 0), cyl(0.3, 0.3, 0.4, SIGNAL, 6, 0, 5.12, 0));
  pencil.children[1].position.y = 0.35;
  pencil.add(cyl(0.08, 0, 0.18, INK, 6, 0, 0, 0));
  (pencil.children[pencil.children.length - 1] as THREE.Mesh).rotation.x = Math.PI;
  pencil.children[pencil.children.length - 1].position.y = 0.09;
  pencil.rotation.z = -0.42; pencil.position.set(5.6, 0.1, 3.6);
  g.add(pencil);
  // swatches drying on a line
  g.add(box(0.08, 2.2, 0.08, INK, -5.6, 0, 2.4), box(0.08, 2.2, 0.08, INK, -1.6, 0, 3.4), at(box(4.2, 0.03, 0.03, INK, 0, 0, 0), -3.6, 2.1, 2.9, -0.245));
  for (const [i, col] of [SIGNAL, TEAL, MARIGOLD, INK].entries()) g.add(at(box(0.6, 0.8, 0.03, col, 0, 0, 0), -5.0 + i * 0.9, 1.3, 2.55 + i * 0.225, -0.245));
  return { group: g, solid: [{ x: -1.4, z: -2.2, w: 7.5, d: 4.9, h: 4.6 }, { x: 3.9, z: 0.6, w: 3.5, d: 0.5, ry: -0.5, h: 3.4 }, { x: 6.6, z: 3.6, r: 0.75, h: 4.6 }, { x: -5.6, z: 2.4, r: 0.14, h: 2.2 }, { x: -1.6, z: 3.4, r: 0.14, h: 2.2 }], top: 6.4, cloth: [] };
}

// ---- 4. The library (CHITTI) -------------------------------------------------------
function library(): Landmark {
  const g = new THREE.Group();
  const book = (w: number, h: number, d: number, cover: string, y: number, ry: number, dx = 0, dz = 0) => {
    const b = group(box(w, h, d, cover, 0, 0, 0), box(w - 0.3, h - 0.3, d + 0.02, PAPER, 0.16, 0.15, 0), box(0.14, h + 0.02, d + 0.04, INK, -w / 2 + 0.07, -0.01, 0));
    for (let k = 1; k < 4; k++) b.add(box(w - 0.3, 0.02, d + 0.04, '#C9CCE6', 0.16, 0.15 + (k * (h - 0.3)) / 4, 0));
    return at(b, dx, y, dz, ry);
  };
  g.add(book(7.6, 1.4, 5.4, INK, 0, 0.08), book(6.8, 1.2, 5.0, BLUE, 1.4, -0.14, 0.2, -0.1), book(7.2, 1.3, 4.8, SIGNAL, 2.6, 0.2, -0.3, 0.1), book(5.8, 1.0, 4.4, TEAL, 3.9, -0.06, 0.3, 0));
  // an open book as a roof terrace
  const open = group(at(box(3.0, 0.14, 4.0, PAPER, 0, 0, 0), -1.45, 0, 0), at(box(3.0, 0.14, 4.0, PAPER, 0, 0, 0), 1.45, 0, 0));
  open.children[0].rotation.z = -0.22; open.children[1].rotation.z = 0.22;
  for (let k = 0; k < 5; k++) for (const s of [-1, 1]) open.add(at(box(2.0, 0.02, 0.1, '#B9BDDF', 0, 0, 0), s * 1.5, 0.42 - Math.abs(0) + 0.0, -1.4 + k * 0.7));
  open.children.slice(2).forEach((c, i) => { c.rotation.z = (i % 2 === 0 ? -1 : 1) * 0.22; c.position.y = 0.44; });
  at(open, 0.2, 5.0, 0, 0.1);
  g.add(open);
  // bookmark ribbon, door, steps
  g.add(box(0.5, 2.6, 0.04, SIGNAL, 2.4, 0.4, 2.76), box(1.3, 1.1, 0.08, GLASS, -1.6, 0.14, 2.78), box(2.2, 0.14, 0.9, SHADE, -1.6, 0, 3.2));
  g.add(at(board(2.8, 1.0, label('CHITTI', { w: 2.8, h: 1.0, size: 0.62, weight: 900, color: PAPER, bg: INK, spacing: 0.06 }), 1.1, MARIGOLD), 5.6, 0, 3.4, -0.4));
  // loose pages blowing
  const pages: THREE.Mesh[] = [];
  for (let k = 0; k < 5; k++) { const p = box(0.5, 0.01, 0.68, PAPER, 0, 0, 0); p.castShadow = true; g.add(p); pages.push(p); }
  return {
    group: g, solid: [{ x: 0, z: 0, w: 7.9, d: 5.7, ry: 0.08, h: 6 }, { x: 5.6, z: 3.4, w: 3.1, d: 0.3, ry: -0.4, h: 2.4 }], top: 7.4, cloth: [],
    tick: (t) => pages.forEach((p, k) => {
      const a = t * 0.5 + k * 1.3;
      p.position.set(Math.cos(a) * (5.6 + k * 0.3), 5.4 + Math.sin(t * 1.4 + k) * 0.9 + k * 0.3, Math.sin(a) * (4.6 + k * 0.2));
      p.rotation.set(Math.sin(t + k) * 0.8, a, Math.cos(t * 1.3 + k) * 0.6);
    }),
  };
}

// ---- peaks -----------------------------------------------------------------------
function peak(stop: Stop): Landmark {
  const g = new THREE.Group();
  const win = stop.placing === 'Winner';
  const color = win ? MARIGOLD : SIGNAL;
  // survey pillar
  g.add(cyl(1.1, 1.25, 0.16, INK, 8), cyl(0.34, 0.46, 1.24, PAPER, 8, 0, 0.16, 0), cyl(0.4, 0.4, 0.07, INK, 8, 0, 1.4, 0));
  const f = at(flag(6.4, color, 2.6, 1.5), 0, 1.4, 0);
  g.add(f);
  // the cheque
  const cheque = printed(4.8, 2.1, (c, w, h) => {
    c.fillStyle = PAPER; c.fillRect(0, 0, w, h);
    c.fillStyle = color; c.fillRect(0, 0, w, 0.34);
    c.fillStyle = win ? INK : PAPER; c.font = `800 0.2px ${FONT_SANS}`; c.textBaseline = 'middle';
    c.fillText(stop.placing!.toUpperCase(), 0.22, 0.18);
    c.textAlign = 'right'; c.fillText(stop.when.replace(/^.*?(\d{4}).*$/, '$1'), w - 0.22, 0.18);
    c.textAlign = 'left'; c.fillStyle = INK;
    c.font = `800 0.84px ${FONT_SANS}`; c.fillText(rupees(stop.prize!), 0.2, 1.04);
    c.font = `500 0.16px ${FONT_MONO}`; c.fillText('Pay to the order of', 0.24, 1.6);
    c.font = `800 0.19px ${FONT_SANS}`; c.fillText(win ? 'Team AVNI' : stop.id === 'biomed' ? 'Team Poshan' : 'GITAM', 2.3, 1.6);
    c.strokeStyle = INK; c.lineWidth = 0.014; c.setLineDash([0.05, 0.05]);
    c.beginPath(); c.moveTo(0.22, 1.82); c.lineTo(w - 0.22, 1.82); c.stroke();
    c.setLineDash([]); c.lineWidth = 0.03; c.strokeRect(0.015, 0.015, w - 0.03, h - 0.03);
  }, 120);
  g.add(at(board(4.8, 2.1, cheque, 1.3), -1.6, 0, -2.6, 0.16));
  if (stop.shots?.[0]) g.add(at(board(3.3, 2.2, photo(stop.shots[0].src), 0.9), 3.3, 0, -0.9, -0.5));
  if (win) {
    const cup = group(cyl(0.34, 0.44, 0.14, INK, 12), cyl(0.07, 0.07, 0.5, MARIGOLD, 8, 0, 0.14, 0), cyl(0.52, 0.2, 0.74, MARIGOLD, 16, 0, 0.64, 0), torus(0.24, 0.05, MARIGOLD, 0.56, 1.02, 0), torus(0.24, 0.05, MARIGOLD, -0.56, 1.02, 0));
    g.add(at(cup, -3.4, 0, 1.2, 0.3), box(1.2, 0.5, 1.2, PAPER, -3.4, 0, 1.2));
    cup.position.y = 0.5;
  }
  return { group: g, solid: [{ x: 0, z: 0, r: 0.6, h: 8 }, { x: -1.6, z: -2.6, w: 5.1, d: 0.3, ry: 0.16, h: 3.6 }, ...(stop.shots?.[0] ? [{ x: 3.3, z: -0.9, w: 3.6, d: 0.3, ry: -0.5, h: 3.3 } as Solid] : []), ...(win ? [{ x: -3.4, z: 1.2, w: 1.3, d: 1.3, h: 2 } as Solid] : [])], top: 9.6, cloth: [f.userData.cloth] };
}

// ---- 6. Side quest valley ------------------------------------------------------------
function lab(): Landmark {
  const g = new THREE.Group();
  // a Raspberry Pi the size of a tennis court, with a cloud on a string
  const pi = group(box(5.0, 0.22, 3.4, '#3FA77A', 0, 0.5, 0), box(1.4, 0.3, 1.4, INK, -0.4, 0.72, 0.1), box(0.9, 0.24, 0.9, '#C8CBD8', 1.3, 0.72, -0.6));
  pi.add(box(1.0, 0.7, 0.9, '#C8CBD8', 2.1, 0.72, 0.9), box(1.0, 0.7, 0.9, '#C8CBD8', 2.1, 0.72, -0.2), box(0.9, 0.6, 0.8, '#C8CBD8', 2.15, 0.72, -1.2));
  for (let k = 0; k < 20; k++) pi.add(box(0.07, 0.34, 0.07, MARIGOLD, -2.2 + (k % 10) * 0.2, 0.72, -1.4 + Math.floor(k / 10) * 0.2));
  for (const [x, z] of [[-2.3, -1.5], [2.3, -1.5], [-2.3, 1.5], [2.3, 1.5]] as const) pi.add(cyl(0.12, 0.12, 0.5, INK, 8, x, 0, z));
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.16), new THREE.MeshBasicMaterial({ color: '#7CFF9B' }));
  led.position.set(-2.1, 0.78, 1.3);
  pi.add(led);
  at(pi, -2.4, 0, -2.0, 0.25);
  const cloud = group(sphere(1.0, PAPER, 0, 0, 0), sphere(0.8, PAPER, 1.0, -0.1, 0.1), sphere(0.72, PAPER, -0.95, -0.14, 0), sphere(0.7, PAPER, 0.3, 0.44, -0.2), box(2.5, 0.5, 1.1, PAPER, 0, -0.62, 0));
  cloud.position.set(-2.4, 6.2, -2.0);
  const string = cyl(0.02, 0.02, 4.9, INK, 4, -2.4, 0.8, -2.0);
  g.add(pi, cloud, string);
  // a box camera on a tripod: the search engine that sees
  const cam = group(box(1.5, 1.0, 1.0, INK, 0, 2.0, 0), box(0.5, 0.26, 0.4, MARIGOLD, -0.3, 3.0, 0));
  const lens = cyl(0.36, 0.42, 0.5, SHADE, 16, 0, 0, 0); lens.rotation.x = Math.PI / 2; lens.position.set(0, 2.5, 0.72);
  const glassL = cyl(0.26, 0.26, 0.06, GLASS, 16, 0, 0, 0); glassL.rotation.x = Math.PI / 2; glassL.position.set(0, 2.5, 0.99);
  cam.add(lens, glassL);
  for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2; const leg = box(0.08, 2.3, 0.08, INK, 0, 0, 0); leg.position.set(Math.cos(a) * 0.55, 1.05, Math.sin(a) * 0.55); leg.rotation.z = -Math.cos(a) * 0.5; leg.rotation.x = Math.sin(a) * 0.5; cam.add(leg); }
  at(cam, 4.0, 0, -1.6, -0.6);
  g.add(cam);
  // the essay: a page with a pencil across it
  const essay = printed(2.6, 3.4, (c, w, h) => {
    c.fillStyle = PAPER; c.fillRect(0, 0, w, h);
    c.fillStyle = INK; c.font = `700 0.26px ${FONT_SANS}`; c.textBaseline = 'top';
    c.fillText('Did ChatGPT make', 0.2, 0.22); c.fillText('us dumb and lazy?', 0.2, 0.56);
    c.fillStyle = '#B9BDDF';
    for (let k = 0; k < 14; k++) c.fillRect(0.2, 1.12 + k * 0.15, k % 5 === 4 ? 1.2 : 2.2, 0.045);
    c.strokeStyle = INK; c.lineWidth = 0.03; c.strokeRect(0.015, 0.015, w - 0.03, h - 0.03);
  }, 120);
  const page = panel(2.6, 3.4, essay);
  page.rotation.x = -Math.PI / 2; page.rotation.z = 0.3; page.position.set(2.2, 0.07, 3.6);
  g.add(page, at(box(2.9, 0.06, 3.7, INK, 0, 0, 0), 2.2, 0, 3.6, 0.3));
  // AR marker cube
  const ar = group(box(1.3, 1.3, 1.3, PAPER, 0, 0, 0), box(0.9, 0.9, 1.32, INK, 0, 0.2, 0), box(0.45, 0.45, 1.34, PAPER, 0.1, 0.5, 0), box(1.32, 0.9, 0.9, INK, 0, 0.2, 0), box(1.34, 0.4, 0.4, MARIGOLD, 0, 0.3, 0.1));
  at(ar, -4.6, 0, 3.6, 0.5);
  g.add(ar);
  return {
    group: g, solid: [{ x: -2.4, z: -2.0, w: 5.2, d: 3.6, ry: 0.25, h: 1.5 }, { x: 4.0, z: -1.6, r: 0.9, h: 3.4 }, { x: -4.6, z: 3.6, w: 1.4, d: 1.4, ry: 0.5, h: 1.5 }], top: 8.4, cloth: [],
    tick: (t) => { cloud.position.y = 6.2 + Math.sin(t * 0.8) * 0.25; (led.material as THREE.MeshBasicMaterial).color.set(Math.sin(t * 6) > 0 ? '#7CFF9B' : '#1E6B45'); },
  };
}

// ---- 7. The relay (Evan Rios, remote) ----------------------------------------------
function relay(): Landmark {
  const g = new THREE.Group();
  g.add(box(4.4, 2.4, 3.4, PAPER, -2.0, 0, -1.6), box(4.6, 0.12, 3.6, INK, -2.0, 0, -1.6), box(4.6, 0.14, 3.6, INK, -2.0, 2.4, -1.6), box(2.2, 1.4, 2.2, SHADE, -2.6, 2.54, -1.8), box(2.3, 0.1, 2.3, INK, -2.6, 3.94, -1.8));
  windows(g, 3.6, 0.9, 0.12, 4, 0.9);
  g.add(box(0.9, 1.7, 0.08, MARIGOLD, -3.4, 0, 0.14));
  // the big dish, pointed west toward Delaware
  const dish = new THREE.Group();
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(2.6, 28, 10, 0, Math.PI * 2, 0, 0.95), new THREE.MeshLambertMaterial({ color: PAPER, side: THREE.DoubleSide }));
  bowl.castShadow = true; bowl.position.y = -2.6;
  const rim = torus(2.12, 0.07, INK, 0, -1.09, 0); rim.rotation.x = Math.PI / 2;
  const feed = group(cyl(0.03, 0.03, 2.0, INK, 6, 0, -1.5, 0), sphere(0.2, SIGNAL, 0, 0.5, 0, 10));
  for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2; const st = box(0.04, 2.3, 0.04, INK, 0, 0, 0); st.position.set(Math.cos(a) * 0.95, -0.55, Math.sin(a) * 0.95); st.rotation.z = Math.cos(a) * 0.72; st.rotation.x = -Math.sin(a) * 0.72; dish.add(st); }
  dish.add(bowl, rim, feed);
  dish.rotation.z = 0.85; // tip toward -x (west)
  dish.position.set(2.6, 5.4, 0.6);
  g.add(cyl(0.9, 1.3, 0.5, INK, 10, 2.6, 0, 0.6), cyl(0.3, 0.4, 3.2, PAPER, 10, 2.6, 0.5, 0.6), dish);
  // signal pulses leaving west
  const pulses: THREE.Mesh[] = [];
  for (let k = 0; k < 3; k++) {
    const p = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 6, 36), new THREE.MeshBasicMaterial({ color: SIGNAL, transparent: true }));
    p.rotation.y = Math.PI / 2; g.add(p); pulses.push(p);
  }
  g.add(at(board(3.6, 1.0, label('Delaware  13,000 km', { w: 3.6, h: 1.0, size: 0.34, weight: 800 }), 1.2), 0.4, 0, 4.2, 0.15));
  // the classroom: a blackboard
  const bb = printed(2.6, 1.5, (c, w, h) => {
    c.fillStyle = '#20245F'; c.fillRect(0, 0, w, h);
    c.fillStyle = PAPER; c.font = `700 0.34px ${FONT_SANS}`; c.textBaseline = 'middle'; c.fillText('A  I', 0.3, 0.42);
    c.strokeStyle = PAPER; c.lineWidth = 0.03; c.beginPath(); c.moveTo(0.3, 0.8); c.lineTo(1.6, 0.8); c.moveTo(0.3, 1.05); c.lineTo(2.1, 1.05); c.stroke();
    c.strokeStyle = MARIGOLD; c.beginPath(); c.arc(2.0, 0.44, 0.24, 0, 7); c.stroke();
  });
  g.add(at(board(2.6, 1.5, bb, 0.7, MARIGOLD), -5.4, 0, 3.0, 0.5));
  return {
    group: g, solid: [{ x: -2.0, z: -1.6, w: 4.7, d: 3.7, h: 4.2 }, { x: 2.6, z: 0.6, r: 1.3, h: 4 }, { x: 0.4, z: 4.2, w: 3.8, d: 0.3, ry: 0.15, h: 2.4 }, { x: -5.4, z: 3.0, w: 2.9, d: 0.3, ry: 0.5, h: 2.4 }], top: 9.4, cloth: [],
    tick: (t) => pulses.forEach((p, k) => {
      const u = (t * 0.35 + k / 3) % 1;
      p.position.set(0.6 - u * 9, 7.6 + u * 7.5, 0.6);
      p.scale.setScalar(0.6 + u * 2.2);
      (p.material as THREE.MeshBasicMaterial).opacity = (1 - u) * 0.9;
    }),
  };
}

// ---- 8. AVNI Studio --------------------------------------------------------------
function hq(): Landmark {
  const g = new THREE.Group();
  g.add(box(12.6, 0.2, 9.4, SHADE, -0.4, -0.14, -1.0)); // plinth, nearly flush so wheels roll onto it
  // ground floor, glazed
  g.add(box(8.4, 2.6, 5.2, PAPER, -1.6, 0.2, -2.4), box(8.0, 1.9, 0.08, GLASS, -1.6, 0.5, 0.22));
  for (let k = 0; k <= 6; k++) g.add(box(0.1, 1.9, 0.12, PAPER, -5.6 + k * (8 / 6), 0.5, 0.24));
  // first floor, cantilevered east
  g.add(box(9.6, 2.3, 4.4, PAPER, 0.4, 2.8, -2.6), box(9.8, 0.12, 4.6, INK, 0.4, 2.8, -2.6), box(9.8, 0.14, 4.6, INK, 0.4, 5.1, -2.6));
  g.add(box(8.8, 1.3, 0.08, GLASS, 0.4, 3.3, -0.38));
  for (let k = 0; k <= 8; k++) g.add(box(0.08, 1.3, 0.12, PAPER, -4.0 + k * 1.1, 3.3, -0.36));
  g.add(box(0.3, 2.6, 0.3, INK, 4.6, 0.2, -0.9), box(0.3, 2.6, 0.3, INK, 4.6, 0.2, -4.3));
  // roof pavilion and terrace
  g.add(box(3.6, 1.8, 2.8, SHADE, -2.2, 5.24, -2.8), box(3.9, 0.12, 3.1, INK, -2.2, 7.04, -2.8), box(2.6, 1.0, 0.06, GLASS, -2.2, 5.6, -1.38));
  for (let k = 0; k < 9; k++) g.add(box(0.05, 0.6, 0.05, INK, 0.4 + k * 0.56, 5.24, -0.5));
  g.add(box(4.6, 0.05, 0.05, INK, 2.64, 5.8, -0.5));
  g.add(cyl(0.3, 0.24, 0.5, MARIGOLD, 10, 2.0, 5.24, -2.2), cyl(0, 0.5, 1.0, SAGE, 7, 2.0, 5.7, -2.2), cyl(0.3, 0.24, 0.5, MARIGOLD, 10, 3.6, 5.24, -3.4), cyl(0, 0.5, 1.0, SAGE, 7, 3.6, 5.7, -3.4));
  // awning and door
  g.add(at(box(2.6, 0.08, 1.5, MARIGOLD, 0, 0, 0), -3.6, 2.5, 0.9), box(1.4, 2.0, 0.1, INK, -3.6, 0.2, 0.26), box(3.0, 0.1, 1.6, PAPER, -3.6, 0.1, 1.0));
  // roof sign
  const sign = panel(5.0, 1.5, label('AVNI', { w: 5.0, h: 1.5, size: 1.34, weight: 300, color: PAPER, bg: INK, spacing: 0.42, stretch: 'expanded' }));
  sign.position.set(2.7, 6.3, -2.3);
  g.add(sign, box(5.2, 1.7, 0.16, INK, 2.7, 5.45, -2.4), box(0.12, 0.5, 0.12, INK, 1.0, 5.24, -2.4), box(0.12, 0.5, 0.12, INK, 4.4, 5.24, -2.4));
  const f = at(flag(4.0, MARIGOLD, 1.7, 1.0), -3.6, 7.16, -3.6);
  g.add(f);
  // forecourt: the earth, since avni means earth
  const globe = new THREE.Group();
  const ball = sphere(1.25, SEA, 0, 0, 0, 28);
  globe.add(ball);
  for (const [la, lo, s] of [[0.5, 0.2, 0.62], [0.1, 1.6, 0.5], [-0.4, 2.9, 0.58], [0.7, 4.0, 0.42], [-0.6, 5.0, 0.4], [-0.1, 0.9, 0.34]] as const) {
    const land = new THREE.Mesh(new THREE.SphereGeometry(1.265, 14, 8, 0, Math.PI * 2, 0, s * 0.62), mat(SAGE));
    land.lookAt(Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo));
    land.rotateX(Math.PI / 2);
    globe.add(land);
  }
  globe.rotation.z = 0.41;
  globe.position.set(3.6, 2.5, 2.6);
  const ring = torus(1.7, 0.035, MARIGOLD, 3.6, 2.5, 2.6); ring.rotation.x = Math.PI / 2 - 0.41;
  g.add(globe, ring, cyl(0.9, 1.1, 0.5, INK, 12, 3.6, 0.2, 2.6), cyl(0.12, 0.12, 0.7, INK, 8, 3.6, 0.7, 2.6));
  // planters and benches
  for (const x of [-0.6, 0.9]) g.add(box(1.0, 0.5, 1.0, PAPER, x, 0.2, 2.8), cyl(0, 0.55, 1.5, SAGE, 7, x, 0.7, 2.8));
  g.add(box(2.0, 0.14, 0.5, INK, -4.4, 0.6, 3.0), box(0.14, 0.4, 0.5, INK, -5.2, 0.2, 3.0), box(0.14, 0.4, 0.5, INK, -3.6, 0.2, 3.0));
  return {
    group: g, solid: [{ x: -0.3, z: -2.5, w: 10.6, d: 5.5, h: 7.4 }, { x: 3.6, z: 2.6, r: 1.25, h: 4 }, { x: -0.6, z: 2.8, w: 1.05, d: 1.05, h: 1.8 }, { x: 0.9, z: 2.8, w: 1.05, d: 1.05, h: 1.8 }, { x: -4.4, z: 3.0, w: 2.1, d: 0.6, h: 0.9 }], top: 12.2, cloth: [f.userData.cloth],
    tick: (t) => { globe.rotation.y = t * 0.25; },
  };
}

// ---- 9. Harbour --------------------------------------------------------------------
export interface Crate { mesh: THREE.Group; index: number }
function container(color: string, name: string): THREE.Group {
  const c = new THREE.Group();
  c.add(box(4.0, 1.7, 1.7, color, 0, 0, 0));
  for (let k = 0; k < 13; k++) { c.add(box(0.07, 1.5, 1.74, color, -1.8 + k * 0.3, 0.1, 0)); }
  c.add(box(4.06, 0.1, 1.76, INK, 0, 0, 0), box(4.06, 0.1, 1.76, INK, 0, 1.6, 0));
  c.add(box(0.04, 1.4, 1.5, PAPER, 2.0, 0.15, 0), box(0.06, 1.4, 0.04, INK, 2.02, 0.15, 0), box(0.06, 0.08, 0.5, INK, 2.03, 0.8, 0.4), box(0.06, 0.08, 0.5, INK, 2.03, 0.8, -0.4));
  const tag = panel(3.3, 0.62, label(name, { w: 3.3, h: 0.62, size: 0.34, weight: 800, color: INK, bg: PAPER }));
  tag.position.set(0, 0.95, 0.9);
  const tag2 = tag.clone(); tag2.position.z = -0.9; tag2.rotation.y = Math.PI;
  c.add(tag, tag2);
  return c;
}
function harbour(stop: Stop): Landmark & { crates: Crate[] } {
  const g = new THREE.Group();
  const crates: Crate[] = [];
  // quay apron
  g.add(box(30.4, 0.16, 6.4, SHADE, 1.7, 0, 3.9));
  g.add(box(30.4, 0.5, 0.5, INK, 1.7, -0.3, 7.2));
  for (let k = 0; k < 9; k++) g.add(cyl(0.2, 0.26, 0.5, INK, 8, -12 + k * 3, 0.16, 6.6), cyl(0.3, 0.3, 0.1, MARIGOLD, 8, -12 + k * 3, 0.66, 6.6));
  for (let k = 0; k < 13; k++) g.add(box(1.0, 0.012, 0.14, MARIGOLD, -12 + k * 2, 0.165, 5.6));
  // container stacks: three bays, two high
  const works = stop.works!;
  const slots: [number, number, number][] = [];
  for (let col = 0; col < 3; col++) for (let row = 0; row < 2; row++) for (let lvl = 0; lvl < 2; lvl++) slots.push([-9.6 + col * 4.6, lvl * 1.72, -2.6 + row * 2.3]);
  works.forEach((w, i) => {
    const [x, y, z] = slots[i];
    const c = container(w.tint, w.name);
    c.position.set(x, 0.16 + y, z);
    c.userData.work = i;
    g.add(c);
    crates.push({ mesh: c, index: i });
  });
  // gantry crane
  const crane = new THREE.Group();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) crane.add(box(0.44, 8.6, 0.44, SIGNAL, sx * 3.4, 0, sz * 3.3), box(0.9, 0.3, 0.9, INK, sx * 3.4, 0, sz * 3.3));
  crane.add(box(7.2, 0.4, 0.4, SIGNAL, 0, 8.4, -3.3), box(7.2, 0.4, 0.4, SIGNAL, 0, 8.4, 3.3), box(0.3, 0.3, 6.6, SIGNAL, -3.4, 5.4, 0), box(0.3, 0.3, 6.6, SIGNAL, 3.4, 5.4, 0), box(0.5, 0.5, 16, SIGNAL, -1.2, 8.8, 4.0), box(0.5, 0.5, 16, SIGNAL, 1.2, 8.8, 4.0));
  crane.add(box(0.2, 0.2, 10.4, INK, -1.2, 11.6, 6.4).rotateX(-0.28), box(0.3, 3.0, 0.3, SIGNAL, -1.2, 9.2, 2.0), box(0.3, 3.0, 0.3, SIGNAL, 1.2, 9.2, 2.0), box(2.8, 0.3, 0.3, SIGNAL, 0, 12.0, 2.0));
  crane.add(box(1.8, 1.3, 1.6, PAPER, 0, 7.0, -0.2), box(1.6, 0.7, 0.06, GLASS, 0, 7.4, 0.62));
  const trolley = group(box(2.6, 0.34, 1.6, INK, 0, 8.3, 0));
  const cable1 = box(0.04, 3, 0.04, INK, -0.8, 0, 0), cable2 = box(0.04, 3, 0.04, INK, 0.8, 0, 0);
  const load = container(MARIGOLD, 'Next');
  trolley.add(cable1, cable2, load);
  crane.add(trolley);
  at(crane, 12.2, 0.16, 3.4, 0);
  g.add(crane);
  // the ship
  const ship = new THREE.Group();
  const hull = profile([[-9.5, 2.2], [9.2, 2.2], [11.4, 2.5], [9.4, 0], [-8.6, 0], [-9.5, 0.9]], 4.2, INK);
  const stripe = profile([[-9.52, 2.2], [9.2, 2.2], [11.42, 2.5], [11.1, 2.1], [9.2, 1.75], [-9.52, 1.75]], 4.24, SIGNAL);
  ship.add(hull, stripe, box(18.4, 0.14, 3.9, SHADE, -0.3, 2.2, 0));
  ship.add(box(2.6, 3.2, 3.4, PAPER, -7.4, 2.3, 0), box(2.9, 0.14, 3.7, INK, -7.4, 5.5, 0), box(2.7, 0.7, 3.5, GLASS, -7.4, 4.5, 0), cyl(0.5, 0.6, 1.5, SIGNAL, 12, -7.9, 5.6, 0), cyl(0.52, 0.52, 0.3, INK, 12, -7.9, 6.8, 0));
  const deckColors = [TINTS[3], TINTS[1], TINTS[2], TINTS[0], PAPER, TINTS[3], TINTS[2], TINTS[1]];
  for (let k = 0; k < 8; k++) {
    const c = box(3.6, 1.5, 1.6, deckColors[k], -3.4 + Math.floor(k / 2) * 3.9, 2.34 + (k === 2 || k === 5 ? 0 : 0), (k % 2 ? 1 : -1) * 0.9);
    ship.add(c);
    if (k % 3 === 0) ship.add(box(3.6, 1.5, 1.6, deckColors[(k + 3) % 8], c.position.x, 3.84, c.position.z));
  }
  at(ship, -2.4, -1.2, 10.4, 0);
  g.add(ship);
  // lamps
  for (const x of [-12.6, -3, 12.6]) g.add(cyl(0.06, 0.09, 3.4, INK, 6, x, 0.16, 1.0), box(0.9, 0.08, 0.3, INK, x + 0.3, 3.5, 1.0), box(0.5, 0.06, 0.24, '#FFF3C4', x + 0.5, 3.44, 1.0));
  g.add(at(board(4.2, 1.1, label('Shipped', { w: 4.2, h: 1.1, size: 0.62, weight: 800 }), 1.4), -8.6, 0, -6.6, 0.3));
  return {
    group: g, crates,
    solid: [
      { x: -9.6, z: -1.45, w: 4.15, d: 4.1, h: 3.8 }, { x: -5.0, z: -1.45, w: 4.15, d: 4.1, h: 3.8 }, { x: -0.4, z: -1.45, w: 4.15, d: 4.1, h: 3.8 },
      ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => ({ x: 12.2 + sx * 3.4, z: 3.4 + sz * 3.3, w: 0.9, d: 0.9, h: 8.6 } as Solid))),
      ...[-12.6, -3, 12.6].map((x) => ({ x, z: 1.0, r: 0.14, h: 3.4 } as Solid)),
      ...Array.from({ length: 9 }, (_, k) => ({ x: -12 + k * 3, z: 6.6, r: 0.28, h: 0.9 } as Solid)),
      { x: -8.6, z: -6.6, w: 4.4, d: 0.3, ry: 0.3, h: 2.7 },
    ],
    top: 14, cloth: [],
    tick: (t) => {
      const u = (Math.sin(t * 0.35) + 1) / 2;
      trolley.position.z = -0.6 + u * 9.4;
      const drop = 2.2 + Math.sin(t * 0.7 + 1) * 1.1;
      load.position.y = 8.3 - drop - 1.7;
      cable1.scale.y = cable2.scale.y = drop; cable1.position.y = cable2.position.y = 8.3 - drop / 2;
      ship.position.y = -1.2 + Math.sin(t * 0.9) * 0.07; ship.rotation.x = Math.sin(t * 0.7) * 0.008;
    },
  };
}

// ---- 11. The commons (open source) ------------------------------------------------
function commons(): Landmark {
  const g = new THREE.Group();
  g.add(cyl(8.2, 8.2, 0.12, SHADE, 48), torus(7.4, 0.06, INK, 0, 0.13, 0).rotateX(Math.PI / 2));
  // Mitosis: one cell becoming two
  const cellGeo = new THREE.BoxGeometry(2.3, 2.3, 2.3, 4, 4, 4);
  const pp = cellGeo.attributes.position;
  for (let i = 0; i < pp.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(pp, i); const n = v.clone().normalize().multiplyScalar(1.5); v.lerp(n, 0.45); pp.setXYZ(i, v.x, v.y, v.z); }
  cellGeo.computeVertexNormals();
  const mk = (c: string) => { const m = new THREE.Mesh(cellGeo, mat(c)); m.castShadow = true; return m; };
  const cellA = mk('#3F8CFF'), cellB = mk('#7DB4FF');
  const eye = (m: THREE.Mesh) => { for (const s of [-1, 1]) { m.add(sphere(0.2, PAPER, s * 0.42, 0.24, 1.2, 12), sphere(0.1, INK, s * 0.42, 0.24, 1.36, 10)); } };
  eye(cellA); eye(cellB);
  const mito = group(cellA, cellB, cyl(2.0, 2.3, 0.5, INK, 6, 0, 0, 0), box(3.4, 0.08, 1.0, PAPER, 0, 0.5, 2.5));
  at(mito, -3.4, 0.12, -1.6, 0.35);
  g.add(mito);
  g.add(at(board(2.6, 0.8, label('Mitosis', { w: 2.6, h: 0.8, size: 0.46, weight: 800 }), 0.6), -4.6, 0.12, 2.6, 0.5));
  // parda: a curtain between you and the cloud
  const pg = new THREE.Group();
  pg.add(box(0.24, 5.2, 0.24, INK, -2.5, 0, 0), box(0.24, 5.2, 0.24, INK, 2.5, 0, 0), box(5.6, 0.22, 0.3, INK, 0, 5.1, 0));
  for (let k = 0; k < 9; k++) pg.add(torus(0.15, 0.03, MARIGOLD, -2.1 + k * 0.525, 4.95, 0));
  const cg = new THREE.PlaneGeometry(4.6, 4.5, 36, 6);
  const curtain = new THREE.Mesh(cg, new THREE.MeshLambertMaterial({ color: '#3A3FA8', side: THREE.DoubleSide }));
  curtain.position.set(0, 2.6, 0); curtain.castShadow = true;
  const cbase = (cg.attributes.position.array as Float32Array).slice();
  pg.add(curtain, box(4.6, 0.14, 0.2, MARIGOLD, 0, 0.3, 0));
  // tokens that pass through and come out masked
  const tok = (txt: string, bg: string, fg: string) => { const p = panel(1.9, 0.5, label(txt, { w: 1.9, h: 0.5, size: 0.28, weight: 700, bg, color: fg })); p.material.side = THREE.DoubleSide; return p; };
  const raw = tok('Ravi Kumar', PAPER, INK), masked = tok('[NAME_1]', MARIGOLD, INK);
  pg.add(raw, masked);
  at(pg, 3.2, 0.12, -1.0, -0.5);
  g.add(pg);
  g.add(at(board(2.2, 0.8, label('parda', { w: 2.2, h: 0.8, size: 0.48, weight: 800 }), 0.6), 5.0, 0.12, 3.2, -0.5));
  // benches around the green
  return {
    group: g, solid: [{ x: -3.4, z: -1.6, r: 2.25, h: 4.6 }, { x: 3.2, z: -1.0, w: 5.7, d: 0.55, ry: -0.5, h: 5.4 }, { x: -4.6, z: 2.6, w: 2.7, d: 0.3, ry: 0.5, h: 1.6 }, { x: 5.0, z: 3.2, w: 2.3, d: 0.3, ry: -0.5, h: 1.6 }], top: 8.6, cloth: [],
    tick: (t) => {
      const s = (Math.sin(t * 0.9) + 1) / 2; // 0 one cell, 1 two cells
      cellA.position.set(-s * 1.35, 2.0 + Math.sin(t * 2) * 0.06, 0); cellB.position.set(s * 1.35, 2.0 + Math.cos(t * 2) * 0.06, 0.05);
      const sq = 1 - 0.14 * Math.sin(s * Math.PI);
      cellA.scale.set(sq, 2 - sq, 1); cellB.scale.set(sq, 2 - sq, 1);
      const arr = cg.attributes.position.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) { const u = (cbase[i + 1] - 2.25) / -4.5; arr[i + 2] = Math.sin(cbase[i] * 5.2) * 0.2 + Math.sin(cbase[i] * 1.7 + t * 1.6) * 0.1 * u; }
      cg.attributes.position.needsUpdate = true; cg.computeVertexNormals();
      const u = (t * 0.22) % 1;
      raw.position.set(-1.2 + Math.sin(t) * 0.1, 3.0, 2.6 - u * 2.4); raw.visible = u < 0.98;
      (raw.material as THREE.MeshBasicMaterial).transparent = true; (raw.material as THREE.MeshBasicMaterial).opacity = Math.min(1, u * 6) * (u > 0.85 ? (1 - u) / 0.15 : 1);
      masked.position.set(-1.2, 3.0, -0.3 - u * 2.6); masked.rotation.y = Math.PI * 0;
      (masked.material as THREE.MeshBasicMaterial).transparent = true; (masked.material as THREE.MeshBasicMaterial).opacity = Math.min(1, u * 5) * Math.min(1, (1 - u) * 5);
    },
  };
}

// ---- 13. Signal mast ---------------------------------------------------------------
function mast(): Landmark {
  const g = new THREE.Group();
  g.add(cyl(2.0, 2.3, 0.4, INK, 6));
  // lattice mast
  const H = 11;
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
    const leg = box(0.12, H + 0.1, 0.12, SIGNAL, 0, 0, 0);
    leg.position.set(sx * 0.62, 0.4 + H / 2, sz * 0.62); leg.rotation.z = sx * 0.045; leg.rotation.x = -sz * 0.045;
    g.add(leg);
  }
  for (let k = 0; k <= 7; k++) {
    const y = 0.6 + k * (H / 7.4), w = 2.1 - k * 0.22;
    g.add(box(w, 0.07, 0.07, k % 2 ? PAPER : SIGNAL, 0, y, w / 2), box(w, 0.07, 0.07, k % 2 ? PAPER : SIGNAL, 0, y, -w / 2), box(0.07, 0.07, w, k % 2 ? PAPER : SIGNAL, w / 2, y, 0), box(0.07, 0.07, w, k % 2 ? PAPER : SIGNAL, -w / 2, y, 0));
  }
  g.add(cyl(0.04, 0.04, 2.4, INK, 6, 0, H + 0.4, 0));
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), new THREE.MeshBasicMaterial({ color: SIGNAL }));
  beacon.position.set(0, H + 2.9, 0);
  g.add(beacon);
  const rings: THREE.Mesh[] = [];
  for (let k = 0; k < 3; k++) { const r = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 6, 48), new THREE.MeshBasicMaterial({ color: MARIGOLD, transparent: true })); r.rotation.x = Math.PI / 2; r.position.y = H + 2.9; g.add(r); rings.push(r); }
  // a postbox and a bench facing the open water
  const post = group(cyl(0.42, 0.42, 1.5, SIGNAL, 14), sphere(0.42, SIGNAL, 0, 1.5, 0, 14), box(0.5, 0.07, 0.1, INK, 0, 1.15, 0.4), cyl(0.5, 0.5, 0.12, INK, 14));
  g.add(at(post, 3.2, 0, 2.2, -0.4));
  g.add(at(group(box(2.2, 0.12, 0.6, PAPER, 0, 0.5, 0), box(2.2, 0.6, 0.1, PAPER, 0, 0.6, -0.3), box(0.12, 0.5, 0.6, INK, -0.9, 0, 0), box(0.12, 0.5, 0.6, INK, 0.9, 0, 0)), 3.8, 0, -2.4, -Math.PI / 2));
  g.add(at(board(3.6, 1.0, label('Send a signal', { w: 3.6, h: 1.0, size: 0.44, weight: 800 }), 1.3), -2.6, 0, 3.6, 0.3));
  const f = at(flag(4.2, MARIGOLD), -3.4, 0, -2.6);
  g.add(f);
  return {
    group: g, solid: [{ x: 0, z: 0, r: 2.0, h: 12 }, { x: 3.2, z: 2.2, r: 0.5, h: 2 }, { x: 3.8, z: -2.4, w: 0.7, d: 2.3, h: 1.1 }, { x: -2.6, z: 3.6, w: 3.8, d: 0.3, ry: 0.3, h: 2.5 }, { x: -3.4, z: -2.6, r: 0.14, h: 4.2 }], top: 15.4, cloth: [f.userData.cloth],
    tick: (t) => {
      (beacon.material as THREE.MeshBasicMaterial).color.set(Math.sin(t * 3) > 0 ? SIGNAL : '#7A1F2A');
      rings.forEach((r, k) => { const u = (t * 0.4 + k / 3) % 1; r.scale.setScalar(0.4 + u * 5); (r.material as THREE.MeshBasicMaterial).opacity = (1 - u) * 0.9; });
    },
  };
}

export function buildLandmark(stop: Stop): Landmark & { crates?: Crate[] } {
  switch (stop.kind) {
    case 'start': return landing();
    case 'camp': return camp();
    case 'tower': return tower();
    case 'shed': return shed();
    case 'library': return library();
    case 'peak': return peak(stop);
    case 'lab': return lab();
    case 'relay': return relay();
    case 'hq': return hq();
    case 'harbour': return harbour(stop);
    case 'commons': return commons();
    case 'mast': return mast();
  }
}
