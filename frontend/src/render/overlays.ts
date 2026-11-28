import * as THREE from "three";
import type { GridPoint, MapData } from "../core/contracts";
import { worldX, worldZ } from "./terrain";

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
