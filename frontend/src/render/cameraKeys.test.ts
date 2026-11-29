/** @vitest-environment happy-dom */
// Task 027: keyboard camera — pure parts, typing guard and the long press of GridInput.
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { map } from "../config";
import { approach, CameraKeys, groundDirection, inputFrom, isTypingTarget, panSpeed } from "./cameraKeys";
import { GridInput, LONG_PRESS_MS } from "./input";

afterEach(() => { document.body.replaceChildren(); vi.useRealTimers(); });

describe("keyboard axes", () => {
  it("maps WASD and arrows, and opposite keys cancel out", () => {
    expect(inputFrom(new Set(["KeyW", "KeyD"]))).toMatchObject({ forward: 1, right: 1, rotate: 0, zoom: 0, fast: false });
    expect(inputFrom(new Set(["ArrowDown", "ArrowLeft", "ShiftLeft"]))).toMatchObject({ forward: -1, right: -1, fast: true });
    expect(inputFrom(new Set(["KeyW", "KeyS", "KeyQ", "KeyR"]))).toMatchObject({ forward: 0, rotate: -1, zoom: 1 });
    expect(inputFrom(new Set(["KeyT"]))).toMatchObject({ tilt: 1 });
    expect(inputFrom(new Set(["KeyG"]))).toMatchObject({ tilt: -1 });
  });
});

describe("movement relative to the camera rotation", () => {
  it("W goes where the camera looks and D to its right, also with the camera turned 90°", () => {
    // Looking north (-z): W = -z, D = +x.
    expect(groundDirection(1, 0, { x: 0, z: -1 })).toEqual({ x: 0, z: -1 });
    expect(groundDirection(0, 1, { x: 0, z: -1 })).toEqual({ x: 1, z: 0 });
    // Turned 90°, looking east (+x): W = +x, D = +z (south).
    expect(groundDirection(1, 0, { x: 1, z: 0 })).toEqual({ x: 1, z: 0 });
    const right = groundDirection(0, 1, { x: 1, z: 0 });
    expect(right.x).toBeCloseTo(0); expect(right.z).toBeCloseTo(1);
  });

  it("diagonals are not faster than straight lines", () => {
    const diagonal = groundDirection(1, 1, { x: 0, z: -1 });
    expect(Math.hypot(diagonal.x, diagonal.z)).toBeCloseTo(1);
  });
});

describe("speed", () => {
  it("is faster when zoomed out and ×2.5 with Shift", () => {
    expect(panSpeed(40, false)).toBeGreaterThan(panSpeed(10, false));
    expect(panSpeed(20, true)).toBeCloseTo(panSpeed(20, false) * 2.5);
  });

  it("eases in and out in about 150 ms", () => {
    let v = 0;
    for (let t = 0; t < 0.15; t += 1 / 60) v = approach(v, 10, 1 / 60);
    expect(v).toBeGreaterThan(9.3);
    for (let t = 0; t < 0.15; t += 1 / 60) v = approach(v, 0, 1 / 60);
    expect(v).toBeLessThan(0.7);
  });
});

describe("typing guard", () => {
  it("text fields, selects and contenteditable count as typing; buttons and the canvas do not", () => {
    document.body.innerHTML = `<input id="a"><textarea id="b"></textarea><select id="c"></select><div id="d" contenteditable="true"><span id="e"></span></div><button id="f"></button><canvas id="g"></canvas>`;
    for (const id of ["a", "b", "c", "e"]) expect(isTypingTarget(document.getElementById(id))).toBe(true);
    for (const id of ["f", "g"]) expect(isTypingTarget(document.getElementById(id))).toBe(false);
  });

  it("typing 'wasd' in the assembly does not move the camera", () => {
    const keys = new CameraKeys(window);
    const input = document.createElement("input"); document.body.append(input);
    const camera = new THREE.PerspectiveCamera(); camera.position.set(0, 20, 20);
    const target = new THREE.Vector3();
    for (const code of ["KeyW", "KeyA", "KeyS", "KeyD"]) input.dispatchEvent(new KeyboardEvent("keydown", { code, bubbles: true }));
    expect(keys.step(1 / 60, camera, target, 7, 100)).toBe(false);
    expect(target.toArray()).toEqual([0, 0, 0]);
    // The same key on the page does move it.
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW" }));
    for (let i = 0; i < 10; i++) keys.step(1 / 60, camera, target, 7, 100);
    expect(target.z).toBeLessThan(0);
    keys.dispose();
  });

  it("T raises the camera and G lowers it, keeping the distance and the angle limits", () => {
    const keys = new CameraKeys(window);
    const camera = new THREE.PerspectiveCamera(); camera.position.set(0, 20, 20);
    const target = new THREE.Vector3();
    const height = () => camera.position.y;
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyT" }));
    for (let i = 0; i < 30; i++) keys.step(1 / 60, camera, target, 7, 100);
    window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyT" }));
    const raised = height();
    expect(raised).toBeGreaterThan(20);
    expect(camera.position.length()).toBeCloseTo(Math.hypot(20, 20), 3);
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyG" }));
    for (let i = 0; i < 600; i++) keys.step(1 / 60, camera, target, 7, 100);
    window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyG" }));
    expect(height()).toBeLessThan(raised);
    // Never below the lowest allowed angle (1.22 rad from the vertical).
    expect(Math.acos(camera.position.y / camera.position.length())).toBeLessThanOrEqual(1.22 + 1e-6);
    keys.dispose();
  });
});

describe("long press (touch)", () => {
  const setup = () => {
    const canvas = document.createElement("canvas");
    canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 800, height: 600, right: 800, bottom: 600, x: 0, y: 0, toJSON() {} });
    const camera = new THREE.PerspectiveCamera(42, 800 / 600, 0.1, 500);
    camera.position.set(0, 60, 0.01); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
    const controls = { enablePan: true } as never;
    const tap = vi.fn(), hold = vi.fn();
    const roadTool = { active: false };
    const input = new GridInput(canvas, map, camera, controls, () => roadTool.active, tap, () => {}, () => {}, () => {}, hold);
    const pointer = (type: string, pointerType = "touch", x = 400) =>
      canvas.dispatchEvent(new PointerEvent(type, { pointerId: 1, pointerType, button: 0, clientX: x, clientY: 300 }));
    return { input, tap, hold, pointer, roadTool };
  };

  it("task 037: never while tracing a street (a hold must not cancel the street)", () => {
    vi.useFakeTimers();
    const { hold, pointer, roadTool } = setup();
    roadTool.active = true;
    pointer("pointerdown");
    vi.advanceTimersByTime(LONG_PRESS_MS + 10);
    expect(hold).not.toHaveBeenCalled();
  });

  it("holding 500 ms fires the long press and the release is not a tap", () => {
    vi.useFakeTimers();
    const { tap, hold, pointer } = setup();
    pointer("pointerdown");
    vi.advanceTimersByTime(LONG_PRESS_MS + 10);
    expect(hold).toHaveBeenCalledOnce();
    pointer("pointerup");
    expect(tap).not.toHaveBeenCalled();
  });

  it("a short touch is a tap, moving cancels the hold, and the mouse never long-presses", () => {
    vi.useFakeTimers();
    const { tap, hold, pointer } = setup();
    pointer("pointerdown"); vi.advanceTimersByTime(200); pointer("pointerup");
    expect(tap).toHaveBeenCalledOnce();
    pointer("pointerdown"); pointer("pointermove", "touch", 430); vi.advanceTimersByTime(LONG_PRESS_MS + 10);
    pointer("pointerup", "touch", 430);
    pointer("pointerdown", "mouse"); vi.advanceTimersByTime(LONG_PRESS_MS + 10);
    expect(hold).not.toHaveBeenCalled();
  });
});
