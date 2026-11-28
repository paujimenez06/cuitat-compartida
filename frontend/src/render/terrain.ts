import * as THREE from "three";
import type { Cell, Heatmap, MapData } from "../core/contracts";
import { landmarkParts as buildLandmarkParts } from "./landmarks";

/** GridPoint integers denote cell centres; x maps to world x, y to world z. */
export const worldX = (map: MapData, x: number): number =>
  x + 0.5 - map.width / 2;
export const worldZ = (map: MapData, y: number): number =>
  y + 0.5 - map.height / 2;

export interface OrchardField {
  x: number;
  y: number;
  width: number;
  height: number;
  crop: number;
  vertical: boolean;
}

/** Only inhabited districts form the nucleus; future districts remain open farmland. */
export function orchardFields(map: MapData, occupiedCells: readonly Cell[] = []): OrchardField[] {
  const key = (x: number, y: number) => y * map.width + x;
  const occupied = new Set(map.initialBuildings.map(({ cell }) => key(cell.x, cell.y)));
  const reserved = new Set<number>();
  for (const district of map.districts) {
    if (district.cells.some(({ x, y }) => occupied.has(key(x, y))))
      for (const { x, y } of district.cells) reserved.add(key(x, y));
  }
  // A one-cell verge keeps paths and field details clear of streets and occupied cells,
  // including maps whose logical tile array has not been stamped with initial objects.
  for (const cell of [...map.initialRoads.map(entry => entry.cell), ...map.initialBuildings.map(entry => entry.cell),
    ...map.initialItems.map(entry => entry.cell), ...occupiedCells])
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = cell.x + dx, y = cell.y + dy;
      if (x >= 0 && y >= 0 && x < map.width && y < map.height) reserved.add(key(x, y));
    }
  for (const landmark of map.landmarks)
    for (let y = landmark.cell.y - 1; y <= landmark.cell.y + landmark.size.height; y++)
      for (let x = landmark.cell.x - 1; x <= landmark.cell.x + landmark.size.width; x++)
        if (x >= 0 && y >= 0 && x < map.width && y < map.height) reserved.add(key(x, y));
  const fields: OrchardField[] = [];
  for (let y = 0; y + 4 <= map.height; y += 4)
    for (let x = 0; x + 5 <= map.width; x += 5) {
      let safe = true;
      for (let dy = 0; dy < 4 && safe; dy++) for (let dx = 0; dx < 5 && safe; dx++)
        safe = map.tiles[key(x + dx, y + dy)] === "grass" && !reserved.has(key(x + dx, y + dy));
      if (!safe) continue;
      // Integer hashing avoids random state and platform-dependent trigonometric noise.
      const hash = (Math.imul(x + 1, 73856093) ^ Math.imul(y + 1, 19349663)) >>> 0;
      fields.push({ x, y, width: 5, height: 4, crop: hash % 5, vertical: (hash & 8) !== 0 });
    }
  return fields;
}

const CROPS = [
  { base: "#d9c77c", row: "rgba(150,120,50,.28)" },
  { base: "#9fbf62", row: "rgba(70,110,40,.25)" },
  { base: "#b9a06d", row: "rgba(110,80,40,.30)" },
  { base: "#c8cf7a", row: "rgba(120,130,50,.25)" },
  { base: "#86ad55", row: null },
];

function paintOrchards(ctx: CanvasRenderingContext2D, map: MapData, scale: number, occupiedCells: readonly Cell[]): void {
  for (const field of orchardFields(map, occupiedCells)) {
    const crop = CROPS[field.crop];
    const px = field.x * scale + 2, py = field.y * scale + 2;
    const w = field.width * scale - 4, h = field.height * scale - 4;
    ctx.fillStyle = crop.base;
    ctx.fillRect(px, py, w, h);
    if (crop.row) {
      ctx.strokeStyle = crop.row;
      ctx.lineWidth = 1.2;
      for (let i = 3; i < (field.vertical ? w : h); i += 5) {
        ctx.beginPath();
        if (field.vertical) { ctx.moveTo(px + i, py); ctx.lineTo(px + i, py + h); }
        else { ctx.moveTo(px, py + i); ctx.lineTo(px + w, py + i); }
        ctx.stroke();
      }
    } else {
      for (let ty = py + 5; ty < py + h - 2; ty += 8)
        for (let tx = px + 5; tx < px + w - 2; tx += 8) {
          ctx.fillStyle = "#5d8c45";
          ctx.beginPath(); ctx.arc(tx, ty, 2.8, 0, Math.PI * 2); ctx.fill();
        }
    }
    ctx.fillStyle = "#d7c79c";
    ctx.fillRect(field.x * scale, (field.y + field.height) * scale - 2, field.width * scale, 2);
    ctx.fillRect((field.x + field.width) * scale - 2, field.y * scale, 2, field.height * scale);
  }
}

export function terrainTexture(map: MapData): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  repaintTerrainTexture(texture, map);
  return texture;
}

/** Signature of the occupied cells: equal sets give equal keys, whatever the order or repeats.
 * Buildings levelling up, emptying or appearing on an already zoned cell keep the key, so the terrain is not repainted. */
export function occupancyKey(cells: readonly Cell[], width: number): string {
  return [...new Set(cells.map(({ x, y }) => y * width + x))].sort((a, b) => a - b).join(",");
}

/** Repaint in place so city growth does not leave fields beneath streets and zones. */
export function repaintTerrainTexture(texture: THREE.CanvasTexture, map: MapData, occupiedCells: readonly Cell[] = []): void {
  const scale = 16;
  const canvas = texture.image as HTMLCanvasElement;
  if (canvas.width !== map.width * scale) canvas.width = map.width * scale;
  if (canvas.height !== map.height * scale) canvas.height = map.height * scale;
  const ctx = canvas.getContext("2d")!;
  const riverCenter = (y: number): number => {
    const path = map.riverPath;
    if (!path.length) return map.width / 2;
    const right = path.findIndex((point) => point.y >= y);
    if (right <= 0) return path[right === 0 ? 0 : path.length - 1].x;
    const a = path[right - 1],
      b = path[right],
      t = (y - a.y) / (b.y - a.y);
    return a.x + (b.x - a.x) * t;
  };
  for (let y = 0; y < map.height; y++)
    for (let x = 0; x < map.width; x++) {
      const tile = map.tiles[y * map.width + x];
      ctx.fillStyle =
        tile === "hill"
          ? "#b9ad80"
          : tile === "park"
            ? "#88b46b"
            : x > riverCenter(y)
              ? "#a9c78e"
              : "#b7ca8d";
      ctx.fillRect(x * scale, y * scale, scale, scale);
      // Small deterministic variation keeps large empty banks readable without textures.
      if ((x * 17 + y * 13) % 9 === 0) {
        ctx.fillStyle = "rgba(76,112,55,.05)";
        ctx.fillRect(x * scale + 3, y * scale + 5, scale - 5, 2);
      }
    }
  paintOrchards(ctx, map, scale, occupiedCells);
  if (map.riverPath.length > 1) {
    const path = map.riverPath;
    const drawRiver = (color: string, width: number): void => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width * scale;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo((path[0].x + 0.5) * scale, (path[0].y + 0.5) * scale);
      for (let i = 1; i < path.length - 1; i++) {
        ctx.quadraticCurveTo(
          (path[i].x + 0.5) * scale,
          (path[i].y + 0.5) * scale,
          ((path[i].x + path[i + 1].x) / 2 + 0.5) * scale,
          ((path[i].y + path[i + 1].y) / 2 + 0.5) * scale,
        );
      }
      const last = path[path.length - 1];
      ctx.lineTo((last.x + 0.5) * scale, (last.y + 0.5) * scale);
      ctx.stroke();
    };
    drawRiver("#86b6b8", 4.25);
    drawRiver("#4e91b6", 3.75);
    drawRiver("rgba(198,231,234,.24)", 1.2);
  }
  texture.needsUpdate = true;
}

/** Delegates landmark geometry to landmarks.ts. */
export function landmarkParts(map: MapData) {
  return buildLandmarkParts(map);
}

export class HeatOverlay {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly texture: THREE.CanvasTexture;
  private readonly canvas = document.createElement("canvas");
  constructor(private readonly map: MapData) {
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.generateMipmaps = false;
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(map.width, map.height),
      new THREE.MeshBasicMaterial({
        map: this.texture,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      }),
    );
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.position.y = 0.16;
    this.mesh.renderOrder = 3;
    this.mesh.visible = false;
  }
  paint(heatmap: Heatmap | null): void {
    this.mesh.visible = heatmap !== null;
    if (!heatmap) return;
    if (
      heatmap.width < 1 ||
      heatmap.height < 1 ||
      heatmap.values.length !== heatmap.width * heatmap.height
    ) {
      this.mesh.visible = false;
      return;
    }
    this.canvas.width = heatmap.width;
    this.canvas.height = heatmap.height;
    const ctx = this.canvas.getContext("2d")!;
    const image = ctx.createImageData(heatmap.width, heatmap.height);
    const highIsBad =
      !heatmap.perspective &&
      (heatmap.layer === "noise" || heatmap.layer === "traffic");
    if (heatmap.diverging) {
      // Task 014: difference map. Green = better, red = worse, transparent where nothing changes.
      heatmap.values.forEach((value, i) => {
        const v = Math.max(-100, Math.min(100, Number.isFinite(value) ? value : 0));
        const strength = Math.min(1, Math.abs(v) / 15);
        const color = v >= 0 ? [52, 168, 96] : [214, 64, 52];
        image.data.set([...color, Math.abs(v) < 0.5 ? 0 : 60 + 180 * strength], i * 4);
      });
      ctx.putImageData(image, 0, 0);
      this.texture.needsUpdate = true;
      return;
    }
    heatmap.values.forEach((value, i) => {
      const normalized =
        Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0)) / 100;
      const bad = highIsBad ? normalized : 1 - normalized;
      const a = bad < 0.5 ? [71, 167, 105] : [237, 200, 86];
      const b = bad < 0.5 ? [237, 200, 86] : [207, 69, 55];
      const t = bad < 0.5 ? bad * 2 : (bad - 0.5) * 2;
      const x = i % heatmap.width,
        y = Math.floor(i / heatmap.width);
      const tile =
        this.map.tiles[
          Math.floor((y * this.map.height) / heatmap.height) * this.map.width +
            Math.floor((x * this.map.width) / heatmap.width)
        ];
      image.data.set(
        [
          a[0] + (b[0] - a[0]) * t,
          a[1] + (b[1] - a[1]) * t,
          a[2] + (b[2] - a[2]) * t,
          tile === "water" ? 0 : 220,
        ],
        i * 4,
      );
    });
    ctx.putImageData(image, 0, 0);
    this.texture.needsUpdate = true;
  }
  dispose(): void {
    this.texture.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
