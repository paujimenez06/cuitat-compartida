import * as THREE from "three";

export type Shape = "box" | "cylinder" | "cone" | "sphere" | "roof" | "plane";
export type Surface = "stone" | "window" | "glow" | "water";
export interface Part {
  shape: Shape;
  color: number;
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  rx?: number;
  ry?: number;
  rz?: number;
  surface?: Surface;
}

/** Resources are shared by all batches and disposed exactly once by the view. */
export class Resources {
  readonly geometries: Record<Shape, THREE.BufferGeometry> = {
    box: new THREE.BoxGeometry(1, 1, 1),
    cylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 8),
    cone: new THREE.ConeGeometry(0.5, 1, 8),
    sphere: new THREE.SphereGeometry(0.5, 8, 6),
    roof: new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4),
    plane: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  };
  readonly materials = {
    stone: new THREE.MeshLambertMaterial({ color: 0xffffff }),
    window: new THREE.MeshLambertMaterial({
      color: 0xffffff,
      emissive: 0xffd28b,
      emissiveIntensity: 0,
    }),
    glow: new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
    water: new THREE.MeshBasicMaterial({ color: 0xffffff }),
  };
  constructor() {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext("2d")!;
    const gradient = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
    gradient.addColorStop(0, "rgba(255,235,180,.9)");
    gradient.addColorStop(1, "rgba(255,235,180,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
    this.materials.glow.map = new THREE.CanvasTexture(canvas);
  }
  /** Seasonal recolouring of every part colour (foliage in autumn, etc.); null = original colours. */
  tint: ((color: number) => number) | null = null;
  private readonly batches = new Set<InstanceBatch>();
  register(batch: InstanceBatch): void { this.batches.add(batch); }
  unregister(batch: InstanceBatch): void { this.batches.delete(batch); }
  /** Change the colour remap and redraw every batch with its last parts. */
  setTint(tint: ((color: number) => number) | null): void {
    this.tint = tint;
    for (const batch of this.batches) batch.redraw();
  }
  setNight(amount: number): void {
    this.materials.window.emissiveIntensity = amount * 1.7;
    this.materials.glow.opacity = amount * 0.65;
  }
  dispose(): void {
    Object.values(this.geometries).forEach((geometry) => geometry.dispose());
    this.materials.glow.map?.dispose();
    Object.values(this.materials).forEach((material) => material.dispose());
  }
}

/** One draw call per primitive/material; instance buffers survive animated updates. */
export class InstanceBatch {
  readonly group = new THREE.Group();
  private readonly meshes = new Map<string, THREE.InstancedMesh>();
  private readonly dummy = new THREE.Object3D();
  private readonly color = new THREE.Color();
  private last: readonly Part[] = [];
  constructor(private readonly resources: Resources) { resources.register(this); }

  /** Draw again with the last parts (used when the season palette changes). */
  redraw(): void { this.draw(this.last); }

  draw(parts: readonly Part[]): void {
    this.last = parts;
    const tint = this.resources.tint;
    const groups = new Map<string, Part[]>();
    for (const part of parts) {
      const key = `${part.shape}:${part.surface ?? "stone"}`;
      const list = groups.get(key) ?? [];
      list.push(part);
      groups.set(key, list);
    }
    for (const mesh of this.meshes.values()) mesh.count = 0;
    for (const [key, entries] of groups) {
      const first = entries[0];
      let mesh = this.meshes.get(key);
      if (!mesh || mesh.instanceMatrix.count < entries.length) {
        if (mesh) {
          this.group.remove(mesh);
          mesh.dispose();
        }
        const capacity = 2 ** Math.ceil(Math.log2(Math.max(8, entries.length)));
        mesh = new THREE.InstancedMesh(
          this.resources.geometries[first.shape],
          this.resources.materials[first.surface ?? "stone"],
          capacity,
        );
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.castShadow = !first.surface || first.surface === "stone";
        mesh.receiveShadow = mesh.castShadow;
        // Moving agents may leave the bounds computed at their first position.
        mesh.frustumCulled = false;
        if (first.surface === "glow") mesh.renderOrder = 2;
        this.group.add(mesh);
        this.meshes.set(key, mesh);
      }
      entries.forEach((part, index) => {
        this.dummy.position.set(part.x, part.y, part.z);
        this.dummy.scale.set(part.sx, part.sy, part.sz);
        this.dummy.rotation.set(part.rx ?? 0, part.ry ?? 0, part.rz ?? 0);
        this.dummy.updateMatrix();
        mesh.setMatrixAt(index, this.dummy.matrix);
        mesh.setColorAt(index, this.color.setHex(tint ? tint(part.color) : part.color));
      });
      mesh.count = entries.length;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  dispose(): void {
    this.resources.unregister(this);
    this.last = [];
    for (const mesh of this.meshes.values()) {
      mesh.dispose();
      this.group.remove(mesh);
    }
    this.meshes.clear();
  }
}
