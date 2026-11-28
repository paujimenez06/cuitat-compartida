// Task 037: the lamps of the traffic lights — one small glowing sphere per corner, in a single InstancedMesh.
// Positions change only when lights are built or removed; colours only when a phase changes (a few times a minute).
import * as THREE from "three";
import type { Cell, MapData } from "../core/contracts";
import { TRAFFIC_LIGHT_HEADS } from "./models";
import { worldX, worldZ } from "./terrain";

export type LampColour = "green" | "amber" | "red";
export interface LightState { cell: Cell; ns: LampColour; ew: LampColour }
const COLOURS: Record<LampColour, THREE.Color> = {
  green: new THREE.Color(0x3ddc84),
  amber: new THREE.Color(0xffc233),
  red: new THREE.Color(0xff4b3e),
};

export class TrafficLightLamps {
  private mesh: THREE.InstancedMesh | null = null;
  private cells: Cell[] = [];
  private signature = "";
  private readonly geometry = new THREE.SphereGeometry(0.05, 8, 6);
  private readonly material = new THREE.MeshBasicMaterial({ color: 0xffffff });

  constructor(private readonly scene: THREE.Scene, private readonly map: MapData) {}

  /** Junction cells that have a light (rebuilds the mesh only when the set changes). */
  setCells(cells: readonly Cell[]): void {
    const signature = cells.map((cell) => `${cell.x},${cell.y}`).sort().join("|");
    if (signature === this.signature) return;
    this.signature = signature;
    this.cells = cells.map((cell) => ({ ...cell }));
    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.dispose(); this.mesh = null; }
    if (!cells.length) return;
    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, cells.length * TRAFFIC_LIGHT_HEADS.length);
    const matrix = new THREE.Matrix4();
    let index = 0;
    for (const cell of this.cells)
      for (const head of TRAFFIC_LIGHT_HEADS) {
        matrix.makeTranslation(worldX(this.map, cell.x) + head.x * 0.9, 0.92, worldZ(this.map, cell.y) + head.z * 0.9);
        this.mesh.setMatrixAt(index, matrix);
        this.mesh.setColorAt(index++, COLOURS.red);
      }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.mesh);
  }

  /** Colour of each light by axis. */
  setStates(states: readonly LightState[]): void {
    if (!this.mesh) return;
    const byKey = new Map(states.map((state) => [`${state.cell.x},${state.cell.y}`, state]));
    let index = 0;
    for (const cell of this.cells) {
      const state = byKey.get(`${cell.x},${cell.y}`);
      for (const head of TRAFFIC_LIGHT_HEADS) this.mesh.setColorAt(index++, COLOURS[state ? state[head.axis] : "red"]);
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  dispose(): void {
    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.dispose(); }
    this.geometry.dispose(); this.material.dispose();
  }
}
