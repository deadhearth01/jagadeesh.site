// The island as geometry: every terrace is a flat sheet with a cut edge, like stacked card.
import * as THREE from 'three';
import { H, NX, NZ, WORLD, X0, Z0, fbm, groundY, hash, heightAt } from './height';
import { mix } from './palette';

function levelColor(level: number): THREE.Color {
  const L = level * WORLD.step * 2; // colour follows height, not the number of sheets
  // warm card at the shore, cooler and whiter with height
  const stops: [number, string][] = [[0, '#EFEADF'], [1, '#F6F5F1'], [5, '#F9F9F6'], [12, '#FCFCFA'], [24, '#FFFFFF']];
  for (let k = 1; k < stops.length; k++) {
    if (L <= stops[k][0]) {
      const t = (L - stops[k - 1][0]) / (stops[k][0] - stops[k - 1][0]);
      return mix(stops[k - 1][1], stops[k][1], t);
    }
  }
  return new THREE.Color('#FFFFFF');
}

export function buildTerrain(): THREE.Mesh {
  const pos: number[] = [], nor: number[] = [], col: number[] = [];
  let hmax = -Infinity;
  for (let k = 0; k < H.length; k++) if (H[k] > hmax) hmax = H[k];
  const Lmax = Math.floor(hmax / WORLD.step);
  const px = new Float32Array(8), pz = new Float32Array(8), flag = new Uint8Array(8);
  const SHADE = 0.46; // how far the contact shadow reaches across the sheet below

  for (let L = 0; L <= Lmax; L++) {
    const t = L * WORLD.step;
    const tUp = t + WORLD.step;
    const y = t + WORLD.lift;
    const yDown = y - WORLD.step;
    const top = levelColor(L);
    const wall = mix(top, '#7C7699', 0.42);
    const below = levelColor(Math.max(0, L - 1));
    const belowDark = mix(below, '#6E6A92', 0.3);

    for (let j = 0; j < NZ - 1; j++) {
      for (let i = 0; i < NX - 1; i++) {
        const a = H[j * NX + i], b = H[j * NX + i + 1], c = H[(j + 1) * NX + i + 1], d = H[(j + 1) * NX + i];
        const ia = a >= t, ib = b >= t, ic = c >= t, id = d >= t;
        if (!ia && !ib && !ic && !id) continue;
        const full = ia && ib && ic && id;
        if (full && a >= tUp && b >= tUp && c >= tUp && d >= tUp && L < Lmax) continue; // hidden under the next sheet
        const x = X0 + i * WORLD.cell, z = Z0 + j * WORLD.cell, s = WORLD.cell;
        const cx = [x, x + s, x + s, x], cz = [z, z, z + s, z + s];
        const v = [a, b, c, d], ins = [ia, ib, ic, id];
        let n = 0;
        for (let k = 0; k < 4; k++) {
          const k2 = (k + 1) & 3;
          if (ins[k]) { px[n] = cx[k]; pz[n] = cz[k]; flag[n] = 0; n++; }
          if (ins[k] !== ins[k2]) {
            const f = (t - v[k]) / (v[k2] - v[k]);
            px[n] = cx[k] + (cx[k2] - cx[k]) * f; pz[n] = cz[k] + (cz[k2] - cz[k]) * f;
            flag[n] = ins[k] ? 1 : 2; // 1 = leaving the sheet, 2 = coming back in
            n++;
          }
        }
        for (let k = 1; k < n - 1; k++) {
          pos.push(px[0], y, pz[0], px[k + 1], y, pz[k + 1], px[k], y, pz[k]);
          nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
          col.push(top.r, top.g, top.b, top.r, top.g, top.b, top.r, top.g, top.b);
        }
        if (full) continue;
        let mx = 0, mz = 0;
        for (let k = 0; k < n; k++) { mx += px[k]; mz += pz[k]; }
        mx /= n; mz /= n;
        for (let k = 0; k < n; k++) {
          const k2 = (k + 1) % n;
          if (flag[k] !== 1 || flag[k2] !== 2) continue;
          const ax = px[k], az = pz[k], bx = px[k2], bz = pz[k2];
          let nx = bz - az, nz = -(bx - ax);
          const len = Math.hypot(nx, nz) || 1;
          nx /= len; nz /= len;
          if (nx * ((ax + bx) / 2 - mx) + nz * ((az + bz) / 2 - mz) < 0) { nx = -nx; nz = -nz; }
          // the cut edge of the card
          pos.push(ax, y, az, bx, y, bz, bx, yDown, bz, ax, y, az, bx, yDown, bz, ax, yDown, az);
          for (let q = 0; q < 6; q++) { nor.push(nx, 0, nz); col.push(wall.r, wall.g, wall.b); }
          // and the soft shadow it leaves on the sheet below
          if (L > 0) {
            const ys = yDown + 0.012, ox = nx * SHADE, oz = nz * SHADE;
            pos.push(ax, ys, az, bx, ys, bz, bx + ox, ys, bz + oz, ax, ys, az, bx + ox, ys, bz + oz, ax + ox, ys, az + oz);
            for (let q = 0; q < 6; q++) nor.push(0, 1, 0);
            const D = belowDark, B = below;
            col.push(D.r, D.g, D.b, D.r, D.g, D.b, B.r, B.g, B.b, D.r, D.g, D.b, B.r, B.g, B.b, B.r, B.g, B.b);
          }
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  mesh.name = 'terrain';
  return mesh;
}

/** Scatter points for trees: clustered, on low land, clear of places and the route. */
export function scatter(avoid: { x: number; z: number; r: number }[], routePts: { x: number; z: number }[]): { x: number; z: number; s: number; v: number }[] {
  const out: { x: number; z: number; s: number; v: number }[] = [];
  const gap = 1.9;
  for (let z = Z0 + 6; z < -Z0 - 6; z += gap) {
    for (let x = X0 + 6; x < -X0 - 6; x += gap) {
      const r1 = hash(Math.round(x * 7), Math.round(z * 7));
      const r2 = hash(Math.round(x * 13) + 5, Math.round(z * 11) + 3);
      const px = x + (r1 - 0.5) * gap, pz = z + (r2 - 0.5) * gap;
      const h = heightAt(px, pz);
      if (h < 0.7 || h > 5.2) continue;
      const forest = fbm(px * 0.06 + 70, pz * 0.06 + 20);
      if (forest < 0.6 || r1 * r2 > 0.34) continue;
      if (avoid.some((a) => Math.hypot(px - a.x, pz - a.z) < a.r)) continue;
      let near = false;
      for (let k = 0; k < routePts.length; k += 2) {
        if (Math.abs(routePts[k].x - px) < 3.4 && Math.abs(routePts[k].z - pz) < 3.4) { near = true; break; }
      }
      if (near) continue;
      // keep trees off terrace edges so they never float
      if (groundY(px + 0.5, pz) !== groundY(px - 0.5, pz) || groundY(px, pz + 0.5) !== groundY(px, pz - 0.5)) continue;
      out.push({ x: px, z: pz, s: 0.75 + r2 * 0.7, v: r1 });
    }
  }
  return out;
}
