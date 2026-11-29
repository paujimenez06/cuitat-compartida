// Task 027 (D6, H12): keyboard camera like the genre — WASD/arrows move, Q/E rotate, R/F zoom, T/G height, Shift faster.
// Movement is relative to the camera rotation, eases in and out (~150 ms) and is faster when zoomed out.
// Keys never act while the focus is in a text field (for example the assembly chat).
import * as THREE from "three";

/** True for elements where typing must not move the camera or trigger shortcuts. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!target || typeof (target as Element).closest !== "function") return false;
  const element = target as HTMLElement;
  if (element.isContentEditable) return true;
  return Boolean(element.closest("input, textarea, select, [contenteditable=''], [contenteditable='true']"));
}

export interface CameraInput { forward: number; right: number; rotate: number; zoom: number; tilt: number; fast: boolean }

const FORWARD = new Set(["KeyW", "ArrowUp"]), BACK = new Set(["KeyS", "ArrowDown"]);
const LEFT = new Set(["KeyA", "ArrowLeft"]), RIGHT = new Set(["KeyD", "ArrowRight"]);
export const CAMERA_CODES = new Set([...FORWARD, ...BACK, ...LEFT, ...RIGHT, "KeyQ", "KeyE", "KeyR", "KeyF", "KeyT", "KeyG", "ShiftLeft", "ShiftRight"]);

/** Held key codes → axes in [-1, 1]. Opposite keys cancel out. */
export function inputFrom(held: ReadonlySet<string>): CameraInput {
  const any = (codes: Set<string>) => [...codes].some(code => held.has(code)) ? 1 : 0;
  return {
    forward: any(FORWARD) - any(BACK),
    right: any(RIGHT) - any(LEFT),
    rotate: (held.has("KeyE") ? 1 : 0) - (held.has("KeyQ") ? 1 : 0),
    zoom: (held.has("KeyR") ? 1 : 0) - (held.has("KeyF") ? 1 : 0),
    // T raises the camera (closer to a top-down view), G lowers it towards the horizon.
    tilt: (held.has("KeyT") ? 1 : 0) - (held.has("KeyG") ? 1 : 0),
    fast: held.has("ShiftLeft") || held.has("ShiftRight"),
  };
}

/**
 * World direction on the ground (x, z) for an input, given where the camera looks on the ground.
 * `look` is the horizontal direction from the camera to its target; "right" is 90° clockwise from it seen from above.
 */
export function groundDirection(forward: number, right: number, look: { x: number; z: number }): { x: number; z: number } {
  const length = Math.hypot(look.x, look.z) || 1;
  const fx = look.x / length, fz = look.z / length;
  const rx = -fz, rz = fx;
  const x = fx * forward + rx * right, z = fz * forward + rz * right;
  const norm = Math.hypot(x, z);
  return norm > 1 ? { x: x / norm, z: z / norm } : { x, z };
}

/** Pan speed in world units per second: proportional to the camera distance, ×2.5 with Shift. */
export function panSpeed(distance: number, fast: boolean): number {
  return Math.max(4, distance * 0.9) * (fast ? 2.5 : 1);
}

/** Exponential ease towards `target`; ~95 % of the way after 150 ms. */
export function approach(current: number, target: number, dt: number, tau = 0.05): number {
  return current + (target - current) * (1 - Math.exp(-dt / tau));
}

const ROTATE_SPEED = 1.6; // rad/s
const ZOOM_RATE = 1.5; // e-folds per second
const TILT_SPEED = 0.9; // rad/s of polar angle

/** Listens to the keyboard and moves a camera around its orbit target every frame. */
export class CameraKeys {
  private readonly held = new Set<string>();
  private readonly velocity = { x: 0, z: 0, rotate: 0, zoom: 0, tilt: 0 };
  private readonly spherical = new THREE.Spherical();
  private readonly abort = new AbortController();
  private readonly look = new THREE.Vector3();
  private readonly offset = new THREE.Vector3();

  constructor(target: Window = window) {
    const signal = this.abort.signal;
    target.addEventListener("keydown", event => {
      if (event.ctrlKey || event.metaKey || event.altKey || isTypingTarget(event.target) || !CAMERA_CODES.has(event.code)) return;
      this.held.add(event.code);
      if (event.code.startsWith("Arrow")) event.preventDefault();
    }, { signal });
    target.addEventListener("keyup", event => { this.held.delete(event.code); }, { signal });
    // Releasing keys outside the window must not leave the camera drifting.
    target.addEventListener("blur", () => this.held.clear(), { signal });
    target.addEventListener("focusin", event => { if (isTypingTarget(event.target)) this.held.clear(); }, { signal });
  }

  /** True while the camera is moving because of the keyboard. */
  get active(): boolean {
    const v = this.velocity;
    return this.held.size > 0 || Math.abs(v.x) + Math.abs(v.z) > 0.01 || Math.abs(v.rotate) > 0.001 || Math.abs(v.zoom) > 0.001 || Math.abs(v.tilt) > 0.001;
  }

  /** Apply one frame. Returns true if the camera moved. */
  step(dt: number, camera: THREE.Camera, target: THREE.Vector3, minDistance: number, maxDistance: number,
    minPolar = 0.3, maxPolar = 1.22): boolean {
    const input = inputFrom(this.held);
    this.offset.copy(camera.position).sub(target);
    const distance = this.offset.length();
    this.look.copy(target).sub(camera.position);
    const direction = groundDirection(input.forward, input.right, { x: this.look.x, z: this.look.z });
    const speed = panSpeed(distance, input.fast);
    const v = this.velocity;
    v.x = approach(v.x, direction.x * speed, dt);
    v.z = approach(v.z, direction.z * speed, dt);
    v.rotate = approach(v.rotate, input.rotate * ROTATE_SPEED * (input.fast ? 1.6 : 1), dt);
    v.zoom = approach(v.zoom, input.zoom * ZOOM_RATE, dt);
    v.tilt = approach(v.tilt, input.tilt * TILT_SPEED, dt);
    if (!this.active) return false;
    target.x += v.x * dt; target.z += v.z * dt;
    this.offset.applyAxisAngle(THREE.Object3D.DEFAULT_UP, -v.rotate * dt);
    const next = THREE.MathUtils.clamp(distance * Math.exp(-v.zoom * dt), minDistance, maxDistance);
    this.offset.setLength(next);
    // Height: change the angle above the ground, keeping the distance to the target.
    if (Math.abs(v.tilt) > 0.0001) {
      this.spherical.setFromVector3(this.offset);
      this.spherical.phi = THREE.MathUtils.clamp(this.spherical.phi - v.tilt * dt, minPolar, maxPolar);
      this.offset.setFromSpherical(this.spherical);
    }
    camera.position.copy(target).add(this.offset);
    return true;
  }

  dispose(): void { this.abort.abort(); this.held.clear(); }
}
