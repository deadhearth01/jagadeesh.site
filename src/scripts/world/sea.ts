// The sea reads the island's own height field: shallows step down in bands like cut paper,
// and two lines of surf follow the real shoreline in and out.
import * as THREE from 'three';
import { H, NX, NZ, WORLD } from './height';

const H_MIN = -6, H_MAX = 2;

export function buildSea(): { mesh: THREE.Mesh; tick: (t: number) => void } {
  const data = new Uint8Array(NX * NZ);
  for (let k = 0; k < H.length; k++) data[k] = Math.round((Math.min(H_MAX, Math.max(H_MIN, H[k])) - H_MIN) / (H_MAX - H_MIN) * 255);
  const tex = new THREE.DataTexture(data, NX, NZ, THREE.RedFormat, THREE.UnsignedByteType);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;

  const material = new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uHeight: { value: null },
        uTime: { value: 0 },
        uSize: { value: new THREE.Vector2(WORLD.w, WORLD.d) },
        uDeep: { value: new THREE.Color('#1E43CF') },
        uMid: { value: new THREE.Color('#3F7BEA') },
        uShallow: { value: new THREE.Color('#9CCBFA') },
        uFoam: { value: new THREE.Color('#F3F7FF') },
      },
    ]),
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      #include <fog_pars_vertex>
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uHeight; uniform float uTime; uniform vec2 uSize;
      uniform vec3 uDeep; uniform vec3 uMid; uniform vec3 uShallow; uniform vec3 uFoam;
      varying vec3 vWorld;
      #include <fog_pars_fragment>
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec2 uv = vWorld.xz / uSize + 0.5;
        float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
        float h = mix(${H_MIN.toFixed(1)}, texture2D(uHeight, uv).r * ${(H_MAX - H_MIN).toFixed(1)} + ${H_MIN.toFixed(1)}, inside);
        float depth = max(0.0, -h);
        // four paper bands of shallows, then open water
        float band = min(4.0, floor(depth / 0.55));
        vec3 col = mix(uShallow, uMid, band / 4.0);
        col = mix(col, uDeep, smoothstep(2.2, 5.0, depth));
        // a hairline where each band is cut
        float cut = fract(depth / 0.55);
        col = mix(col, uDeep, (1.0 - smoothstep(0.0, 0.05, cut)) * 0.35 * step(depth, 2.2) * step(0.02, depth));
        // surf: two lines that breathe in and out along the true shore
        float n = noise(vWorld.xz * 0.16 + uTime * 0.05);
        float swell = sin(uTime * 0.9 + n * 6.283) * 0.5 + 0.5;
        float l1 = 1.0 - smoothstep(0.0, 0.085, abs(depth - (0.1 + swell * 0.22)));
        float l2 = 1.0 - smoothstep(0.0, 0.05, abs(depth - (0.62 + sin(uTime * 0.7 + n * 9.0) * 0.16)));
        col = mix(col, uFoam, clamp(l1 * 0.9 + l2 * 0.4, 0.0, 1.0));
        // short wave ticks in open water, the way a chart draws them
        vec2 g = vWorld.xz * vec2(0.11, 0.42) + vec2(uTime * 0.12, 0.0);
        vec2 cell = floor(g); vec2 f = fract(g);
        float r = hash(cell);
        float tick = step(0.82, r) * (1.0 - smoothstep(0.0, 0.07, abs(f.y - 0.5 - sin(f.x * 6.283) * 0.12))) * smoothstep(0.1, 0.3, f.x) * smoothstep(0.9, 0.7, f.x);
        col = mix(col, uMid, tick * 0.7 * smoothstep(2.0, 5.0, depth));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  material.uniforms.uHeight.value = tex;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3200, 3200), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0;
  return { mesh, tick: (t) => { material.uniforms.uTime.value = t; } };
}
