import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import type { MapControls } from "three/examples/jsm/controls/MapControls.js";
import type { MapData } from "../core/contracts";
import { GridInput } from "./input";

class CanvasSurface extends EventTarget {
  getBoundingClientRect(): DOMRect {
    return { left: 0, top: 0, width: 800, height: 400 } as DOMRect;
  }
}
function setup(roadActive = false) {
  const canvas = new CanvasSurface(),
    controls = { enablePan: true };
  const camera = new THREE.PerspectiveCamera(45, 2, 0.1, 100);
  camera.position.set(0, 10, 10);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const map = { width: 64, height: 48 } as MapData;
  const tap = vi.fn(),
    trace = vi.fn(),
    cancel = vi.fn();
  const input = new GridInput(
    canvas as unknown as HTMLCanvasElement,
    map,
    camera,
    controls as MapControls,
    () => roadActive,
    tap,
    trace,
    cancel,
    vi.fn(),
  );
  const send = (
    type: string,
    x: number,
    y: number,
    id = 1,
    pointerType = "mouse",
  ): void => {
    const event = new Event(type);
    Object.assign(event, {
      clientX: x,
      clientY: y,
      pointerId: id,
      pointerType,
      button: 0,
    });
    canvas.dispatchEvent(event);
  };
  return { input, controls, tap, trace, cancel, send };
}

describe("grid input ownership and gestures", () => {
  it("projects the screen centre onto the logical map", () => {
    const { input } = setup();
    expect(input.cellAt(400, 200)).toEqual({ x: 32, y: 24 });
    input.dispose();
  });
  it("emits a tap only below the movement threshold, even when dragging back to the start", () => {
    const { input, tap, send } = setup();
    send("pointerdown", 400, 200);
    send("pointerup", 403, 200);
    expect(tap).toHaveBeenCalledTimes(1);
    send("pointerdown", 400, 200);
    send("pointermove", 430, 200);
    send("pointermove", 400, 200);
    send("pointerup", 400, 200);
    expect(tap).toHaveBeenCalledTimes(1);
    input.dispose();
  });
  it("owns a one-finger road drag, snaps the endpoint and restores camera panning", () => {
    const { input, controls, trace, send, tap } = setup(true);
    vi.spyOn(input, "cellAt").mockImplementation((x) =>
      x === 400 ? { x: 10, y: 10 } : { x: 14, y: 12 },
    );
    send("pointerdown", 400, 200, 1, "touch");
    expect(controls.enablePan).toBe(false);
    send("pointermove", 440, 220, 1, "touch");
    expect(trace).toHaveBeenLastCalledWith(
      { x: 10, y: 10 },
      { x: 14, y: 10 },
      false,
    );
    send("pointerup", 440, 220, 1, "touch");
    expect(trace).toHaveBeenLastCalledWith(
      { x: 10, y: 10 },
      { x: 14, y: 10 },
      true,
    );
    expect(controls.enablePan).toBe(true);
    expect(tap).not.toHaveBeenCalled();
    input.dispose();
  });
  it("cancels construction for a second finger and leaves camera gestures available", () => {
    const { input, controls, trace, tap, send, cancel } = setup(true);
    send("pointerdown", 400, 200, 1, "touch");
    send("pointerdown", 450, 200, 2, "touch");
    expect(controls.enablePan).toBe(true);
    expect(cancel).toHaveBeenCalled();
    send("pointermove", 480, 230, 1, "touch");
    send("pointerup", 480, 230, 1, "touch");
    send("pointerup", 450, 200, 2, "touch");
    expect(trace.mock.calls.every((call) => call[2] === false)).toBe(true);
    expect(tap).not.toHaveBeenCalled();
    input.dispose();
  });
  it("never commits cancelled gestures and releases listeners on dispose", () => {
    const { input, trace, controls, send } = setup(true);
    send("pointerdown", 400, 200);
    send("pointercancel", 400, 200);
    send("pointerup", 400, 200);
    expect(trace).toHaveBeenCalledTimes(1);
    expect(controls.enablePan).toBe(true);
    input.dispose();
    send("pointerdown", 400, 200);
    expect(trace).toHaveBeenCalledTimes(1);
  });
});
