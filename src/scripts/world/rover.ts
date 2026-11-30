// The rover: six wheels, a mast camera for a face, a solar deck and a pennant.
import * as THREE from 'three';
import { box, cyl, sphere, group } from './kit';
import { INK, MARIGOLD, PAPER, SIGNAL, mat } from './palette';

export interface Rover {
  root: THREE.Group; // position + heading
  tilt: THREE.Group; // pitch/roll from the ground
  wheels: THREE.Object3D[];
  head: THREE.Group;
  pennant: THREE.Mesh;
  lamp: THREE.Mesh;
}

export function buildRover(): Rover {
  const root = new THREE.Group();
  const tilt = new THREE.Group();
  root.add(tilt);

  // chassis: the rover faces +x
  const chassis = group(
    box(2.3, 0.34, 1.26, PAPER, 0, 0.62, 0),
    box(2.42, 0.08, 1.36, INK, 0, 0.58, 0),
    box(1.5, 0.42, 1.0, PAPER, -0.22, 0.96, 0),
    box(0.5, 0.2, 0.9, MARIGOLD, 0.88, 0.96, 0),
  );
  // solar deck with cell lines
  const deck = group(box(1.46, 0.06, 1.3, INK, -0.22, 1.4, 0));
  for (let i = -2; i <= 2; i++) deck.add(box(0.02, 0.012, 1.24, '#5560C8', -0.22 + i * 0.28, 1.461, 0));
  deck.add(box(1.4, 0.012, 0.02, '#5560C8', -0.22, 1.461, 0));
  // rocker arms
  const arms = group();
  for (const side of [-1, 1]) {
    arms.add(box(2.1, 0.1, 0.08, INK, 0, 0.42, side * 0.7));
    arms.add(box(0.1, 0.3, 0.08, INK, 0, 0.42, side * 0.7));
  }
  // wheels
  const wheels: THREE.Object3D[] = [];
  const tyreGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 18);
  tyreGeo.rotateX(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.32, 6);
  hubGeo.rotateX(Math.PI / 2);
  for (const side of [-1, 1]) {
    for (const wx of [-0.98, 0, 0.98]) {
      const w = new THREE.Group();
      const tyre = new THREE.Mesh(tyreGeo, mat(INK));
      const hub = new THREE.Mesh(hubGeo, mat(MARIGOLD));
      tyre.castShadow = hub.castShadow = true;
      w.add(tyre, hub);
      for (let k = 0; k < 6; k++) {
        const tread = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.32), mat('#3A3E9A'));
        const a = (k / 6) * Math.PI * 2;
        tread.position.set(Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0);
        tread.rotation.z = a + Math.PI / 2;
        w.add(tread);
      }
      w.position.set(wx, 0.42, side * 0.82);
      wheels.push(w);
    }
  }
  // mast camera: the face
  const head = group(
    box(0.62, 0.36, 0.44, PAPER, 0, 0, 0),
    box(0.66, 0.06, 0.48, INK, 0, 0.34, 0),
  );
  for (const side of [-1, 1]) {
    const lens = cyl(0.13, 0.13, 0.08, INK, 14, 0.33, 0.12, side * 0.115);
    lens.rotation.z = Math.PI / 2;
    const glint = sphere(0.045, '#FFFFFF', 0.375, 0.2, side * 0.115 - 0.03, 8);
    head.add(lens, glint);
  }
  head.position.set(0.55, 1.96, 0);
  const mast = cyl(0.06, 0.07, 0.62, INK, 8, 0.55, 1.38, 0);
  // antenna + pennant
  const antenna = cyl(0.025, 0.03, 1.5, INK, 6, -0.86, 1.42, 0.42);
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, -0.36, 0, -0.62, -0.18, 0], 3));
  pg.computeVertexNormals();
  const pennant = new THREE.Mesh(pg, new THREE.MeshLambertMaterial({ color: SIGNAL, side: THREE.DoubleSide }));
  pennant.position.set(-0.86, 2.9, 0.42);
  pennant.castShadow = true;
  // headlamp
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.5), new THREE.MeshBasicMaterial({ color: '#FFF3C4' }));
  lamp.position.set(1.17, 0.92, 0);

  tilt.add(chassis, deck, arms, ...wheels, mast, head, antenna, pennant, lamp);
  tilt.traverse((c) => { if ((c as THREE.Mesh).isMesh) c.castShadow = true; });
  return { root, tilt, wheels, head, pennant, lamp };
}
