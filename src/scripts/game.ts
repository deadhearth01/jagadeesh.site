// Game mode: the island, a garage of vehicles on real springs, and the instruments around them.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { N8AOPass } from 'n8ao';
import { STOPS } from '../data/journey';
import type { Stop } from '../data/journey';
import { groundY, heightAt, isLand, SITE_RADIUS, SITE_Y } from './world/height';
import { buildTerrain, scatter } from './world/terrain';
import { buildSea } from './world/sea';
import { buildLandmark } from './world/landmarks';
import type { Crate, Landmark } from './world/landmarks';
import { box, cyl, label, panel, printed, rippleCloth, sphere, FONT_MONO, FONT_SANS } from './world/kit';
import { ACCENT, CARD, INK, MARIGOLD, PAPER, SAGE, SEA_DEEP, mat, mix } from './world/palette';
import { Vehicle, addSolid, addSlab, createWorld } from './world/physics';
import { SAMPLES, SEG, buildRoad, nearestSample, onRoad, park, route, stopSample } from './world/route';
import { SPECS, buildVehicle, rideHeight } from './world/vehicles';
import type { VehicleModel } from './world/vehicles';
import { ambience, buzz, hush, setEngine, sfx, skidSound, unlock } from './audio';

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = matchMedia('(pointer: coarse)').matches;
const damp = (a: number, b: number, lambda: number, dt: number) => a + (b - a) * (1 - Math.exp(-lambda * dt));
const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
};

export interface Game { enter: () => void; exit: () => void }
type View = 'fly' | 'drive' | 'map';
type Cam = 'chase' | 'high';

interface Prop { mesh: THREE.Object3D; body: CANNON.Body; home: CANNON.Vec3; weight: number }

export async function createGame(progress: (msg: string) => void): Promise<Game> {
  const canvas = $<HTMLCanvasElement>('#world');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const lowPower = touch || (navigator.hardwareConcurrency || 8) <= 4;
  renderer.setPixelRatio(Math.min(devicePixelRatio, lowPower ? 1.6 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const SKY = '#C6D6FF';
  renderer.setClearColor(SKY);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(SKY, 120, 420);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 2600);

  // ---- light: a warm sun from the north-west, a cool sky to fill the shadows -----------
  scene.add(new THREE.HemisphereLight('#FFFFFF', '#B9C3FF', 1.5));
  const sun = new THREE.DirectionalLight('#FFFAF0', 2.25);
  const SUN_DIR = new THREE.Vector3(-0.55, 1, -0.38).normalize();
  sun.castShadow = true;
  sun.shadow.mapSize.set(lowPower ? 2048 : 4096, lowPower ? 2048 : 4096);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  sun.shadow.radius = 2.2;
  scene.add(sun, sun.target);

  progress('Pouring the sea');
  await nextFrame();
  const sea = buildSea();
  scene.add(sea.mesh);

  progress('Cutting the terraces');
  await nextFrame();
  scene.add(buildTerrain());

  // ---- physics -------------------------------------------------------------------
  progress('Laying the ground');
  await nextFrame();
  const world = createWorld();
  const props: Prop[] = [];
  function addProp(mesh: THREE.Object3D, shape: CANNON.Shape, mass: number, x: number, z: number, lift = 0.6, weight = 4): void {
    const y = groundY(x, z) + lift;
    const body = new CANNON.Body({ mass, shape, allowSleep: true, sleepSpeedLimit: 0.25, sleepTimeLimit: 0.6, linearDamping: 0.12, angularDamping: 0.3 });
    body.position.set(x, y, z);
    world.addBody(body);
    scene.add(mesh);
    mesh.traverse((c) => { if ((c as THREE.Mesh).isMesh) { c.castShadow = true; c.receiveShadow = true; } });
    props.push({ mesh, body, home: new CANNON.Vec3(x, y + 0.6, z), weight });
  }

  // ---- places -------------------------------------------------------------------
  progress('Building fourteen places');
  await nextFrame();
  const marks: (Landmark & { crates?: Crate[] })[] = [];
  const cloths: THREE.Mesh[] = [];
  const rings: THREE.Mesh[] = [];
  STOPS.forEach((s, i) => {
    const lm = buildLandmark(s);
    const y = SITE_Y[s.id];
    lm.group.position.set(s.pos[0], y, s.pos[1]);
    scene.add(lm.group);
    marks.push(lm);
    cloths.push(...lm.cloth);
    for (const c of lm.solid) addSolid(world, c, s.pos[0], y, s.pos[1]);
    const p = park[i];
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.9, 2.02, 56), new THREE.MeshBasicMaterial({ color: MARIGOLD, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(p.x, route[stopSample[i]].y + 0.05, p.z);
    ring.userData.i = i;
    scene.add(ring);
    rings.push(ring);
  });
  const harbourIndex = STOPS.findIndex((s) => s.kind === 'harbour');
  const crates = marks[harbourIndex].crates ?? [];

  // loose things that can be nudged, knocked over and shoved into the sea
  {
    const at = (id: string) => STOPS.find((s) => s.id === id)!.pos;
    const cone = () => { const g = new THREE.Group(); g.add(cyl(0.05, 0.26, 0.62, ACCENT, 12, 0, -0.31, 0), box(0.62, 0.05, 0.62, INK, 0, -0.33, 0), cyl(0.12, 0.17, 0.12, PAPER, 12, 0, -0.08, 0)); return g; };
    const crateMesh = (c: string, s = 0.9) => { const g = new THREE.Group(); g.add(box(s, s, s, c, 0, -s / 2, 0), box(s + 0.03, 0.07, s + 0.03, INK, 0, -s / 2, 0), box(s + 0.03, 0.07, s + 0.03, INK, 0, s / 2 - 0.07, 0)); return g; };
    const barrel = (c: string) => { const g = new THREE.Group(); g.add(cyl(0.38, 0.38, 1.0, c, 16, 0, -0.5, 0), cyl(0.4, 0.4, 0.06, INK, 16, 0, -0.2, 0), cyl(0.4, 0.4, 0.06, INK, 16, 0, 0.16, 0)); return g; };
    const [cx, cz] = at('rover-club');
    for (let k = 0; k < 6; k++) addProp(cone(), new CANNON.Cylinder(0.08, 0.3, 0.64, 8), 1.4, cx + 5 + k * 2.2, cz - 0.4 + Math.sin(k * 1.6) * 1.2, 0.4, 1);
    [[-6.2, 2.6, 0, MARIGOLD], [-5.2, 2.9, 0, CARD], [-5.7, 2.7, 1, CARD]].forEach(([x, z, lv, c]) => addProp(crateMesh(c as string), new CANNON.Box(new CANNON.Vec3(0.45, 0.45, 0.45)), 6, cx + (x as number), cz + (z as number), 0.5 + (lv as number) * 0.92, 5));
    const [lx, lz] = at('landing');
    const ball = sphere(0.6, PAPER, 0, 0, 0, 24); ball.add(sphere(0.605, ACCENT, 0, 0, 0, 24)); (ball.children[0] as THREE.Mesh).scale.set(1, 0.34, 1);
    addProp(ball, new CANNON.Sphere(0.6), 1.2, lx + 4.5, lz + 6, 0.7, 1);
    const [bx, bz] = at('chitti');
    for (let k = 0; k < 4; k++) { const g = new THREE.Group(); g.add(box(1.2, 0.24, 0.86, [INK, ACCENT, CARD, INK][k], 0, -0.12, 0), box(1.1, 0.16, 0.88, PAPER, 0.06, -0.08, 0)); addProp(g, new CANNON.Box(new CANNON.Vec3(0.6, 0.12, 0.43)), 3, bx + 4.6 + (k % 2) * 0.2, bz + 3.6, 0.2 + k * 0.26, 3); }
    const [ax, az] = at('avni');
    for (let k = 0; k < 6; k++) addProp(crateMesh('#E8D9BC', 0.8), new CANNON.Box(new CANNON.Vec3(0.4, 0.4, 0.4)), 2.2, ax + 6.6 + (k % 3) * 0.86 - (k > 2 ? 0.4 : 0), az + 3.2, 0.45 + Math.floor(k / 3) * 0.82, 2);
    const [hx, hz] = at('harbour');
    for (let k = 0; k < 6; k++) addProp(barrel([ACCENT, PAPER, MARIGOLD][k % 3]), new CANNON.Cylinder(0.38, 0.38, 1.0, 12), 7, hx - 12.4 + (k % 3) * 0.9, hz + 0.9 + Math.floor(k / 3) * 0.9, 0.7, 6);
    for (let k = 0; k < 3; k++) addProp(crateMesh(CARD, 1.0), new CANNON.Box(new CANNON.Vec3(0.5, 0.5, 0.5)), 8, hx - 3.2 + k * 1.15, hz + 6.0, 0.7, 6);
    const [ox, oz] = at('commons');
    const foot = sphere(0.42, PAPER, 0, 0, 0, 16); for (let k = 0; k < 5; k++) { const d = sphere(0.14, INK, 0, 0, 0, 8); d.position.setFromSphericalCoords(0.36, 0.6 + (k % 2) * 1.6, k * 1.3); foot.add(d); }
    addProp(foot, new CANNON.Sphere(0.42), 0.8, ox - 0.5, oz + 2.6, 0.6, 1);
    // the test ramp at base camp is real: take it at speed
    addSlab(world, cx + 7.4, SITE_Y['rover-club'] + 0.44, cz - 3.6, [1.78, 0.06, 1.1], 0, Math.atan2(1.0, 3.4));
  }

  // ---- the road -----------------------------------------------------------------
  scene.add(buildRoad('#7F84B4', '#D3D0DF', ACCENT));
  /** Height of whatever is under a point: the road if there is one, the terrace if not. */
  const surfaceY = (x: number, z: number) => (onRoad(x, z) > 0.6 ? Math.max(groundY(x, z), route[nearestSample(x, z)].y) : groundY(x, z));

  // ---- survey markers: small things to collect along the way ---------------------------
  const markers: { mesh: THREE.Mesh; x: number; z: number; y: number; got: boolean; pop: number }[] = [];
  {
    const geo = new THREE.OctahedronGeometry(0.42, 0);
    geo.scale(0.8, 1.15, 0.8);
    const mtl = new THREE.MeshLambertMaterial({ color: MARIGOLD, emissive: '#7A4B00', emissiveIntensity: 0.35 });
    for (let k = 26; k < SAMPLES - 14; k += 21) {
      const p = route[k];
      if (!isLand(p.x, p.z, 0.5)) continue;
      if (park.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 7)) continue;
      const m = new THREE.Mesh(geo, mtl);
      const y = p.y + 1.2;
      m.position.set(p.x, y, p.z);
      m.castShadow = true;
      scene.add(m);
      markers.push({ mesh: m, x: p.x, z: p.z, y, got: false, pop: 0 });
    }
  }
  // paper confetti for the moments that deserve it
  const CONF = 90;
  const confGeo = new THREE.PlaneGeometry(0.34, 0.2);
  const conf = new THREE.InstancedMesh(confGeo, new THREE.MeshBasicMaterial({ color: '#FFFFFF', side: THREE.DoubleSide }), CONF);
  conf.frustumCulled = false;
  const confP = Array.from({ length: CONF }, () => ({ x: 0, y: -60, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, life: 0 }));
  { const cols = [ACCENT, MARIGOLD, PAPER, '#2B51E0', PAPER]; for (let k = 0; k < CONF; k++) conf.setColorAt(k, new THREE.Color(cols[k % cols.length])); }
  scene.add(conf);
  function celebrate(x: number, y: number, z: number, n = CONF): void {
    for (let k = 0; k < n; k++) {
      const c = confP[k], a = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 5;
      c.x = x; c.y = y + 1; c.z = z; c.vx = Math.cos(a) * sp; c.vz = Math.sin(a) * sp; c.vy = 8 + Math.random() * 7; c.rx = Math.random() * 6; c.ry = Math.random() * 6; c.life = 1;
    }
  }

  // ---- trees --------------------------------------------------------------------
  progress('Planting trees');
  await nextFrame();
  {
    const avoid = STOPS.map((s) => ({ x: s.pos[0], z: s.pos[1], r: SITE_RADIUS[s.kind] + 3 }));
    const pts = scatter(avoid, route);
    const crown = new THREE.ConeGeometry(0.62, 1.7, 9); crown.translate(0, 1.2, 0);
    const trunk = new THREE.CylinderGeometry(0.07, 0.09, 0.45, 6); trunk.translate(0, 0.22, 0);
    const crowns = new THREE.InstancedMesh(crown, new THREE.MeshLambertMaterial({ color: '#FFFFFF' }), pts.length);
    const trunks = new THREE.InstancedMesh(trunk, mat(INK), pts.length);
    const m4 = new THREE.Matrix4();
    const tints = [mix(SAGE, PAPER, 0.25), mix(SAGE, '#7FB18E', 0.4), mix(SAGE, PAPER, 0.55)];
    pts.forEach((p, k) => {
      m4.makeScale(p.s, p.s * (0.85 + p.v * 0.5), p.s).setPosition(p.x, groundY(p.x, p.z), p.z);
      crowns.setMatrixAt(k, m4); trunks.setMatrixAt(k, m4);
      crowns.setColorAt(k, tints[Math.floor(p.v * 2.99)]);
    });
    crowns.castShadow = true; crowns.receiveShadow = true;
    scene.add(crowns, trunks);
    for (const p of pts) addSolid(world, { x: p.x, z: p.z, r: 0.2 * p.s, h: 2.2 }, 0, groundY(p.x, p.z), 0);
  }

  // ---- what is printed on the water: the map's own lettering ------------------------
  const boats: THREE.Group[] = [];
  {
    const flat = (m: THREE.Mesh, x: number, z: number, rot = 0) => { m.rotation.x = -Math.PI / 2; m.rotation.z = rot; m.position.set(x, 0.06, z); m.renderOrder = 2; scene.add(m); };
    const water = (text: string, w: number, h: number, size: number, x: number, z: number, rot = 0, mono = false) =>
      flat(panel(w, h, label(text, { w, h, size, bg: null, color: '#E3EAFF', font: mono ? FONT_MONO : FONT_SANS, weight: mono ? 400 : 300, spacing: mono ? 0 : size * 0.34, stretch: mono ? 'normal' : 'expanded' }), { transparent: true }), x, z, rot);
    water('EXPLORE', 60, 9, 5.4, -86, -66, 0.08);
    water('LEARN', 50, 9, 5.4, -6, -72, -0.03);
    water('BUILD', 50, 9, 5.4, 88, -64, -0.1);
    water('Bay of Shipped Things', 46, 4, 2.0, 44, 79, 0.04, true);
    water('to Delaware, 13,000 km', 40, 4, 1.9, -128, 54, -0.5, true);
    water('open water: your project goes here', 52, 4, 1.9, 150, 36, 0.16, true);
    flat(panel(30, 30, printed(30, 30, (c, w) => {
      const m = w / 2;
      c.translate(m, m);
      c.strokeStyle = '#E3EAFF'; c.fillStyle = '#E3EAFF'; c.lineWidth = 0.12;
      c.beginPath(); c.arc(0, 0, 9.6, 0, 7); c.stroke();
      c.lineWidth = 0.07; c.beginPath(); c.arc(0, 0, 11.2, 0, 7); c.stroke();
      for (let k = 0; k < 72; k++) { c.save(); c.rotate((k / 72) * Math.PI * 2); c.fillRect(-0.04, -11.2, 0.08, k % 9 === 0 ? 1.6 : 0.6); c.restore(); }
      for (let k = 0; k < 4; k++) {
        c.save(); c.rotate((k / 4) * Math.PI * 2);
        c.beginPath(); c.moveTo(0, -9.2); c.lineTo(1.3, 0); c.lineTo(0, 0); c.closePath(); c.fill();
        c.beginPath(); c.moveTo(0, -9.2); c.lineTo(-1.3, 0); c.lineTo(0, 0); c.closePath(); c.stroke();
        c.restore();
      }
      c.font = `500 2.2px ${FONT_MONO}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('N', 0, -13.2);
    }, 34), { transparent: true }), -118, 76);
    const boat = (x: number, z: number, ry: number, col: string) => {
      const g = new THREE.Group();
      const hullGeo = new THREE.CylinderGeometry(0.5, 0.2, 0.5, 4); hullGeo.rotateY(Math.PI / 4); hullGeo.scale(2.6, 1, 0.9);
      const hull = new THREE.Mesh(hullGeo, mat(PAPER)); hull.position.y = 0.2;
      const sailGeo = new THREE.BufferGeometry(); sailGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.5, 0, 0, 3.2, 0, 1.5, 0.6, 0], 3)); sailGeo.computeVertexNormals();
      g.add(hull, new THREE.Mesh(sailGeo, new THREE.MeshLambertMaterial({ color: col, side: THREE.DoubleSide })));
      g.position.set(x, 0, z); g.rotation.y = ry; g.traverse((o) => { o.castShadow = true; });
      scene.add(g); return g;
    };
    boats.push(boat(-60, 62, 0.4, PAPER), boat(4, -58, 2.2, PAPER), boat(128, -34, 1.2, PAPER), boat(96, 60, -0.6, ACCENT), boat(-134, -30, 0.9, PAPER));
  }

  // ---- vehicle ------------------------------------------------------------------
  progress('Rolling out the rover');
  await nextFrame();
  let V!: Vehicle;
  let model!: VehicleModel;
  let vehicleIndex = 0;
  const wheelRoot = new THREE.Group();
  scene.add(wheelRoot);
  function spawnVehicle(i: number, x: number, z: number, yaw: number, drop = 0.6): void {
    if (V) { V.dispose(); scene.remove(model.body); wheelRoot.clear(); }
    vehicleIndex = i;
    const spec = SPECS[i];
    V = new Vehicle(world, spec, x, surfaceY(x, z) + rideHeight(spec) + drop, z, yaw);
    model = buildVehicle(spec);
    scene.add(model.body);
    for (const w of model.wheels) if (w) wheelRoot.add(w);
    setEngine(spec.id);
    V.body.addEventListener('collide', onHit);
  }
  let lastKnock = 0, comboT = 0;
  const combo = new Set<Prop>();
  function onHit(e: { body: CANNON.Body; contact: CANNON.ContactEquation }): void {
    const now = performance.now();
    if (now - lastKnock < 110 || view !== 'drive') return;
    const hard = Math.abs(e.contact.getImpactVelocityAlongNormal());
    if (hard < 1.6) return;
    const prop = props.find((p) => p.body === e.body);
    if (prop) {
      sfx.knock(prop.weight, hard); lastKnock = now;
      if (now - comboT > 3200) combo.clear();
      combo.add(prop); comboT = now;
      if (combo.size >= 3) toast(`${combo.size} things sent flying`);
    }
    else if (e.body.mass === 0 && e.body.shapes[0] instanceof CANNON.Cylinder && hard > 3) { sfx.thud(); lastKnock = now; }
  }
  spawnVehicle(0, park[0].x, park[0].z, -0.25);

  // dust kicked up by the driven wheels
  const DUST = 40;
  const dust = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 7, 5), new THREE.MeshBasicMaterial({ color: '#F6F1E2', transparent: true, opacity: 0.85 }), DUST);
  dust.frustumCulled = false;
  const dustP = Array.from({ length: DUST }, () => ({ x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, life: 0 }));
  let dustI = 0, dustT = 0;
  scene.add(dust);
  const dm = new THREE.Matrix4();

  // rubber left on the road when the tyres let go
  const MARKS = 700;
  const markGeo = new THREE.PlaneGeometry(0.5, 0.3); markGeo.rotateX(-Math.PI / 2);
  const marksMesh = new THREE.InstancedMesh(markGeo, new THREE.MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.2, depthWrite: false }), MARKS);
  marksMesh.frustumCulled = false; marksMesh.renderOrder = 3;
  { const z = new THREE.Matrix4().makeScale(0, 0, 0); for (let k = 0; k < MARKS; k++) marksMesh.setMatrixAt(k, z); }
  scene.add(marksMesh);
  let markI = 0;
  const lastMark = new Map<number, { x: number; z: number }>();

  // ---- post: ambient occlusion makes card look like card --------------------------
  let composer: EffectComposer | null = null;
  if (!lowPower) {
    try {
      composer = new EffectComposer(renderer);
      const ao = new N8AOPass(scene, camera, innerWidth, innerHeight);
      ao.configuration.aoRadius = 2.2;
      ao.configuration.distanceFalloff = 1.2;
      ao.configuration.intensity = 2.6;
      ao.configuration.color = new THREE.Color('#252A78');
      ao.configuration.halfRes = true;
      ao.configuration.depthAwareUpsampling = true;
      ao.setQualityMode('Medium');
      composer.addPass(ao);
      composer.addPass(new SMAAPass());
    } catch { composer = null; }
  }

  // ---- state ----------------------------------------------------------------------
  let active = false;
  let view: View = 'fly';
  let flyT = 0;
  let sheetOpen = false, garageOpen = false;
  let near = -1, current = 0;
  const visited = new Set<number>();
  let auto: { cursor: number; goal: number; stop: number; stuck: number } | null = null;
  let clickTarget: THREE.Vector3 | null = null;
  let zoom = 1;
  let camMode: Cam = 'chase';
  const keys = new Set<string>();
  const stick = { on: false, id: -1, ox: 0, oy: 0, x: 0, y: 0, moved: false, t0: 0 };
  const cam = { pos: new THREE.Vector3(0, 190, 260), look: new THREE.Vector3(0, 0, 0) };
  const want = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
  const shift = { x: 0, y: 0 };
  let level = 0, lastStep = 0, air = 0, flipped = 0, sinking = 0, odo = 0, driven = false, complete = false, freewheel = 0;
  const safe = { x: park[0].x, z: park[0].z, yaw: 0, t: 0 };
  let got = 0, streak = 0, streakT = 0;
  const stats = { hops: 0, respawns: 0, lifts: 0, hopAt: [] as string[] };
  const P = V.body.position;
  const pos = () => V.body.position;
  void P;

  // ---- interface -------------------------------------------------------------------
  const root = document.documentElement;
  const markEl = $('#ro-mark');
  markEl.textContent = `0/${markers.length}`;
  const labels = $('#labels');
  const pins = STOPS.map((s, i) => {
    const b = el('button', 'pin' + (s.prize ? ' pin--peak' : ''));
    b.type = 'button';
    b.append(el('span', 'pin__n', String(i).padStart(2, '0')), el('span', 'pin__name', s.place));
    if (s.prize) b.append(el('span', 'pin__alt', '₹' + s.prize.toLocaleString('en-IN')));
    b.addEventListener('click', () => { sfx.press(); travelTo(i); });
    b.addEventListener('pointerenter', () => sfx.hover());
    labels.append(b);
    return b;
  });
  const note = $('#note');
  const ticks = $('#rail-ticks');
  const railBtns = STOPS.map((s, i) => {
    const li = el('li');
    const b = el('button', 'tick' + (s.prize ? ' tick--peak' : ''));
    b.type = 'button';
    b.setAttribute('aria-label', `${String(i).padStart(2, '0')} ${s.place}, ${s.when}`);
    const tip = el('span', 'tick__tip');
    tip.append(el('b', '', s.place), el('span', '', s.year));
    b.append(el('i'), tip);
    b.addEventListener('click', () => { sfx.press(); travelTo(i); });
    b.addEventListener('pointerenter', () => sfx.hover());
    li.append(b); ticks.append(li);
    return b;
  });
  const garage = $('#garage');
  const garageBtns = SPECS.map((s, i) => {
    const b = el('button', 'garage__item');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.append(el('kbd', '', String(i + 1)), el('b', '', s.name), el('span', '', s.blurb));
    b.addEventListener('click', () => { setVehicle(i); toggleGarage(false); });
    b.addEventListener('pointerenter', () => sfx.hover());
    garage.append(b);
    return b;
  });
  document.querySelectorAll<HTMLElement>('#game [data-sfx]').forEach((n) => n.addEventListener('pointerenter', () => sfx.hover()));

  let toastTimer = 0;
  function toast(msg: string): void {
    const t = $('#toast');
    t.textContent = msg; t.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => t.classList.remove('is-on'), 2200);
  }
  function setView(v: View): void {
    view = v;
    root.dataset.view = v;
    $('#btn-map').setAttribute('aria-pressed', String(v === 'map'));
  }
  function showNote(i: number): void {
    const s = STOPS[i];
    note.querySelector('.note__n')!.textContent = String(i).padStart(2, '0');
    note.querySelector('.note__when')!.textContent = s.when;
    note.querySelector('.note__place')!.textContent = s.place;
    note.querySelector('.note__title')!.textContent = s.title;
    note.querySelector('.note__blurb')!.textContent = s.blurb;
    note.dataset.stop = String(i);
    note.classList.add('is-on');
  }
  function refreshRail(): void {
    railBtns.forEach((b, i) => {
      b.classList.toggle('is-seen', visited.has(i));
      b.classList.toggle('is-here', i === current);
      if (i === current) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
    $('#rail-place').textContent = STOPS[current].place;
    $('#rail-count').textContent = visited.size === STOPS.length ? `${STOPS.length}/${STOPS.length} surveyed` : `${String(visited.size).padStart(2, '0')}/${STOPS.length}`;
    $('#btn-next-label').textContent = current >= STOPS.length - 1 ? 'Back to start' : STOPS[current + 1].place;
    if (visited.size === STOPS.length && !complete) { complete = true; setTimeout(() => { sfx.summit(3); toast('All fourteen places surveyed.'); }, 900); }
  }

  // the field note is built from the same data the reading page uses
  function chapter(s: Stop, i: number): HTMLElement {
    const a = el('article', 'chapter');
    const meta = el('p', 'chapter__meta');
    meta.append(el('span', 'chapter__n', String(i).padStart(2, '0')), el('span', 'chapter__place', s.place), el('time', 'chapter__when', s.when));
    a.append(meta, el('h2', 'chapter__title', s.title));
    if (s.role) a.append(el('p', 'chapter__role', s.role));
    if (s.prize) { const p = el('p', 'chapter__prize'); p.append(el('b', '', '₹' + s.prize.toLocaleString('en-IN')), el('span', '', s.placing ?? '')); a.append(p); }
    const body = el('div', 'chapter__body');
    s.body.forEach((t) => body.append(el('p', '', t)));
    if (s.scribble) body.append(el('p', 'scribble', s.scribble));
    a.append(body);
    if (s.facts) { const dl = el('dl', 'facts'); s.facts.forEach(([k, v]) => { const d = el('div'); d.append(el('dt', '', k), el('dd', '', v)); dl.append(d); }); a.append(dl); }
    if (s.works) {
      const ol = el('ol', 'works');
      s.works.forEach((w, k) => {
        const li = el('li', 'work'); li.style.setProperty('--tint', w.tint);
        const plate = el('div', 'work__plate');
        if (w.shot) { const im = el('img'); im.src = w.shot; im.alt = `${w.name} screenshot`; im.loading = 'lazy'; plate.append(im); } else plate.append(el('span', 'work__blank', w.name));
        const head = el('div', 'work__head');
        head.append(el('span', 'work__n', String(k + 1).padStart(2, '0')), el('h3', 'work__name', w.name), el('span', 'work__where', w.where ?? ''));
        li.append(plate, head, el('p', 'work__what', w.what));
        if (w.href) { const l = el('a', 'work__link', 'Visit ' + w.href.replace(/^https?:\/\/(www\.)?/, '').replace(/\/.*$/, '')); l.href = w.href; l.target = '_blank'; l.rel = 'noopener'; li.append(l); }
        ol.append(li);
      });
      a.append(ol);
    }
    if (s.shots) {
      const wrap = el('div', 'shots');
      s.shots.forEach((sh) => { const f = el('figure', 'shot' + (sh.fit === 'contain' ? ' shot--contain' : '')); const im = el('img'); im.src = sh.src; im.alt = sh.alt; im.loading = 'lazy'; f.append(im); if (sh.caption) f.append(el('figcaption', '', sh.caption)); wrap.append(f); });
      a.append(wrap);
    }
    if (s.links) { const ul = el('ul', 'links'); s.links.forEach((l) => { const li = el('li'); const x = el('a', '', l.label); x.href = l.href; if (!l.href.startsWith('mailto:')) { x.target = '_blank'; x.rel = 'noopener'; } li.append(x); ul.append(li); }); a.append(ul); }
    return a;
  }
  function openSheet(i: number, workIndex = -1): void {
    const body = $('#sheet-body');
    body.replaceChildren(chapter(STOPS[i], i));
    const nextI = (i + 1) % STOPS.length;
    $('#sheet-next-label').textContent = i === STOPS.length - 1 ? 'Drive back to the start' : `Drive on to ${STOPS[nextI].place}`;
    $('#sheet-next').dataset.stop = String(nextI);
    sheetOpen = true;
    root.classList.add('sheet-open');
    $('#sheet').setAttribute('aria-hidden', 'false');
    body.scrollTop = 0;
    sfx.paper(); hush(); keys.clear();
    requestAnimationFrame(() => {
      $('#sheet-close').focus({ preventScroll: true });
      if (workIndex >= 0) body.querySelectorAll('.work')[workIndex]?.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
    });
  }
  function closeSheet(): void {
    if (!sheetOpen) return;
    sheetOpen = false;
    root.classList.remove('sheet-open');
    $('#sheet').setAttribute('aria-hidden', 'true');
    sfx.paperClose();
    canvas.focus({ preventScroll: true });
  }
  function toggleGarage(on = !garageOpen): void {
    garageOpen = on;
    garage.classList.toggle('is-on', on);
    $('#btn-vehicle').setAttribute('aria-expanded', String(on));
    garageBtns.forEach((b, i) => b.setAttribute('aria-checked', String(i === vehicleIndex)));
    if (on) sfx.press();
  }
  function setVehicle(i: number): void {
    if (i === vehicleIndex || view !== 'drive') return;
    const p = pos();
    const x = isLand(p.x, p.z, 0.3) ? p.x : safe.x, z = isLand(p.x, p.z, 0.3) ? p.z : safe.z;
    spawnVehicle(i, x, z, V.yaw(), 1.4);
    $('#btn-vehicle-label').textContent = SPECS[i].name;
    garageBtns.forEach((b, k) => b.setAttribute('aria-checked', String(k === i)));
    sfx.swap();
    toast(`${SPECS[i].name}. ${SPECS[i].blurb}`);
    auto = null; clickTarget = null;
  }

  const veil = $('#veil');
  function travelTo(i: number): void {
    if (view === 'fly') return;
    if (view === 'map') { setView('drive'); sfx.drop(); }
    closeSheet();
    clickTarget = null;
    if (near === i) { auto = null; openSheet(i); return; }
    const p = pos();
    const from = nearestSample(p.x, p.z), goal = stopSample[i];
    const far = Math.abs(goal - from) * SEG > 95;
    if (far) {
      // a long haul: lift the vehicle and set it down a short drive from the place
      const dir = Math.sign(goal - from) || 1;
      const k = Math.max(0, Math.min(SAMPLES, goal - dir * 34));
      veil.classList.add('is-on'); stats.lifts++;
      sfx.lift();
      setTimeout(() => {
        const a = route[k], b = route[Math.max(0, Math.min(SAMPLES, k + dir * 3))];
        V.place(a.x, a.y + rideHeight(V.spec) + 1.0, a.z, Math.atan2(-(b.z - a.z), b.x - a.x));
        cam.pos.set(a.x - 8, 40, a.z + 46); cam.look.set(a.x, 2, a.z);
        auto = { cursor: k, goal, stop: i, stuck: 0 };
        veil.classList.remove('is-on');
      }, 420);
      return;
    }
    auto = { cursor: from, goal, stop: i, stuck: 0 };
  }
  const nextStop = () => travelTo(!visited.has(0) ? 0 : ((near >= 0 ? near : current) + 1) % STOPS.length);
  const prevStop = () => travelTo(Math.max(0, (near >= 0 ? near : current) - 1));
  function toggleMap(): void {
    if (view === 'drive') { setView('map'); sfx.lift(); auto = null; clickTarget = null; toggleGarage(false); }
    else if (view === 'map') { setView('drive'); sfx.drop(); }
  }
  function respawn(msg: string): void {
    V.place(safe.x, surfaceY(safe.x, safe.z) + rideHeight(V.spec) + 1.4, safe.z, safe.yaw);
    auto = null; clickTarget = null; sinking = 0; flipped = 0; stats.respawns++;
    toast(msg);
  }

  $('#btn-map').addEventListener('click', toggleMap);
  $('#btn-vehicle').addEventListener('click', () => toggleGarage());
  $('#btn-next').addEventListener('click', () => { sfx.press(); nextStop(); });
  $('#btn-prev').addEventListener('click', () => { sfx.press(); prevStop(); });
  $('#note-open').addEventListener('click', () => openSheet(Number(note.dataset.stop)));
  $('#sheet-close').addEventListener('click', closeSheet);
  $('#sheet-scrim').addEventListener('click', closeSheet);
  $('#sheet-next').addEventListener('click', () => { sfx.press(); travelTo(Number($('#sheet-next').dataset.stop)); });

  // ---- input -----------------------------------------------------------------------
  const DRIVE_KEYS = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'];
  addEventListener('keydown', (e) => {
    if (!active || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target instanceof Element && e.target.closest('.game-versions')) return;
    const k = e.key.toLowerCase();
    if (sheetOpen) { if (k === 'escape') closeSheet(); return; }
    if (view === 'fly') { flyT = 99; return; }
    const inControl = document.activeElement instanceof HTMLButtonElement || document.activeElement instanceof HTMLAnchorElement;
    if (DRIVE_KEYS.includes(k)) { keys.add(k); auto = null; clickTarget = null; e.preventDefault(); if (view === 'map') toggleMap(); if (garageOpen) toggleGarage(false); return; }
    if (k === ' ' && !inControl) { e.preventDefault(); keys.add(' '); return; }
    if (k === 'shift') keys.add('shift');
    if ((k === 'enter' || k === 'e') && !inControl && near >= 0) { e.preventDefault(); openSheet(near); }
    else if (k === 'm') toggleMap();
    else if (k === 'escape') { if (garageOpen) toggleGarage(false); else if (view === 'map') toggleMap(); }
    else if (k === 'n') { e.preventDefault(); sfx.press(); nextStop(); }
    else if (k === 'c') { camMode = camMode === 'chase' ? 'high' : 'chase'; root.dataset.cam = camMode; sfx.toggle(camMode === 'chase'); toast(camMode === 'chase' ? 'Chase camera. Drive it like a car.' : 'High camera. Point where you want to go.'); }
    else if (k === 'b') { sfx.press(); prevStop(); }
    else if (k === 'h') sfx.honk(V.spec.id);
    else if (k === 'r') respawn('Back on the route.');
    else if (k === 'v') toggleGarage();
    else if (['1', '2', '3', '4'].includes(k)) setVehicle(Number(k) - 1);
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => keys.clear());

  const stickEl = $('#stick');
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const ping = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.6, 40), new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 0, side: THREE.DoubleSide }));
  ping.rotation.x = -Math.PI / 2;
  scene.add(ping);
  let pingT = 1;
  function pick(clientX: number, clientY: number): void {
    const r = canvas.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    if (near === harbourIndex || view === 'map') {
      const hit = ray.intersectObjects(crates.map((c) => c.mesh), true)[0];
      if (hit) {
        let o: THREE.Object3D | null = hit.object;
        while (o && o.userData.work === undefined) o = o.parent;
        if (o) { sfx.crate(); if (view === 'map') toggleMap(); openSheet(harbourIndex, o.userData.work as number); return; }
      }
    }
    const o = ray.ray.origin, d = ray.ray.direction;
    if (d.y >= -0.01) return;
    let t = Math.max(0, (o.y - 20) / -d.y);
    for (let k = 0; k < 700; k++, t += 0.4) {
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
      if (y <= 0.02) return;
      if (heightAt(x, z) > 0.1 && y <= groundY(x, z)) {
        if (view === 'map') {
          let bi = 0, bd = Infinity;
          park.forEach((p, i) => { const dd = (p.x - x) ** 2 + (p.z - z) ** 2; if (dd < bd) { bd = dd; bi = i; } });
          sfx.press(); travelTo(bi);
          return;
        }
        clickTarget = new THREE.Vector3(x, 0, z);
        auto = null;
        ping.position.set(x, groundY(x, z) + 0.06, z); pingT = 0;
        sfx.waypoint();
        return;
      }
    }
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (!active) return;
    unlock();
    if (view === 'fly') { flyT = 99; return; }
    if (garageOpen) toggleGarage(false);
    canvas.setPointerCapture(e.pointerId);
    Object.assign(stick, { on: true, id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0, moved: false, t0: performance.now() });
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!stick.on || e.pointerId !== stick.id) return;
    const dx = e.clientX - stick.ox, dy = e.clientY - stick.oy;
    if (!stick.moved && Math.hypot(dx, dy) > 12 && view === 'drive') {
      stick.moved = true; auto = null; clickTarget = null;
      stickEl.style.left = `${stick.ox}px`; stickEl.style.top = `${stick.oy}px`; stickEl.classList.add('is-on');
      buzz(6);
    }
    if (stick.moved) {
      const len = Math.hypot(dx, dy), max = 52, k = Math.min(1, len / max);
      stick.x = (dx / (len || 1)) * k; stick.y = (-dy / (len || 1)) * k;
      (stickEl.firstElementChild as HTMLElement).style.transform = `translate(${stick.x * max}px, ${-stick.y * max}px)`;
    }
  });
  const release = (e: PointerEvent) => {
    if (!stick.on || e.pointerId !== stick.id) return;
    if (!stick.moved && performance.now() - stick.t0 < 450) pick(e.clientX, e.clientY);
    stick.on = false; stick.x = stick.y = 0; stick.moved = false;
    stickEl.classList.remove('is-on');
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('wheel', (e) => {
    if (view !== 'drive') return;
    e.preventDefault();
    zoom = Math.min(1.9, Math.max(0.5, zoom * Math.exp(e.deltaY * 0.0012)));
  }, { passive: false });

  // ---- camera ----------------------------------------------------------------------
  const OFF = new THREE.Vector3(-0.24, 0.62, 0.75).normalize();
  const FWD = new THREE.Vector2(-OFF.x, -OFF.z).normalize();
  const RIGHT = new THREE.Vector2(-FWD.y, FWD.x);
  function resize(): void {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    composer?.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();

  let camYaw = -0.25; // the chase camera swings round behind the car, a beat late
  function desiredCamera(t: number, dt: number): void {
    const portrait = camera.aspect < 0.8;
    const p = pos();
    let fov = 30;
    if (view === 'fly') {
      // one slow pass over the whole island before the camera comes down to the vehicle
      const u = Math.min(1, flyT / 3.4), e = u * u * (3 - 2 * u);
      const rad = (portrait ? 480 : 300) * (1 - e * 0.5);
      want.look.set(THREE.MathUtils.lerp(10, p.x, e), 0, THREE.MathUtils.lerp(10, p.z, e));
      want.pos.set(want.look.x + Math.sin(0.5 - e * 0.8) * rad * 0.3, rad * 0.6, want.look.z + rad * 0.82);
    } else if (view === 'map') {
      const tan = Math.tan((15 * Math.PI) / 180);
      if (portrait) {
        const d = Math.max(300 / (2 * tan), 206 / (2 * tan * camera.aspect)) + 30;
        want.look.set(-6, 0, 2);
        want.pos.set(-6 - d * 0.3, d * 0.95, 2);
      } else {
        const d = Math.max(330, 300 / (2 * tan * camera.aspect) + 20);
        want.look.set(0, 0, 4);
        want.pos.set(0, d * 0.95, d * 0.32);
      }
    } else if (camMode === 'chase') {
      // behind and above the car, looking down the road; pulls back and widens with speed
      const v = V.speed(), sp = Math.min(1, Math.abs(v) / 22);
      const yaw = V.yaw() + (V.reversing && v < -1 ? Math.PI : 0);
      let d = yaw - camYaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      camYaw += d * Math.min(1, dt * (2.2 + sp * 2.4));
      const back = (portrait ? 15 : 11.5) * zoom * (1 + sp * 0.28), up = (portrait ? 7.4 : 5.2) * zoom * (1 + sp * 0.1);
      const fx = Math.cos(camYaw), fz = -Math.sin(camYaw);
      fov = 46 + sp * 9;
      if (near >= 0) {
        // at a place the camera steps back so the whole building is in frame
        const s = STOPS[near], k = 1.7;
        want.look.set(p.x * 0.45 + s.pos[0] * 0.55, SITE_Y[s.id] + marks[near].top * 0.34, p.z * 0.45 + s.pos[1] * 0.55);
        want.pos.set(p.x - fx * back * k * 0.5 + 3, p.y + up * k * 1.25, p.z - fz * back * k * 0.5 + back * k * 0.95);
        fov = 40;
      } else {
        want.look.set(p.x + fx * (3.2 + sp * 4), p.y + 1.1, p.z + fz * (3.2 + sp * 4));
        want.pos.set(p.x - fx * back, p.y + up, p.z - fz * back);
      }
      // never let the ground come between the camera and the car
      const floor = surfaceY(want.pos.x, want.pos.z) + 1.6;
      if (want.pos.y < floor) want.pos.y = floor;
    } else {
      const sp = Math.min(1, Math.abs(V.speed()) / 20);
      const base = (portrait ? 66 : 46) * zoom * (1 + sp * 0.14);
      const f = V.heading();
      let dist = base, lx = p.x + f.x * sp * 5, lz = p.z + f.z * sp * 5, ly = p.y + 0.6;
      if (near >= 0) {
        const s = STOPS[near];
        lx = p.x * 0.5 + s.pos[0] * 0.5; lz = p.z * 0.55 + (s.pos[1] - 1) * 0.45; ly = SITE_Y[s.id] + marks[near].top * 0.26;
        dist = base * 0.86 * (s.kind === 'harbour' ? 1.25 : 1);
      }
      want.look.set(lx, ly, lz);
      want.pos.set(lx + OFF.x * dist, ly + OFF.y * dist, lz + OFF.z * dist);
    }
    if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = damp(camera.fov, fov, 3, dt); camera.updateProjectionMatrix(); }
    void t;
  }

  // ---- driving ---------------------------------------------------------------------
  function drive(dt: number): void {
    const p = pos();
    let ix = 0, iy = 0, boost = 1;
    const free = view === 'drive' && !sheetOpen;
    if (free) {
      if (keys.has('arrowup') || keys.has('w')) iy += 1;
      if (keys.has('arrowdown') || keys.has('s')) iy -= 1;
      if (keys.has('arrowleft') || keys.has('a')) ix -= 1;
      if (keys.has('arrowright') || keys.has('d')) ix += 1;
      if (keys.has('shift')) boost = 1.3;
      if (stick.moved) { ix = stick.x; iy = stick.y; }
    }
    let top = V.spec.top * boost;

    if (auto && free) {
      const dir = Math.sign(auto.goal - auto.cursor) || 1;
      while (auto.cursor !== auto.goal && Math.hypot(route[auto.cursor].x - p.x, route[auto.cursor].z - p.z) < 5) auto.cursor += dir;
      const last = auto.cursor === auto.goal;
      const target = last ? park[auto.stop] : route[auto.cursor];
      const d = Math.hypot(target.x - p.x, target.z - p.z);
      const remaining = Math.abs(auto.goal - auto.cursor) * SEG + d;
      if (last && (d < 2 || (d < 3.4 && Math.abs(V.speed()) < 0.5))) { auto = null; V.seek(0, 0, 0, top, dt); return; }
      // look a little further up the road to judge the bend, and slow for it
      const ahead = route[Math.max(0, Math.min(SAMPLES, auto.cursor + dir * 12))];
      const f = V.heading();
      const bend = Math.abs(Math.atan2(f.z * (ahead.x - p.x) - f.x * (ahead.z - p.z), f.x * (ahead.x - p.x) + f.z * (ahead.z - p.z)));
      top = Math.min(V.spec.top * 0.92, Math.max(3.2, remaining * 0.8 + 1.5)) * (1 - Math.min(0.5, bend * 0.55));
      auto.stuck = Math.abs(V.speed()) < 0.7 ? auto.stuck + dt : 0;
      if (auto.stuck > 2.6) {
        const k = Math.max(0, Math.min(SAMPLES, auto.cursor + dir * 6));
        const a = route[k], b = route[Math.max(0, Math.min(SAMPLES, k + dir * 2))];
        V.place(a.x, a.y + rideHeight(V.spec) + 0.7, a.z, Math.atan2(-(b.z - a.z), b.x - a.x));
        stats.hopAt.push(`${p.x.toFixed(1)},${p.z.toFixed(1)}→stop${auto.stop}`);
        auto.cursor = k; auto.stuck = 0; stats.hops++;
      }
      V.seek(target.x - p.x, target.z - p.z, 1, top, dt);
    } else if (clickTarget && free) {
      const d = Math.hypot(clickTarget.x - p.x, clickTarget.z - p.z);
      if (d < 1.6) { clickTarget = null; V.seek(0, 0, 0, top, dt); }
      else V.seek(clickTarget.x - p.x, clickTarget.z - p.z, 1, Math.min(top, d * 1.1 + 2), dt);
    } else if (camMode === 'chase') {
      // a real car: throttle and brake on one axis, steering on the other, and a handbrake
      V.manual(free ? iy : 0, free ? -ix : 0, free && keys.has(' '), top, dt);
    } else {
      // from the high camera, push the stick where you want to go and the driver sorts it out
      const dx = RIGHT.x * ix + FWD.x * iy, dz = RIGHT.y * ix + FWD.y * iy;
      V.seek(dx, dz, free ? Math.min(1, Math.hypot(dx, dz)) : 0, top, dt);
    }
  }

  function afterStep(dt: number, t: number): void {
    const p = pos();
    const spec = V.spec;
    // chassis and wheels follow the simulation
    model.body.position.set(p.x, p.y, p.z);
    model.body.quaternion.set(V.body.quaternion.x, V.body.quaternion.y, V.body.quaternion.z, V.body.quaternion.w);
    V.rv.wheelInfos.forEach((w, i) => {
      const m = model.wheels[i];
      if (!m) return;
      V.rv.updateWheelTransform(i);
      const tr = w.worldTransform;
      m.position.set(tr.position.x, tr.position.y, tr.position.z);
      m.quaternion.set(tr.quaternion.x, tr.quaternion.y, tr.quaternion.z, tr.quaternion.w);
    });
    const v = V.speed(), speed = Math.abs(v);
    if (model.lean) model.lean.rotation.x = damp(model.lean.rotation.x, -V.steerNow * Math.min(1, speed / 6) * 0.75, 8, dt);
    if (model.bars) model.bars.rotation.y = V.steerNow;
    const pedals = model.body.userData.pedals as THREE.Object3D | undefined;
    if (pedals) pedals.rotation.z -= v * dt * 1.6;
    const head = model.body.userData.head as THREE.Object3D | undefined;
    if (head) head.rotation.y = damp(head.rotation.y, near >= 0 ? Math.atan2(-(STOPS[near].pos[1] - p.z), STOPS[near].pos[0] - p.x) - V.yaw() : Math.sin(t * 0.7) * 0.25, 4, dt);
    const pennant = model.body.userData.pennant as THREE.Object3D | undefined;
    if (pennant) pennant.rotation.y = Math.sin(t * 9) * 0.25 * Math.min(1, speed / 6 + 0.25);
    const braking = V.braking || keys.has(' ');
    for (const l of model.tail) (l.material as THREE.MeshBasicMaterial).color.set(braking ? '#FF4A2B' : '#7A1F12');

    odo += speed * dt;
    if (odo > 8 && !driven) { driven = true; root.classList.add('has-driven'); }
    const grounded = V.grounded();
    // terrace steps tick under the wheels
    const gy = groundY(p.x, p.z);
    if (gy !== level) {
      const now = performance.now();
      if (now - lastStep > 80 && view === 'drive' && grounded > 0 && speed > 0.6) { sfx.step(gy > level); lastStep = now; }
      level = gy;
    }
    // air time, and the landing that follows
    if (grounded === 0) air += dt;
    else { if (air > 0.32) { sfx.land(Math.min(8, air * 9)); toast(air > 0.9 ? `${air.toFixed(1)} s of air` : ''); } air = 0; }
    // remember the last good ground
    if (grounded >= spec.wheels.length - 1 && V.upright() > 0.85 && heightAt(p.x, p.z) > 0.9 && t - safe.t > 0.4) { safe.x = p.x; safe.z = p.z; safe.yaw = V.yaw(); safe.t = t; }
    // in the drink
    if (p.y < -0.75 && !sinking) {
      sinking = 0.001; sfx.splash(); buzz([30, 40, 30]);
      for (let k = 0; k < 26; k++) { const d = dustP[dustI++ % DUST], a = (k / 26) * Math.PI * 2; d.x = p.x; d.z = p.z; d.y = 0.1; d.vx = Math.cos(a) * (2 + Math.random() * 3); d.vz = Math.sin(a) * (2 + Math.random() * 3); d.vy = 5 + Math.random() * 4; d.life = 1; }
    }
    if (sinking) { sinking += dt; if (sinking > 0.9) respawn('Splash. Back on dry land.'); }
    // on its roof
    if (V.upright() < 0.3 && speed < 2) { flipped += dt; if (flipped > 1.3) respawn('Flipped. Set back on its wheels.'); } else flipped = 0;
    if (Math.abs(p.x) > 320 || Math.abs(p.z) > 240 || p.y < -8) respawn('Back on the route.');

    // skid marks and the noise that goes with them
    skidSound(view === 'drive' && grounded > 0 && speed > 2.5 ? V.skid : 0);
    if (V.skid > 0.35 && grounded > 0 && speed > 3) {
      const yawNow = V.yaw();
      V.rv.wheelInfos.forEach((w, i) => {
        const ws = spec.wheels[i];
        if (ws.hidden || !(ws.rear ?? ws.x < 0)) return;
        const wp = w.worldTransform.position, prev = lastMark.get(i);
        if (prev && Math.hypot(prev.x - wp.x, prev.z - wp.z) < 0.42) return;
        lastMark.set(i, { x: wp.x, z: wp.z });
        dm.makeRotationY(yawNow).setPosition(wp.x, wp.y - ws.r + 0.035, wp.z);
        marksMesh.setMatrixAt(markI++ % MARKS, dm);
        marksMesh.instanceMatrix.needsUpdate = true;
      });
    }

    // dust
    dustT += dt;
    if (grounded > 0 && (speed > 6 || V.skid > 0.4) && dustT > (V.skid > 0.4 ? 0.02 : 0.05) && spec.id !== 'cycle') {
      dustT = 0;
      const f = V.heading();
      const d = dustP[dustI++ % DUST];
      const side = dustI % 2 ? 1 : -1;
      d.x = p.x - f.x * 1.0 - f.z * 0.7 * side; d.z = p.z - f.z * 1.0 + f.x * 0.7 * side; d.y = p.y - rideHeight(spec) + 0.15;
      d.vx = -f.x * 1.2 + (Math.random() - 0.5); d.vz = -f.z * 1.2 + (Math.random() - 0.5); d.vy = 1.2 + Math.random(); d.life = 1;
    }
    for (let k = 0; k < DUST; k++) {
      const d = dustP[k];
      if (d.life > 0) { d.life -= dt * 1.9; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.vy -= dt * 1.5; }
      const s = d.life > 0 ? Math.sin(d.life * Math.PI) * 1.5 : 0;
      dm.makeScale(s, s, s).setPosition(d.x, d.y, d.z);
      dust.setMatrixAt(k, dm);
    }
    dust.instanceMatrix.needsUpdate = true;

    // the cycle has no engine; its freewheel ticks instead
    if (spec.id === 'cycle' && speed > 1.2 && grounded > 0 && view === 'drive') { freewheel += speed * dt; if (freewheel > 0.55) { freewheel = 0; sfx.freewheel(); } }

    // survey markers
    for (const mk of markers) {
      if (mk.got) { if (mk.pop > 0) { mk.pop -= dt * 3; const k = Math.max(0, mk.pop); mk.mesh.scale.setScalar(k * 1.6); mk.mesh.position.y = mk.y + (1 - k) * 2.2; if (k === 0) mk.mesh.visible = false; } continue; }
      mk.mesh.rotation.y = t * 1.8 + mk.x; mk.mesh.position.y = mk.y + Math.sin(t * 2.4 + mk.x) * 0.14;
      if (Math.abs(mk.x - p.x) < 2 && Math.abs(mk.z - p.z) < 2 && Math.abs(mk.y - p.y) < 3.2 && view === 'drive') {
        mk.got = true; mk.pop = 1; got++;
        streak = t - streakT < 2.6 ? streak + 1 : 0; streakT = t;
        sfx.coin(streak);
        markEl.textContent = `${got}/${markers.length}`;
        markEl.parentElement!.classList.remove('is-bump'); void markEl.offsetWidth; markEl.parentElement!.classList.add('is-bump');
        if (got === markers.length) { celebrate(p.x, p.y, p.z); sfx.summit(6); toast('Every survey marker collected.'); }
      }
    }
    for (let k = 0; k < CONF; k++) {
      const c = confP[k];
      if (c.life > 0) { c.life -= dt * 0.42; c.vy -= dt * 13; c.vx *= 1 - dt * 1.2; c.vz *= 1 - dt * 1.2; if (c.vy < -2.4) c.vy = -2.4; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.rx += dt * 7; c.ry += dt * 5; }
      const sc = c.life > 0 ? Math.min(1, c.life * 4) : 0;
      dm.makeRotationFromEuler(new THREE.Euler(c.rx, c.ry, 0)).scale(new THREE.Vector3(sc, sc, sc)).setPosition(c.x, c.y, c.z);
      conf.setMatrixAt(k, dm);
    }
    conf.instanceMatrix.needsUpdate = true;

    // loose props
    for (const pr of props) {
      const b = pr.body;
      if (b.position.y < -4) { b.position.copy(pr.home); b.velocity.setZero(); b.angularVelocity.setZero(); b.quaternion.set(0, 0, 0, 1); b.wakeUp(); }
      if (b.sleepState === CANNON.Body.SLEEPING && pr.mesh.userData.synced) continue;
      pr.mesh.position.set(b.position.x, b.position.y, b.position.z);
      pr.mesh.quaternion.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
      pr.mesh.userData.synced = b.sleepState === CANNON.Body.SLEEPING;
    }
  }

  function whereAmI(): void {
    const p = pos();
    let n = -1;
    for (let i = 0; i < park.length; i++) {
      const reach = STOPS[i].kind === 'harbour' ? 9 : 5.6;
      if (Math.hypot(park[i].x - p.x, park[i].z - p.z) < reach) { n = i; break; }
    }
    if (auto && n >= 0 && n !== auto.stop) n = -1; // passing through on the way somewhere else
    if (n === near) return;
    near = n;
    if (n < 0) { note.classList.remove('is-on'); return; }
    current = n;
    showNote(n);
    const first = !visited.has(n);
    visited.add(n);
    const s = STOPS[n];
    if (first && s.kind === 'peak') { sfx.summit(n); celebrate(s.pos[0], SITE_Y[s.id] + 2, s.pos[1]); toast(`₹${s.prize!.toLocaleString('en-IN')}. ${s.placing}.`); }
    else { sfx.arrive(n); if (first && s.kind === 'harbour') sfx.horn(); if (first && (s.kind === 'relay' || s.kind === 'mast')) setTimeout(() => sfx.honk('rover'), 320); }
    refreshRail();
  }

  const v3 = new THREE.Vector3();
  function placeLabels(): void {
    const w = innerWidth, h = innerHeight, p = pos();
    const showAll = view === 'map';
    STOPS.forEach((s, i) => {
      const pin = pins[i];
      v3.set(s.pos[0], SITE_Y[s.id] + marks[i].top, s.pos[1]).project(camera);
      const d = Math.hypot(s.pos[0] - p.x, s.pos[1] - p.z);
      const visible = v3.z < 1 && Math.abs(v3.x) < 1.15 && Math.abs(v3.y) < 1.15 && (showAll || d < (camMode === 'chase' ? 62 : 95)) && view !== 'fly';
      pin.classList.toggle('is-off', !visible);
      if (!visible) return;
      pin.style.transform = `translate3d(${((v3.x + 1) / 2) * w}px, ${((1 - v3.y) / 2) * h}px, 0) translate(-50%, -100%)`;
      pin.classList.toggle('is-far', !showAll && d > 46);
      pin.classList.toggle('is-here', i === near);
      pin.classList.toggle('is-seen', visited.has(i));
    });
  }

  // ---- loop -------------------------------------------------------------------------
  const clock = new THREE.Clock();
  const coordEl = $('#ro-coord'), odoEl = $('#ro-odo'), spdEl = $('#ro-speed');
  let frame = 0, raf = 0;
  function tick(): void {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, clock.getDelta());
    if (!active || document.hidden) return;
    const t = clock.elapsedTime;
    frame++;

    if (view === 'fly') { flyT += dt; if (flyT > 3.6) { setView('drive'); sfx.drop(); setTimeout(() => sfx.honk('rover'), 500); } }
    if (!sheetOpen) {
      drive(dt);
      world.step(1 / 60, dt, 4);
      V.sample();
      afterStep(dt, t);
      if (view === 'drive') whereAmI();
    }
    sea.tick(t);
    for (const m of marks) m.tick?.(t, dt);
    if (!reduced) for (const c of cloths) rippleCloth(c, t);
    boats.forEach((b, k) => { b.position.y = Math.sin(t * 1.1 + k) * 0.08; b.rotation.z = Math.sin(t * 0.8 + k * 2) * 0.05; });
    rings.forEach((r, i) => {
      const seen = visited.has(i);
      (r.material as THREE.MeshBasicMaterial).opacity = seen ? 0.25 : 0.55 + Math.sin(t * 3 + i) * 0.35;
      r.scale.setScalar(seen ? 1 : 1 + Math.sin(t * 3 + i) * 0.05);
    });
    if (pingT < 1) { pingT += dt * 1.6; ping.scale.setScalar(1 + pingT * 3); (ping.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - pingT); }

    desiredCamera(t, dt);
    const lam = reduced ? 30 : view === 'drive' ? 4.4 : 2.6;
    cam.pos.x = damp(cam.pos.x, want.pos.x, lam, dt); cam.pos.y = damp(cam.pos.y, want.pos.y, lam, dt); cam.pos.z = damp(cam.pos.z, want.pos.z, lam, dt);
    cam.look.x = damp(cam.look.x, want.look.x, lam * 1.2, dt); cam.look.y = damp(cam.look.y, want.look.y, lam * 1.2, dt); cam.look.z = damp(cam.look.z, want.look.z, lam * 1.2, dt);
    camera.position.copy(cam.pos);
    camera.lookAt(cam.look);
    {
      // slide the picture so its subject is never under the sheet, the note or the rail
      const w = innerWidth, h = innerHeight, wide = w > 900;
      const noteOn = view === 'drive' && near >= 0 && !sheetOpen;
      const tx = sheetOpen && wide ? Math.min(640, w) / 2 : noteOn && wide ? -Math.min(150, w * 0.1) : 0;
      const ty = view === 'fly' ? 0 : noteOn && !wide ? h * 0.18 : 26;
      shift.x = damp(shift.x, tx, 5, dt); shift.y = damp(shift.y, ty, 5, dt);
      camera.setViewOffset(w, h, Math.round(shift.x), Math.round(shift.y), w, h);
    }
    const dist = cam.pos.distanceTo(cam.look);
    const chase = view === 'drive' && camMode === 'chase';
    (scene.fog as THREE.Fog).near = damp((scene.fog as THREE.Fog).near, chase ? 70 : dist * 1.6, 3, dt);
    (scene.fog as THREE.Fog).far = damp((scene.fog as THREE.Fog).far, chase ? 360 : dist * 6, 3, dt);
    const half = Math.min(210, Math.max(chase ? 70 : 46, dist * 1.05));
    const sc = sun.shadow.camera;
    if (Math.abs(sc.right - half) > 0.5) { sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half; sc.near = 1; sc.far = 700; sc.updateProjectionMatrix(); }
    sun.target.position.copy(cam.look);
    sun.position.copy(cam.look).addScaledVector(SUN_DIR, 300);

    if (frame % 3 === 0) {
      const p = pos();
      const coast = 1 - Math.min(1, Math.max(0, (heightAt(p.x, p.z) - 0.2) / 2.2));
      const high = Math.min(1, Math.max(0, (p.y - 4) / 6));
      const sp = Math.abs(V.speed());
      if (view === 'drive' && !sheetOpen) ambience(Math.min(1, sp / 18), coast, high);
      else ambience(0, view === 'map' ? 0.4 : coast, view === 'map' ? 0.6 : high);
      // the island is pinned to Visakhapatnam, 100 m to a unit
      coordEl.textContent = `${(17.6868 - p.z * 0.0009).toFixed(4)}°N ${(83.2185 + p.x * 0.00094).toFixed(4)}°E`;
      odoEl.textContent = `${(odo / 10).toFixed(1)} km`;
      spdEl.textContent = `${String(Math.round(sp * 3.6)).padStart(2, '0')} km/h`;
    }
    placeLabels();
    if (composer && view !== 'map') composer.render(); else renderer.render(scene, camera);
  }

  refreshRail();
  $('#btn-vehicle-label').textContent = SPECS[0].name;
  tick();
  void raf;

  const api: Game = {
    enter() {
      active = true;
      unlock();
      clock.getDelta();
      resize();
      if (!visited.size && view === 'fly') { flyT = reduced ? 99 : 0; }
      canvas.focus({ preventScroll: true });
    },
    exit() {
      active = false;
      hush(); ambience(0, 0, 0);
      closeSheet(); toggleGarage(false);
      keys.clear();
    },
  };
  // a handle for tests and for the curious
  (window as unknown as { island: unknown }).island = {
    ...api, travelTo, openSheet, closeSheet, toggleMap, setVehicle,
    jump: (i: number) => { V.place(park[i].x, route[stopSample[i]].y + rideHeight(V.spec) + 0.5, park[i].z, 0); auto = null; clickTarget = null; if (view === 'fly') { flyT = 99; } },
    key: (k: string, down: boolean) => { if (down) keys.add(k); else keys.delete(k); },
    state: () => ({ view, near, current, x: +pos().x.toFixed(2), y: +pos().y.toFixed(2), z: +pos().z.toFixed(2), speed: +V.speed().toFixed(2), up: +V.upright().toFixed(2), grounded: V.grounded(), yaw: +V.yaw().toFixed(2), visited: [...visited], ...stats, auto: !!auto }),
  };
  return api;
}
