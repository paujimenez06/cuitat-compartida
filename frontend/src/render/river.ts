import * as THREE from "three";
import type { GridPoint, MapData } from "../core/contracts";
import { InstanceBatch, Resources } from "./instances";
import type { Part } from "./instances";
import { worldX, worldZ } from "./terrain";

interface RiverSample {
  x: number;
  z: number;
  ry: number;
  len: number;
}

/** Decorative Segre river surface, sandy banks, reflections and riverside promenade. */
export class RiverDecoration {
  private readonly staticBatch: InstanceBatch;
  private readonly waterBatch: InstanceBatch;
  private readonly rippleMesh: THREE.InstancedMesh;
  private readonly rippleMaterial: THREE.MeshBasicMaterial;
  private readonly rippleGeo: THREE.PlaneGeometry;
  private readonly samples: RiverSample[];
  private readonly dummy = new THREE.Object3D();
  private readonly reducedMotion =
    typeof matchMedia === "function" &&
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  private lastNightStep = -1;
  private nightAmount = 0;

  constructor(
    map: MapData,
    private readonly scene: THREE.Scene,
    resources: Resources,
  ) {
    this.staticBatch = new InstanceBatch(resources);
    this.waterBatch = new InstanceBatch(resources);
    this.samples = sampleRiver(map, 24);

    // Static sandy banks + riverside park promenade (plane trees, benches, streetlights)
    const staticParts: Part[] = [];
    for (const s of this.samples) {
      const cos = Math.cos(s.ry);
      const sin = Math.sin(s.ry);
      for (const side of [-1.85, 1.85]) {
        staticParts.push({
          shape: "plane",
          color: 0xd8cba4,
          x: s.x + side * cos,
          y: 0.014,
          z: s.z - side * sin,
          sx: 0.55,
          sy: 1,
          sz: s.len + 0.35,
          ry: s.ry,
        });
      }
    }
    addPromenadeParts(map, staticParts);
    this.staticBatch.draw(staticParts);
    this.scene.add(this.staticBatch.group);
    this.scene.add(this.waterBatch.group);

    // Moving water reflection strips
    const rippleCount = Math.min(18, Math.max(0, this.samples.length));
    this.rippleGeo = new THREE.PlaneGeometry(0.42, 1.35);
    this.rippleGeo.rotateX(-Math.PI / 2);
    this.rippleMaterial = new THREE.MeshBasicMaterial({
      color: 0xd8f1f8,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    });
    this.rippleMesh = new THREE.InstancedMesh(
      this.rippleGeo,
      this.rippleMaterial,
      Math.max(1, rippleCount),
    );
    this.rippleMesh.count = rippleCount;
    this.rippleMesh.renderOrder = 2;
    this.scene.add(this.rippleMesh);

    this.setDayProgress(0.3);
    this.update(0);
  }

  setDayProgress(progress: number): void {
    const phase = ((progress % 1) + 1) % 1;
    const daylight = THREE.MathUtils.smoothstep(
      Math.sin((phase - 0.25) * Math.PI * 2),
      -0.18,
      0.35,
    );
    const night = 1 - daylight;
    this.nightAmount = night;

    // Update reflection tint: sky-blue in daytime, warm golden streetlight glow at night
    const dayTint = new THREE.Color(0xdcf3fa);
    const nightTint = new THREE.Color(0xffd785);
    this.rippleMaterial.color.copy(dayTint).lerp(nightTint, night);
    this.rippleMaterial.opacity = 0.34 + night * 0.24;

    const step = Math.round(night * 20);
    if (step === this.lastNightStep) return;
    this.lastNightStep = step;

    const dayWater = new THREE.Color(0x3a8ec2);
    const altDayWater = new THREE.Color(0x4799cc);
    const nightWater = new THREE.Color(0x18324d);
    const waterParts: Part[] = this.samples.map((s, idx) => {
      const base = idx % 2 === 0 ? dayWater : altDayWater;
      const color = base.clone().lerp(nightWater, night).getHex();
      return {
        shape: "plane",
        color,
        x: s.x,
        y: 0.022,
        z: s.z,
        sx: 3.25,
        sy: 1,
        sz: s.len + 0.3,
        ry: s.ry,
        surface: "water",
      };
    });
    this.waterBatch.draw(waterParts);
  }

  update(nowMs: number): void {
    if (!this.samples.length || this.rippleMesh.count === 0) return;
    const drift = this.reducedMotion ? 0 : (nowMs * 0.00018) % 1;
    const count = this.rippleMesh.count;
    for (let i = 0; i < count; i++) {
      const t = (i / count + drift) % 1;
      const fIdx = t * (this.samples.length - 1);
      const i0 = Math.floor(fIdx);
      const i1 = Math.min(this.samples.length - 1, i0 + 1);
      const frac = fIdx - i0;
      const a = this.samples[i0];
      const b = this.samples[i1];
      const lateral = ((i % 3) - 1) * (0.75 - this.nightAmount * 0.15);
      const ry = a.ry;
      const x = THREE.MathUtils.lerp(a.x, b.x, frac) + lateral * Math.cos(ry);
      const z = THREE.MathUtils.lerp(a.z, b.z, frac) - lateral * Math.sin(ry);
      this.dummy.position.set(x, 0.032, z);
      this.dummy.rotation.set(0, ry, 0);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      this.rippleMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.rippleMesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.scene.remove(this.staticBatch.group);
    this.scene.remove(this.waterBatch.group);
    this.scene.remove(this.rippleMesh);
    this.staticBatch.dispose();
    this.waterBatch.dispose();
    this.rippleGeo.dispose();
    this.rippleMaterial.dispose();
  }
}

function sampleRiver(map: MapData, targetCount: number): RiverSample[] {
  const path: readonly GridPoint[] = map.riverPath;
  if (path.length < 2) return [];
  const samples: RiverSample[] = [];
  for (let i = 0; i < targetCount; i++) {
    const t = i / (targetCount - 1);
    const fIdx = t * (path.length - 1);
    const i0 = Math.min(path.length - 2, Math.floor(fIdx));
    const frac = fIdx - i0;
    const p0 = path[i0];
    const p1 = path[i0 + 1];
    const gx = THREE.MathUtils.lerp(p0.x, p1.x, frac);
    const gy = THREE.MathUtils.lerp(p0.y, p1.y, frac);
    const dx = worldX(map, p1.x) - worldX(map, p0.x);
    const dz = worldZ(map, p1.y) - worldZ(map, p0.y);
    const segLen = Math.hypot(dx, dz) || 1;
    const ry = Math.atan2(dx, dz);
    samples.push({
      x: worldX(map, gx),
      z: worldZ(map, gy),
      ry,
      len: Math.max(2.4, (segLen * (path.length - 1)) / targetCount + 0.5),
    });
  }
  return samples;
}

function addPromenadeParts(map: MapData, parts: Part[]): void {
  const waterCells: GridPoint[] = [];
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      if (map.tiles[y * map.width + x] === "water") {
        waterCells.push({ x, y });
      }
    }
  }
  if (!waterCells.length) return;

  let count = 0;
  for (let y = 1; y < map.height - 1; y += 3) {
    for (let x = 1; x < map.width - 1; x += 2) {
      if (parts.length > 230) return;
      if (map.tiles[y * map.width + x] !== "park") continue;
      let nearWater = false;
      for (const w of waterCells) {
        if (Math.abs(w.x - x) <= 3 && Math.abs(w.y - y) <= 3) {
          nearWater = true;
          break;
        }
      }
      if (!nearWater) continue;

      const wx = worldX(map, x);
      const wz = worldZ(map, y);
      // Plane tree (plàtan) with rounded canopy
      parts.push({ shape: "cylinder", color: 0x7c6548, x: wx, y: 0.34, z: wz, sx: 0.13, sy: 0.68, sz: 0.13 });
      parts.push({ shape: "sphere", color: count % 2 === 0 ? 0x5c8f51 : 0x6b9c59, x: wx, y: 0.92, z: wz, sx: 0.78, sy: 0.68, sz: 0.78 });

      // Bench or streetlight every few promenade trees
      if (count % 3 === 1) {
        parts.push({ shape: "box", color: 0xa77b4a, x: wx + 0.35, y: 0.18, z: wz, sx: 0.22, sy: 0.08, sz: 0.55 });
        parts.push({ shape: "box", color: 0x56615c, x: wx + 0.35, y: 0.09, z: wz - 0.18, sx: 0.2, sy: 0.18, sz: 0.05 });
        parts.push({ shape: "box", color: 0x56615c, x: wx + 0.35, y: 0.09, z: wz + 0.18, sx: 0.2, sy: 0.18, sz: 0.05 });
      } else if (count % 3 === 2) {
        parts.push({ shape: "cylinder", color: 0x465559, x: wx - 0.32, y: 0.62, z: wz, sx: 0.05, sy: 1.24, sz: 0.05 });
        parts.push({ shape: "sphere", color: 0xffe3a0, x: wx - 0.32, y: 1.28, z: wz, sx: 0.18, sy: 0.18, sz: 0.18, surface: "window" });
        parts.push({ shape: "plane", color: 0xffdb8e, x: wx - 0.32, y: 0.08, z: wz, sx: 2.8, sy: 1, sz: 2.8, surface: "glow" });
      }
      count++;
    }
  }
}
