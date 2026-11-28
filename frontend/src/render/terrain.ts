import * as THREE from "three";
import type { Heatmap, MapData } from "../core/contracts";
import type { Part } from "./instances";

/** GridPoint integers denote cell centres; x maps to world x, y to world z. */
export const worldX = (map: MapData, x: number): number =>
  x + 0.5 - map.width / 2;
export const worldZ = (map: MapData, y: number): number =>
  y + 0.5 - map.height / 2;

export function terrainTexture(map: MapData): THREE.CanvasTexture {
  const scale = 16;
  const canvas = document.createElement("canvas");
  canvas.width = map.width * scale;
  canvas.height = map.height * scale;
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
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Low-poly hill, nave, cloister and octagonal bell tower. */
export function landmarkParts(map: MapData): Part[] {
  const result: Part[] = [];
  for (const landmark of map.landmarks) {
    const x = worldX(map, landmark.cell.x + (landmark.size.width - 1) / 2);
    const z = worldZ(map, landmark.cell.y + (landmark.size.height - 1) / 2);
    const add = (
      shape: Part["shape"],
      color: number,
      dx: number,
      y: number,
      dz: number,
      sx: number,
      sy: number,
      sz: number,
      ry = 0,
    ): void => {
      result.push({ shape, color, x: x + dx, y, z: z + dz, sx, sy, sz, ry });
    };
    add("cone", 0xb3a573, 0, 1.25, 0, 12, 2.5, 10.8);
    add("cylinder", 0xc4b78d, 0, 1.7, 0, 6.8, 1.5, 6);
    add("cylinder", 0xd1c296, 0, 2.46, 0, 6.9, 0.13, 6.1);
    add("box", 0xe4d2ae, 0, 3.15, 0, 3.5, 1.3, 1.3);
    add("box", 0xe4d2ae, 0.5, 3.15, 0, 1.2, 1.3, 2.8);
    add("roof", 0xa38c70, 0, 4.04, 0, 3.65, 0.6, 1.5);
    add("roof", 0xa38c70, 0.5, 4.04, 0, 1.4, 0.6, 3);
    add("cylinder", 0xe7d7b7, -2.1, 4.25, 0.7, 0.72, 3.5, 0.72);
    add("cone", 0xb5a084, -2.1, 6.2, 0.7, 0.85, 0.55, 0.85);
    for (const dx of [-0.85, 0.85])
      add("box", 0xd6c5a1, dx, 2.85, 1.8, 0.3, 0.6, 1.5);
    add("box", 0xd6c5a1, 0, 2.85, 2.4, 1.9, 0.6, 0.3);
    for (let i = 0; i < 4; i++)
      add("box", 0x8c785e, -1.1 + i * 0.7, 3.25, -0.66, 0.17, 0.45, 0.02);
  }
  return result;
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
