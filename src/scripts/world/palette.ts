import * as THREE from 'three';

// One palette for the 3D model and the interface. Names describe the job, not the hue.
// The model is white card with ink detail and a single accent, the way an architect's maquette is built.
// Colour is kept for things that mean something: water, the route, and the containers in the harbour.
export const INK = '#1B1D5C'; // deep indigo: type, glazing, fine detail
export const SEA = '#2B51E0';
export const SEA_DEEP = '#1F3FCB';
export const PAPER = '#FCFCF9'; // card stock
export const CARD = '#E9EBF2'; // the same card in half shadow, for second volumes
export const ACCENT = '#F0502E'; // the one colour the model is allowed
export const MARIGOLD = '#F5B31B'; // things you can act on
export const SIGNAL = ACCENT; // the route is drawn in the accent
export const SAGE = '#A8C79F';
export const TINTS = ['#F0502E', '#F5B31B', '#2B51E0', '#1F9E8F']; // container liveries

export function mix(a: string | THREE.Color, b: string | THREE.Color, t: number): THREE.Color {
  const ca = a instanceof THREE.Color ? a.clone() : new THREE.Color(a);
  const cb = b instanceof THREE.Color ? b : new THREE.Color(b);
  return ca.lerp(cb, Math.min(1, Math.max(0, t)));
}

const cache = new Map<string, THREE.MeshLambertMaterial>();
/** Shared flat material per colour. */
export function mat(color: string, opts: { emissive?: string; emissiveIntensity?: number } = {}): THREE.MeshLambertMaterial {
  const key = color + JSON.stringify(opts);
  let m = cache.get(key);
  if (!m) {
    m = new THREE.MeshLambertMaterial({ color, ...opts });
    cache.set(key, m);
  }
  return m;
}
