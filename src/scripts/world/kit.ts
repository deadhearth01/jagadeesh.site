// Small modelling kit. Everything on the island is assembled from these few primitives,
// so the whole model shares one way of catching light.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { INK, PAPER, mat } from './palette';

type M = THREE.Mesh;
const unitBox = new THREE.BoxGeometry(1, 1, 1);
const cylCache = new Map<string, THREE.CylinderGeometry>();

function finish<T extends THREE.Object3D>(o: T): T {
  o.traverse((c) => {
    if ((c as M).isMesh) { c.castShadow = true; c.receiveShadow = true; }
  });
  return o;
}

const softCache = new Map<string, THREE.BufferGeometry>();
/** Box whose origin is the centre of its base. Anything thicker than a sheet gets a fine bevel, so edges catch light. */
export function box(w: number, h: number, d: number, color: string, x = 0, y = 0, z = 0): M {
  const thin = Math.min(w, h, d);
  let m: M;
  if (thin >= 0.3) {
    const key = `${w.toFixed(2)}|${h.toFixed(2)}|${d.toFixed(2)}`;
    let g = softCache.get(key);
    if (!g) { g = new RoundedBoxGeometry(w, h, d, 2, Math.min(0.07, thin * 0.12)); softCache.set(key, g); }
    m = new THREE.Mesh(g, mat(color));
  } else {
    m = new THREE.Mesh(unitBox, mat(color));
    m.scale.set(w, h, d);
  }
  m.position.set(x, y + h / 2, z);
  return finish(m);
}

/** Cylinder / prism / cone standing on its base. */
export function cyl(rTop: number, rBot: number, h: number, color: string, seg = 20, x = 0, y = 0, z = 0): M {
  const key = `${rTop}|${rBot}|${h}|${seg}`;
  let g = cylCache.get(key);
  if (!g) { g = new THREE.CylinderGeometry(rTop, rBot, h, seg); cylCache.set(key, g); }
  const m = new THREE.Mesh(g, mat(color));
  m.position.set(x, y + h / 2, z);
  return finish(m);
}

export function sphere(r: number, color: string, x = 0, y = 0, z = 0, seg = 20): M {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)), mat(color));
  m.position.set(x, y, z);
  return finish(m);
}

export function torus(r: number, tube: number, color: string, x = 0, y = 0, z = 0): M {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, 40), mat(color));
  m.position.set(x, y, z);
  return finish(m);
}

/** Flat prism from a 2D outline (x,z pairs), extruded upward. */
export function prism(points: [number, number][], h: number, color: string, y = 0): M {
  const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, mat(color));
  m.position.y = y;
  return finish(m);
}

/** Vertical wall profile (x,y pairs) extruded along z, centred. Roofs, hulls, gables. */
export function profile(points: [number, number][], depth: number, color: string): M {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  g.translate(0, 0, -depth / 2);
  return finish(new THREE.Mesh(g, mat(color)));
}

export function group(...children: THREE.Object3D[]): THREE.Group {
  const g = new THREE.Group();
  for (const c of children) g.add(c);
  return g;
}

export function at<T extends THREE.Object3D>(o: T, x: number, y: number, z: number, ry = 0): T {
  o.position.set(x, y, z);
  o.rotation.y = ry;
  return o;
}

// ---- printed surfaces -----------------------------------------------------------
export const FONT_SANS = '"Mona Sans Variable", "Mona Sans", system-ui, sans-serif';
export const FONT_MONO = '"Monaspace Neon", ui-monospace, Menlo, monospace';
export const FONT_HAND = '"Monaspace Radon", ui-monospace, monospace';

export function printed(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, res = 96): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = Math.round(w * res);
  cv.height = Math.round(h * res);
  const c = cv.getContext('2d')!;
  c.scale(res, res);
  draw(c, w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** A flat printed panel. Unlit, so type and photographs stay exactly their colour. */
export function panel(w: number, h: number, tex: THREE.Texture, opts: { transparent?: boolean; lit?: boolean } = {}): M {
  const material = opts.lit
    ? new THREE.MeshLambertMaterial({ map: tex, transparent: !!opts.transparent })
    : new THREE.MeshBasicMaterial({ map: tex, transparent: !!opts.transparent, toneMapped: false });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  m.receiveShadow = !!opts.lit;
  return m;
}

/** Text printed on a card. Returns the texture so callers can put it on anything. */
export function label(text: string, opts: { w: number; h: number; size?: number; color?: string; bg?: string | null; font?: string; weight?: number; italic?: boolean; align?: CanvasTextAlign; spacing?: number; stretch?: string }): THREE.CanvasTexture {
  const { w, h, size = h * 0.6, color = INK, bg = PAPER, font = FONT_SANS, weight = 700, italic = false, align = 'center', spacing = 0, stretch = 'normal' } = opts;
  return printed(w, h, (c) => {
    if (bg) { c.fillStyle = bg; c.fillRect(0, 0, w, h); }
    c.fillStyle = color;
    c.font = `${italic ? 'italic ' : ''}${weight} ${stretch} ${size}px ${font}`;
    c.textBaseline = 'middle';
    c.textAlign = align;
    try { (c as unknown as { letterSpacing: string }).letterSpacing = `${spacing}px`; } catch { /* older browsers */ }
    c.fillText(text, align === 'center' ? w / 2 + spacing / 2 : align === 'left' ? h * 0.2 : w - h * 0.2, h / 2 + size * 0.04);
  }, Math.min(160, Math.max(48, 2048 / Math.max(w, h))));
}

/** A board on two posts: front panel, paper back, ink frame. Origin at ground centre. */
export function board(w: number, h: number, tex: THREE.Texture, clearance = 1.2, frame = INK): THREE.Group {
  const g = new THREE.Group();
  const back = box(w + 0.24, h + 0.24, 0.14, frame, 0, clearance - 0.12, 0);
  const face = panel(w, h, tex);
  face.position.set(0, clearance + h / 2, 0.08);
  const rear = box(w, h, 0.02, PAPER, 0, clearance, -0.08);
  g.add(back, face, rear, box(0.16, clearance, 0.16, INK, -w * 0.32, 0, 0), box(0.16, clearance, 0.16, INK, w * 0.32, 0, 0));
  return g;
}

/** A flag on a pole. The cloth is a subdivided plane the main loop can ripple. */
export function flag(height: number, color: string, w = 1.9, h = 1.15): THREE.Group {
  const g = new THREE.Group();
  g.add(cyl(0.06, 0.08, height, INK, 8));
  g.add(sphere(0.14, color, 0, height + 0.08, 0, 10));
  const geo = new THREE.PlaneGeometry(w, h, 10, 3);
  geo.translate(w / 2, 0, 0);
  const cloth = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }));
  cloth.position.set(0.05, height - h / 2 - 0.1, 0);
  cloth.castShadow = true;
  cloth.userData.cloth = { w, base: (geo.attributes.position.array as Float32Array).slice() };
  g.add(cloth);
  g.userData.cloth = cloth;
  return g;
}

export function rippleCloth(cloth: THREE.Mesh, t: number): void {
  const { w, base } = cloth.userData.cloth as { w: number; base: Float32Array };
  const p = cloth.geometry.attributes.position as THREE.BufferAttribute;
  const arr = p.array as Float32Array;
  for (let i = 0; i < arr.length; i += 3) {
    const u = base[i] / w;
    arr[i + 2] = Math.sin(u * 5.5 - t * 5) * 0.16 * u;
    arr[i + 1] = base[i + 1] + Math.sin(u * 4 - t * 4 + 1) * 0.04 * u;
  }
  p.needsUpdate = true;
}

/** A tree: a paper cone on a peg. Used through instancing in the world, kept here for one-offs. */
export function tree(s = 1, color = '#8DBE97'): THREE.Group {
  return group(cyl(0.07 * s, 0.09 * s, 0.4 * s, INK, 6), cyl(0, 0.55 * s, 1.5 * s, color, 7, 0, 0.35 * s, 0));
}
