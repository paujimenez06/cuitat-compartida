import * as THREE from "three";
import type { MapControls } from "three/examples/jsm/controls/MapControls.js";
import type { Cell, MapData } from "../core/contracts";

interface PointerStart {
  id: number;
  x: number;
  y: number;
  cell: Cell | null;
  moved: boolean;
  /** Task 027: the long press already fired, so releasing is not a tap. */
  held?: boolean;
}

/** Task 027: touch hold that opens the information of what is under the finger. */
export const LONG_PRESS_MS = 500;

/** Input emits cell coordinates only. No placement rules or engine imports. */
export class GridInput {
  private readonly ray = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly hit = new THREE.Vector3();
  private readonly pointers = new Set<number>();
  private down: PointerStart | null = null;
  private drag: { start: Cell; end: Cell } | null = null;
  private readonly abort = new AbortController();
  private holdTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly map: MapData,
    private readonly camera: THREE.Camera,
    private readonly controls: MapControls,
    private readonly roadActive: () => boolean,
    private readonly tap: (cell: Cell) => void,
    private readonly trace: (start: Cell, end: Cell, done: boolean) => void,
    private readonly cancelPreview: () => void,
    private readonly beginGesture: () => void,
    private readonly longPress: (cell: Cell) => void = () => {},
  ) {
    const options = { capture: true, signal: this.abort.signal };
    canvas.addEventListener("pointerdown", this.pointerDown, options);
    canvas.addEventListener("pointermove", this.pointerMove, options);
    canvas.addEventListener("pointerup", this.pointerUp, options);
    canvas.addEventListener("pointercancel", this.pointerCancel, options);
    canvas.addEventListener("lostpointercapture", this.pointerCancel, options);
    canvas.addEventListener("wheel", this.beginGesture, {
      signal: this.abort.signal,
      passive: true,
    });
  }

  cellAt(clientX: number, clientY: number): Cell | null {
    const rect = this.canvas.getBoundingClientRect();
    this.ndc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      (-(clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.ray.setFromCamera(this.ndc, this.camera);
    if (!this.ray.ray.intersectPlane(this.plane, this.hit)) return null;
    const x = Math.floor(this.hit.x + this.map.width / 2),
      y = Math.floor(this.hit.z + this.map.height / 2);
    return x >= 0 && y >= 0 && x < this.map.width && y < this.map.height
      ? { x, y }
      : null;
  }

  private pointerDown = (event: PointerEvent): void => {
    this.beginGesture();
    this.pointers.add(event.pointerId);
    if (this.pointers.size > 1) {
      this.cancel();
      return;
    }
    if (event.button !== 0) {
      this.down = null;
      return;
    }
    const cell = this.cellAt(event.clientX, event.clientY);
    this.down = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      cell,
      moved: false,
    };
    // A hold must not cancel a street being traced (it would silently drop the road).
    if (cell && event.pointerType !== "mouse" && !this.roadActive()) {
      const pointer = event.pointerId;
      this.holdTimer = setTimeout(() => this.fireLongPress(pointer), LONG_PRESS_MS);
    }
    if (cell && this.roadActive()) {
      this.drag = { start: cell, end: cell };
      // MapControls still records touches, so adding a second finger can rotate/zoom.
      this.controls.enablePan = false;
      this.trace(cell, cell, false);
    }
  };
  private pointerMove = (event: PointerEvent): void => {
    if (!this.down || event.pointerId !== this.down.id) return;
    if (
      Math.hypot(event.clientX - this.down.x, event.clientY - this.down.y) > 6
    ) {
      this.down.moved = true;
      this.clearHold();
    }
    if (!this.drag) return;
    const cell = this.cellAt(event.clientX, event.clientY);
    if (!cell) return;
    const { start } = this.drag;
    const horizontal = Math.abs(cell.x - start.x) >= Math.abs(cell.y - start.y);
    this.drag.end = horizontal
      ? { x: cell.x, y: start.y }
      : { x: start.x, y: cell.y };
    this.trace(start, this.drag.end, false);
  };
  private pointerUp = (event: PointerEvent): void => {
    this.pointers.delete(event.pointerId);
    if (!this.down || event.pointerId !== this.down.id) return;
    this.clearHold();
    if (this.down.held) { this.down = null; return; }
    if (this.drag) {
      const { start, end } = this.drag;
      this.drag = null;
      this.down = null;
      this.controls.enablePan = true;
      this.trace(start, end, true);
      return;
    }
    if (
      !this.down.moved &&
      Math.hypot(event.clientX - this.down.x, event.clientY - this.down.y) <= 6
    ) {
      const cell = this.cellAt(event.clientX, event.clientY);
      if (cell) this.tap(cell);
    }
    this.down = null;
  };
  private pointerCancel = (event: PointerEvent): void => {
    this.pointers.delete(event.pointerId);
    if (this.down?.id === event.pointerId || this.pointers.size === 0)
      this.cancel();
  };
  private fireLongPress(pointer: number): void {
    this.holdTimer = undefined;
    const down = this.down;
    if (!down || down.id !== pointer || down.moved || this.pointers.size !== 1 || !down.cell) return;
    // A hold is "show me what is here", not the start of a street.
    if (this.drag) { this.drag = null; this.controls.enablePan = true; this.cancelPreview(); }
    down.held = true;
    this.longPress(down.cell);
  }
  private clearHold(): void {
    clearTimeout(this.holdTimer);
    this.holdTimer = undefined;
  }
  cancel(): void {
    this.clearHold();
    this.down = null;
    this.drag = null;
    this.controls.enablePan = true;
    this.cancelPreview();
  }
  dispose(): void {
    this.cancel();
    this.abort.abort();
    this.pointers.clear();
  }
}
