import * as THREE from "three";
import type { Cell, GridPoint, Heatmap, MapData } from "../core/contracts";
import { worldX, worldZ } from "./terrain";

/** Optional render-only alpha data; the shared Heatmap contract remains unchanged. */
export type MaskedHeatmap = Heatmap & { mask?: readonly number[] };
export const BETTER_RGB = [79, 159, 216] as const;
export const WORSE_RGB = [224, 138, 60] as const;
const CIVIDIS = [[0, 34, 78], [67, 78, 108], [125, 124, 120], [188, 174, 108], [254, 232, 56]];

/** Full strength within the item radius, smooth fade through the extra two cells. */
export function localizedMask(width: number, height: number, centers: readonly Cell[], radius: number): number[] {
  const r = Math.max(0, Number.isFinite(radius) ? radius : 0);
  return Array.from({ length: width * height }, (_, i) => {
    const x = i % width, y = Math.floor(i / width);
    let nearest = Infinity;
    for (const center of centers) nearest = Math.min(nearest, Math.hypot(x - center.x, y - center.y));
    if (nearest >= r + 2) return 0;
    if (nearest <= r) return 1;
    const t = (nearest - r) / 2;
    return 1 - t * t * (3 - 2 * t);
  });
}

/** Difference values already express better (+) / worse (-), including inverted layers. */
export function heatColor(value: number, diverging = false): readonly number[] {
  const v = Number.isFinite(value) ? value : 0;
  // A forecast changes a few points: full colour from 8 points so a terrace is visible at a glance.
  if (diverging) return [...(v >= 0 ? BETTER_RGB : WORSE_RGB), Math.abs(v) < 0.5 ? 0 : 90 + 165 * Math.min(1, Math.abs(v) / 8)];
  const position = Math.max(0, Math.min(100, v)) / 25;
  const index = Math.min(3, Math.floor(position)), t = position - index;
  return [...CIVIDIS[index].map((a, channel) => Math.round(a + (CIVIDIS[index + 1][channel] - a) * t)), 220];
}

/**
 * A "Veure la ciutat com…" map is read as better/worse places for that person, not as absolute values:
 * most cells sit in a narrow band, so the colours are stretched over the 5th–95th percentile of the land
 * cells inside the mask (the built city).
 */
export function contrastStretch(values: readonly number[], map: MapData, heat: MaskedHeatmap): (value: number) => number {
  const land: number[] = [];
  values.forEach((value, i) => {
    if (heat.mask && !(heat.mask[i] > 0)) return;
    const x = i % heat.width, y = Math.floor(i / heat.width);
    const tile = map.tiles[Math.floor(y * map.height / heat.height) * map.width + Math.floor(x * map.width / heat.width)];
    if (tile !== 'water' && Number.isFinite(value)) land.push(value);
  });
  if (land.length < 2) return value => value;
  land.sort((a, b) => a - b);
  const low = land[Math.floor(land.length * 0.05)], high = land[Math.floor(land.length * 0.95)];
  if (high - low < 0.2) return value => value;
  return value => Math.max(0, Math.min(100, (value - low) / (high - low) * 100));
}

export function heatPixels(heat: MaskedHeatmap, map: MapData): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(heat.values.length * 4);
  const scale = heat.perspective && !heat.diverging ? contrastStretch(heat.values, map, heat) : (value: number) => value;
  heat.values.forEach((value, i) => {
    const color = heatColor(scale(value), heat.diverging);
    const x = i % heat.width, y = Math.floor(i / heat.width);
    const tile = map.tiles[Math.floor(y * map.height / heat.height) * map.width + Math.floor(x * map.width / heat.width)];
    const mask = heat.mask ? Math.max(0, Math.min(1, heat.mask[i] ?? 0)) : 1;
    pixels.set([color[0], color[1], color[2], tile === 'water' ? 0 : color[3] * mask], i * 4);
  });
  return pixels;
}

interface Label {
  element: HTMLElement;
  point: GridPoint;
  height: number;
}

export class Overlays {
  readonly element = document.createElement("div");
  private readonly labels = new Map<string, Label>();
  private readonly bubbles = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly projected = new THREE.Vector3();
  constructor(
    private readonly map: MapData,
    container: HTMLElement,
  ) {
    this.element.className = "world-overlays";
    container.append(this.element);
  }
  put(
    id: string,
    text: string,
    point: GridPoint,
    height: number,
    kind: string,
    onTap?: () => void,
  ): HTMLElement {
    this.remove(id);
    const element = document.createElement(onTap ? "button" : "div");
    element.className = `world-label ${kind}`;
    element.textContent = text;
    if (element instanceof HTMLButtonElement) element.type = "button";
    if (onTap) {
      element.addEventListener("pointerdown", (event) =>
        event.stopPropagation(),
      );
      element.addEventListener("click", (event) => {
        event.stopPropagation();
        onTap();
      });
    }
    this.labels.set(id, { element, point: { ...point }, height });
    this.element.append(element);
    return element;
  }
  move(id: string, point: GridPoint): void {
    const label = this.labels.get(id);
    if (label) label.point = { ...point };
  }
  remove(id: string): void {
    this.labels.get(id)?.element.remove();
    this.labels.delete(id);
  }
  removePrefix(prefix: string): void {
    for (const id of this.labels.keys())
      if (id.startsWith(prefix)) this.remove(id);
  }
  bubble(id: string, text: string, point: GridPoint, height = 2.2): void {
    this.closeBubble(id);
    if (this.bubbles.size >= 2)
      this.closeBubble(this.bubbles.keys().next().value!);
    this.put(`speech:${id}`, text, point, height, "speech");
    this.bubbles.set(
      id,
      setTimeout(() => this.closeBubble(id), 5000),
    );
  }
  private closeBubble(id: string): void {
    clearTimeout(this.bubbles.get(id));
    this.bubbles.delete(id);
    this.remove(`speech:${id}`);
  }
  project(camera: THREE.Camera, width: number, height: number): void {
    for (const label of this.labels.values()) {
      this.projected
        .set(
          worldX(this.map, label.point.x),
          label.height,
          worldZ(this.map, label.point.y),
        )
        .project(camera);
      const visible =
        this.projected.z > -1 &&
        this.projected.z < 1 &&
        Math.abs(this.projected.x) < 1.1 &&
        Math.abs(this.projected.y) < 1.1;
      label.element.hidden = !visible;
      if (visible)
        label.element.style.transform = `translate3d(${((this.projected.x + 1) * width) / 2}px,${((1 - this.projected.y) * height) / 2}px,0) translate(-50%,-100%)`;
    }
  }
  dispose(): void {
    for (const timer of this.bubbles.values()) clearTimeout(timer);
    this.bubbles.clear();
    this.labels.clear();
    this.element.remove();
  }
}
