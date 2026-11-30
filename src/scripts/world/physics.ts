// Rigid-body world: the island as a height field with the road graded into it, every building as a
// collider of its true shape, loose props, and ray-cast vehicles whose wheels each ride their own spring.
import * as CANNON from 'cannon-es';
import { NX, NZ, WORLD, X0, Z0, groundY, heightAt } from './height';
import { roadAtCell } from './route';

export interface WheelSpec { x: number; z: number; r: number; steer: number; drive: boolean; rear?: boolean; hidden?: boolean }
export interface VehicleSpec {
  id: string;
  name: string;
  blurb: string;
  mass: number;
  half: [number, number, number]; // chassis box half-extents
  lift: number; // how far the box sits above the centre of mass (keeps it from rolling)
  wheels: WheelSpec[];
  axleY: number; // wheel mounts, relative to the centre of mass
  engine: number; // newtons, shared by the driven wheels
  top: number; // m/s
  steer: number; // radians at full lock
  rest: number; stiff: number; travel: number; // springs
  slip: number; roll: number;
}
/** A fixed obstacle in a landmark's own coordinates: a round one, or a box turned about the vertical. */
export type Solid = { x: number; z: number; r: number; h?: number } | { x: number; z: number; w: number; d: number; ry?: number; h?: number };

export const GRAVITY = 19;

/** The surface the tyres feel: terraces eased into short ramps, a seabed that falls away, and the road laid smooth on top. */
function terrainFeel(x: number, z: number): number {
  const h = heightAt(x, z);
  if (h < 0.04) return Math.max(-5, h * 1.15 - 0.2);
  const e = 0.3;
  return (groundY(x, z) * 2 + groundY(x + e, z) + groundY(x - e, z) + groundY(x, z + e) + groundY(x, z - e)) / 6;
}

export function createWorld(): CANNON.World {
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -GRAVITY, 0) });
  world.broadphase = new CANNON.SAPBroadphase(world);
  world.allowSleep = true;
  (world.solver as CANNON.GSSolver).iterations = 10;
  world.defaultContactMaterial.friction = 0.5;
  world.defaultContactMaterial.restitution = 0.1;
  world.defaultContactMaterial.contactEquationStiffness = 5e6;
  world.defaultContactMaterial.contactEquationRelaxation = 4;

  // cannon's height field lies in x/y with z up; turned -90° about x it becomes x/z with y up.
  const data: number[][] = [];
  for (let i = 0; i < NX; i++) {
    const colm: number[] = [];
    for (let j = 0; j < NZ; j++) {
      const jz = NZ - 1 - j;
      const t = terrainFeel(X0 + i * WORLD.cell, Z0 + jz * WORLD.cell);
      const [w, ry] = roadAtCell(i, jz);
      colm.push(w > 0 ? t + (Math.max(ry, t) - t) * w : t);
    }
    data.push(colm);
  }
  const ground = new CANNON.Body({ mass: 0, shape: new CANNON.Heightfield(data, { elementSize: WORLD.cell }) });
  ground.position.set(X0, 0, -Z0);
  ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  (ground as unknown as { isGround: boolean }).isGround = true;
  world.addBody(ground);
  return world;
}

/** Add one landmark obstacle. (ox, oy, oz) is the landmark's origin in the world. */
export function addSolid(world: CANNON.World, s: Solid, ox: number, oy: number, oz: number): CANNON.Body {
  const h = s.h ?? 6;
  const b = new CANNON.Body({ mass: 0 });
  if ('r' in s) b.addShape(new CANNON.Cylinder(s.r, s.r, h, 16));
  else { b.addShape(new CANNON.Box(new CANNON.Vec3(s.w / 2, h / 2, s.d / 2))); b.quaternion.setFromEuler(0, s.ry ?? 0, 0); }
  b.position.set(ox + s.x, oy + h / 2 - 0.2, oz + s.z);
  world.addBody(b);
  return b;
}
export function addSlab(world: CANNON.World, x: number, y: number, z: number, half: [number, number, number], rotY = 0, rotZ = 0): CANNON.Body {
  const b = new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3(...half)) });
  b.position.set(x, y, z);
  b.quaternion.setFromEuler(0, rotY, rotZ, 'YZX');
  world.addBody(b);
  return b;
}

const DRIVE = 1; // measured: positive wheel force pushes the chassis along +x
const STEER = 1;

export class Vehicle {
  body: CANNON.Body;
  rv: CANNON.RaycastVehicle;
  steerNow = 0;
  reversing = false;
  braking = false;
  contacts = 0;
  /** 0..1, how hard the tyres are sliding right now */
  skid = 0;
  private fwd = new CANNON.Vec3();
  private up = new CANNON.Vec3();
  private down = new CANNON.Vec3();

  constructor(public world: CANNON.World, public spec: VehicleSpec, x: number, y: number, z: number, yaw: number) {
    const s = spec;
    this.body = new CANNON.Body({ mass: s.mass, angularDamping: 0.35, linearDamping: 0.015, allowSleep: false });
    this.body.addShape(new CANNON.Box(new CANNON.Vec3(...s.half)), new CANNON.Vec3(0, s.lift, 0));
    this.body.position.set(x, y, z);
    this.body.quaternion.setFromEuler(0, yaw, 0);
    this.rv = new CANNON.RaycastVehicle({ chassisBody: this.body, indexRightAxis: 2, indexUpAxis: 1, indexForwardAxis: 0 });
    for (const w of s.wheels) {
      this.rv.addWheel({
        radius: w.r,
        directionLocal: new CANNON.Vec3(0, -1, 0),
        axleLocal: new CANNON.Vec3(0, 0, 1),
        chassisConnectionPointLocal: new CANNON.Vec3(w.x, s.axleY, w.z),
        suspensionRestLength: s.rest,
        suspensionStiffness: w.hidden ? s.stiff * 0.5 : s.stiff,
        dampingRelaxation: 2.7,
        dampingCompression: 4.6,
        maxSuspensionForce: 1e5,
        maxSuspensionTravel: s.travel,
        frictionSlip: w.hidden ? s.slip * 0.4 : s.slip,
        rollInfluence: s.roll,
        useCustomSlidingRotationalSpeed: true,
        customSlidingRotationalSpeed: -30,
      });
    }
    this.rv.addToWorld(world);
  }

  /** Unit forward vector on the ground plane. */
  heading(): { x: number; z: number } {
    this.body.quaternion.vmult(CANNON.Vec3.UNIT_X, this.fwd);
    const l = Math.hypot(this.fwd.x, this.fwd.z) || 1;
    return { x: this.fwd.x / l, z: this.fwd.z / l };
  }
  /** Signed speed along the nose. */
  speed(): number {
    const f = this.heading();
    return this.body.velocity.x * f.x + this.body.velocity.z * f.z;
  }
  /** Sideways speed: what a drift is made of. */
  slide(): number {
    const f = this.heading();
    return this.body.velocity.x * -f.z + this.body.velocity.z * f.x;
  }
  upright(): number {
    this.body.quaternion.vmult(CANNON.Vec3.UNIT_Y, this.up);
    return this.up.y;
  }
  yaw(): number {
    const f = this.heading();
    return Math.atan2(-f.z, f.x);
  }
  grounded(): number { return this.contacts; }

  /** Call straight after the world steps: reading wheel transforms later clears the contact flags. */
  sample(): void {
    let n = 0, sliding = 0;
    for (const w of this.rv.wheelInfos) { if (w.isInContact) { n++; if (w.sliding) sliding++; } }
    this.contacts = n;
    const target = n ? Math.min(1, sliding / n + Math.max(0, Math.abs(this.slide()) - 2.2) / 6) : 0;
    this.skid += (target - this.skid) * 0.3;
  }

  /** Throttle -1..1, steering -1..1 (left is +), and a handbrake. The way a car is actually driven. */
  manual(throttle: number, steer: number, handbrake: boolean, top: number, dt: number): void {
    const s = this.spec, v = this.speed();
    let force = 0, brake = 0;
    this.braking = false;
    if (throttle > 0.02) {
      if (v < -0.8) { brake = 1; this.braking = true; } // rolling backwards: brake first
      else if (v < top) force = s.engine * throttle * (1 - Math.max(0, v / top) ** 3 * 0.6);
    } else if (throttle < -0.02) {
      if (v > 0.8) { brake = 1; this.braking = true; } // brake before reverse
      else if (v > -top * 0.42) force = s.engine * 0.7 * throttle;
    }
    this.reversing = throttle < -0.02 && v <= 0.8;
    this.apply(force, steer, brake, handbrake, throttle === 0, dt);
  }

  /** Drive toward a direction in the world: steer at it, ease off in a tight turn, back out if it is behind. */
  seek(dx: number, dz: number, throttle: number, top: number, dt: number): void {
    const s = this.spec, f = this.heading(), v = this.speed();
    let steer = 0, force = 0, brake = 0;
    const mag = Math.hypot(dx, dz);
    this.braking = false;
    if (mag > 0.05 && throttle > 0.02) {
      dx /= mag; dz /= mag;
      const turn = Math.atan2(f.z * dx - f.x * dz, f.x * dx + f.z * dz); // + is a left turn
      const behind = Math.abs(turn) > (this.reversing ? 1.25 : 2.25);
      this.reversing = behind;
      if (!behind) {
        steer = Math.max(-1, Math.min(1, turn * 1.7));
        const ease = 1 - Math.min(0.55, Math.abs(turn) * 0.4);
        if (v < top * ease) force = s.engine * throttle;
        else if (v > top * ease + 1.5) { brake = 0.6; this.braking = true; }
      } else {
        steer = turn > 0 ? -1 : 1;
        if (v > -top * 0.45) force = -s.engine * 0.75;
      }
    } else this.reversing = false;
    this.apply(force, steer, brake, false, !(mag > 0.05 && throttle > 0.02), dt);
  }

  private apply(force: number, steer: number, brake: number, handbrake: boolean, coasting: boolean, dt: number): void {
    const s = this.spec, v = this.speed(), n = s.wheels.length;
    // Each wheel tries to cancel the whole chassis velocity by itself, so a brake impulse has to be
    // shared out, and has to fade with speed, or the car rocks back and forth at rest.
    const stopImpulse = (s.mass * Math.abs(v)) / n;
    const pedal = brake > 0 ? Math.min(s.mass * 0.11 * brake, stopImpulse * 0.9) : coasting ? Math.min(s.mass * 0.012, stopImpulse * 0.5) : 0;
    // less lock at speed, and the wheel is turned at a human rate
    const lock = s.steer * (1 - Math.min(0.55, Math.abs(v) / (s.top * 2.2)));
    this.steerNow += (steer * lock - this.steerNow) * Math.min(1, dt * (steer === 0 ? 9 : 6));
    const driven = s.wheels.filter((w) => w.drive).length;
    s.wheels.forEach((w, i) => {
      const info = this.rv.wheelInfos[i];
      const rear = w.rear ?? w.x < 0;
      this.rv.setSteeringValue(STEER * this.steerNow * w.steer, i);
      this.rv.applyEngineForce(w.drive && !(handbrake && rear) ? (DRIVE * force) / driven : 0, i);
      this.rv.setBrake(handbrake && rear ? Math.min(s.mass * 0.2, stopImpulse * 2.5 + 2) : pedal, i);
      if (!w.hidden) info.frictionSlip = handbrake && rear ? s.slip * 0.32 : s.slip;
    });
    // parked: hold still instead of creeping down a slope
    if (coasting && !handbrake && Math.abs(v) < 0.35 && this.contacts >= n - 1 && Math.abs(this.slide()) < 0.35) {
      this.body.velocity.x *= 0.82; this.body.velocity.z *= 0.82;
      this.body.angularVelocity.y *= 0.8;
    }
    // a little downforce along the car's own down axis keeps the tyres talking to the ground
    if (this.contacts > 0) {
      this.body.quaternion.vmult(CANNON.Vec3.UNIT_Y, this.down);
      const push = -s.mass * Math.min(7, Math.abs(v) * 0.4);
      this.body.applyForce(new CANNON.Vec3(this.down.x * push, this.down.y * push, this.down.z * push));
    }
  }

  place(x: number, y: number, z: number, yaw: number): void {
    this.body.position.set(x, y, z);
    this.body.quaternion.setFromEuler(0, yaw, 0);
    this.body.velocity.setZero();
    this.body.angularVelocity.setZero();
    this.steerNow = 0;
  }
  dispose(): void {
    this.rv.removeFromWorld(this.world);
  }
}
