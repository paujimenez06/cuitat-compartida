import type {
  AgentSnapshot,
  MapData,
  PlacedItem,
  Road,
  Zone,
} from "../core/contracts";
import type { Part, Surface } from "./instances";
import { SIDE_ANGLE, rotatedBuilder } from "./buildings";
import { worldX, worldZ } from "./terrain";
import { bigItemParts } from "./monuments";

export const GROUP_COLORS = [
  0xe5ac42, 0x9374ae, 0x3ca591, 0xc96b4f, 0xcc7193, 0x5587b9, 0x80a84d,
  0x596bb4,
];
const GROUP_IDS = [
  "joves",
  "gent_gran",
  "families",
  "comerciants",
  "dones_nit",
  "mobilitat_reduida",
  "nouvinguts",
  "estudiants",
];

function builder(parts: Part[], x: number, z: number, base = 0) {
  return (
    shape: Part["shape"],
    color: number,
    dx: number,
    y: number,
    dz: number,
    sx: number,
    sy: number,
    sz: number,
    ry = 0,
    surface: Surface = "stone",
    rz = 0,
  ): void => {
    parts.push({
      shape,
      color,
      x: x + dx,
      y: y + base,
      z: z + dz,
      sx,
      sy,
      sz,
      ry,
      rz,
      surface,
    });
  };
}

export function roadParts(map: MapData, roads: readonly Road[]): Part[] {
  const parts: Part[] = [];
  const keys = new Set(roads.map((r) => `${r.cell.x},${r.cell.y}`));
  for (const road of roads) {
    const { x, y } = road.cell;
    const water =
      map.tiles[y * map.width + x] === "water" ||
      map.tiles[y * map.width + x] === "bridge";
    const height = water ? 0.48 : 0.035;
    const add = builder(parts, worldX(map, x), worldZ(map, y), height);
    const horizontal = keys.has(`${x - 1},${y}`) || keys.has(`${x + 1},${y}`);
    const vertical = keys.has(`${x},${y - 1}`) || keys.has(`${x},${y + 1}`);
    add("box", water ? 0xb1a58e : 0xddd8c6, 0, -0.005, 0, 1, 0.08, 1);
    const width = road.type === "avinguda" ? 0.88 : 0.72;
    add(
      "box",
      road.type === "vianants" ? 0xcac5ac : 0x626b70,
      0,
      0.04,
      0,
      horizontal ? 1 : width,
      0.035,
      vertical ? 1 : width,
    );
    if (road.type === "avinguda") {
      for (const offset of [-0.055, 0.055]) {
        if (horizontal)
          add("box", 0xf5e5b5, 0, 0.063, offset, 0.8, 0.012, 0.022);
        if (vertical) add("box", 0xf5e5b5, offset, 0.063, 0, 0.022, 0.012, 0.8);
      }
    }
    if (road.bikeLane)
      add(
        "box",
        0x69aa89,
        horizontal ? 0 : 0.25,
        0.065,
        horizontal ? 0.25 : 0,
        horizontal ? 1 : 0.13,
        0.014,
        horizontal ? 0.13 : 1,
      );
    if (water) {
      add("box", 0xc8bea7, 0, -0.14, 0, 1.03, 0.28, 1.03);
      if (horizontal)
        for (const side of [-0.46, 0.46])
          add("box", 0xe4d9c4, 0, 0.2, side, 1, 0.18, 0.05);
      else
        for (const side of [-0.46, 0.46])
          add("box", 0xe4d9c4, side, 0.2, 0, 0.05, 0.18, 1);
    }
  }
  return parts;
}

export { buildingParts } from "./buildings";

export function zoneParts(map: MapData, zones: readonly Zone[]): Part[] {
  return zones.map((zone) => ({
    shape: "plane",
    color:
      zone.type === "residential"
        ? 0x70bd71
        : zone.type === "commercial"
          ? 0x679ecc
          : 0xe6c66a,
    x: worldX(map, zone.cell.x),
    y: 0.022,
    z: worldZ(map, zone.cell.y),
    sx: 0.92,
    sy: 1,
    sz: 0.92,
  }));
}

const SIDEWALK_EDGE: Record<NonNullable<PlacedItem["side"]>, { x: number; z: number }> = {
  n: { x: 0, z: -0.42 }, s: { x: 0, z: 0.42 }, e: { x: 0.42, z: 0 }, w: { x: -0.42, z: 0 },
};
const OPPOSITE = { n: "s", s: "n", e: "w", w: "e" } as const;

/** Each object is a small composition; primitives are batched across all items. */
export function itemParts(map: MapData, items: readonly PlacedItem[]): Part[] {
  const parts: Part[] = [];
  for (const item of items) {
    // Task 016: parks, big services and monuments have their own models (render/monuments.ts).
    if (!item.side && bigItemParts(map, item, parts)) continue;
    // Street furniture with a side stands on that sidewalk, small, facing the road (task 013).
    const side = item.side;
    const k = side ? 0.55 : 1;
    const edge = side ? SIDEWALK_EDGE[side] : { x: 0, z: 0 };
    const rotated = rotatedBuilder(
      parts,
      worldX(map, item.cell.x) + edge.x,
      worldZ(map, item.cell.y) + edge.z,
      side ? SIDE_ANGLE[OPPOSITE[side]] : 0,
    );
    const add: typeof rotated = (shape, color, dx, y, dz, sx, sy, sz, ry, surface, rz) =>
      rotated(shape, color, dx * k, y * k, dz * k, sx * k, sy * k, sz * k, ry, surface, rz);
    if (side && item.itemId === "streetlight") {
      // Pole on the kerb, arm over the road, light pool on the carriageway.
      rotated("cylinder", 0x465559, 0, 0.7, 0, 0.05, 1.4, 0.05);
      rotated("box", 0x465559, 0, 1.38, 0.16, 0.04, 0.04, 0.34);
      rotated("sphere", 0xffe3a0, 0, 1.34, 0.32, 0.16, 0.1, 0.16, 0, "window");
      rotated("plane", 0xffdb8e, 0, 0.1, 0.42, 3, 1, 3, 0, "glow");
      continue;
    }
    if (side && item.itemId === "tree") {
      rotated("box", 0x5d5145, 0, 0.075, 0, 0.26, 0.02, 0.26); // tree pit
      rotated("cylinder", 0x796341, 0, 0.3, 0, 0.07, 0.6, 0.07);
      rotated("cone", 0x4c834f, 0, 0.8, 0, 0.46, 0.8, 0.46);
      rotated("cone", 0x669052, 0, 1.08, 0, 0.34, 0.5, 0.34);
      continue;
    }
    const tree = (dx = 0, dz = 0): void => {
      add("cylinder", 0x796341, dx, 0.3, dz, 0.12, 0.6, 0.12);
      add("cone", 0x4c834f, dx, 0.9, dz, 0.72, 1.2, 0.72);
      add("cone", 0x669052, dx, 1.27, dz, 0.52, 0.7, 0.52);
    };
    const bench = (back = false): void => {
      add("box", 0xa77b4a, 0, 0.25, 0, 0.75, 0.1, 0.28);
      for (const dx of [-0.26, 0.26])
        add("box", 0x56615c, dx, 0.12, 0, 0.06, 0.24, 0.25);
      if (back) add("box", 0xb18553, 0, 0.44, -0.12, 0.75, 0.28, 0.06);
    };
    const hut = (color: number): void => {
      add("box", 0xe8dac0, 0, 0.48, 0, 0.84, 0.96, 0.78);
      add("roof", color, 0, 1.08, 0, 0.98, 0.3, 0.92);
      add("box", 0x647f84, 0, 0.29, 0.4, 0.27, 0.58, 0.025);
    };
    switch (item.itemId) {
      case "tree":
        tree();
        break;
      case "bench":
        bench();
        break;
      case "backrest_bench":
        bench(true);
        break;
      case "streetlight":
        add("cylinder", 0x465559, 0, 0.72, 0, 0.065, 1.44, 0.065);
        add("sphere", 0xffe3a0, 0, 1.48, 0, 0.24, 0.24, 0.24, 0, "window");
        add("plane", 0xffdb8e, 0, 0.1, 0, 4, 1, 4, 0, "glow");
        break;
      case "bin":
        add("cylinder", 0x54766a, 0, 0.23, 0, 0.29, 0.46, 0.29);
        add("cylinder", 0x354d48, 0, 0.48, 0, 0.32, 0.065, 0.32);
        break;
      case "small_park":
        add("box", 0x7eab64, 0.5, 0.02, 0.5, 1.95, 0.04, 1.95);
        tree(0, 0);
        tree(1, 1);
        break;
      case "terrace":
        add("cylinder", 0x916f4e, 0, 0.29, 0, 0.52, 0.055, 0.52);
        add("cylinder", 0x53615d, 0, 0.19, 0, 0.045, 0.38, 0.045);
        add("cylinder", 0xe8d5ad, 0, 0.72, 0, 0.035, 1.05, 0.035);
        add("cone", 0xc87655, 0, 1.13, 0, 0.94, 0.23, 0.94);
        for (const dx of [-0.36, 0.36])
          add("box", 0xe3c496, dx, 0.18, 0, 0.18, 0.33, 0.2);
        break;
      case "bus_stop":
        add("box", 0x81aaa3, 0, 0.52, -0.28, 0.75, 0.94, 0.04);
        add("box", 0x517f83, 0, 1.04, 0, 0.95, 0.08, 0.74);
        for (const dx of [-0.35, 0.35])
          add("cylinder", 0x4f6263, dx, 0.52, 0.25, 0.04, 1.04, 0.04);
        add("box", 0xf1dfad, 0.42, 1.02, 0.34, 0.23, 0.32, 0.035);
        break;
      case "ramp":
        add("box", 0xa9b1a6, 0, 0.11, 0, 0.72, 0.09, 0.8, 0, "stone", -0.22);
        break;
      case "public_toilet":
        hut(0x679995);
        break;
      case "playground":
        for (const dx of [-0.35, 0.35])
          add("box", 0xd7b35f, dx, 0.49, 0, 0.07, 0.98, 0.1);
        add("box", 0xbd6550, 0, 0.98, 0, 0.85, 0.08, 0.1);
        add("box", 0x648ea2, 0, 0.35, 0.28, 0.27, 0.06, 0.65, 0, "stone", 0.45);
        break;
      case "fountain":
        add("cylinder", 0xc2b798, 0, 0.13, 0, 0.82, 0.26, 0.82);
        add("cylinder", 0x6baac1, 0, 0.27, 0, 0.67, 0.03, 0.67, 0, "water");
        add("cylinder", 0xd8cdb5, 0, 0.44, 0, 0.13, 0.7, 0.13);
        break;
      case "school":
        hut(0xbc7053);
        add("box", 0xe3b85d, 0.34, 1.5, 0, 0.035, 1, 0.035);
        add("box", 0xc86c55, 0.48, 1.86, 0, 0.3, 0.18, 0.025);
        break;
      case "market":
        add("box", 0x997547, 0, 0.26, 0, 0.86, 0.52, 0.55);
        add("roof", 0xd19e5e, 0, 0.96, 0, 1.1, 0.25, 0.9);
        for (const dx of [-0.4, 0.4])
          add("box", 0x705e45, dx, 0.65, 0, 0.05, 0.8, 0.05);
        break;
      case "dog_park":
        add("box", 0xb3ba89, 0, 0.03, 0, 0.96, 0.06, 0.96);
        for (const dz of [-0.43, 0.43])
          add("box", 0x8b8b67, 0, 0.3, dz, 0.94, 0.06, 0.04);
        break;
      case "scooter_parking":
        for (const dx of [-0.25, 0, 0.25]) {
          add("box", 0x588c83, dx, 0.11, 0, 0.09, 0.08, 0.43);
          add("cylinder", 0x475459, dx, 0.4, -0.19, 0.035, 0.55, 0.035);
          add("box", 0x3f5155, dx, 0.67, -0.19, 0.18, 0.045, 0.04);
        }
        break;
      case "bridge":
        add("box", 0xb5aa91, 0, 0.33, 0, 1.05, 0.3, 1.05);
        for (const dx of [-0.45, 0.45])
          add("box", 0xd4c8ac, dx, 0.62, 0, 0.06, 0.23, 1);
        break;
      case "purple_point":
        add("roof", 0x9a6bba, 0, 1.14, 0, 1, 0.3, 1);
        for (const dx of [-0.37, 0.37])
          add("box", 0xe4d8c3, dx, 0.5, 0, 0.045, 1, 0.045);
        add("box", 0x986cac, 0, 0.34, 0, 0.65, 0.4, 0.35);
        break;
      case "civic_center":
        hut(0x68878f);
        add("box", 0xd2c5ab, 0, 0.12, 0.52, 0.95, 0.24, 0.35);
        break;
      case "skatepark":
        add("box", 0x8e9f9c, 0, 0.06, 0, 0.95, 0.12, 0.95);
        for (const dx of [-0.33, 0.33])
          add(
            "box",
            0xaab7ac,
            dx,
            0.25,
            0,
            0.4,
            0.08,
            0.78,
            0,
            "stone",
            dx < 0 ? -0.65 : 0.65,
          );
        break;
      case "event_stage":
        add("box", 0x74645a, 0, 0.2, 0, 0.98, 0.4, 0.8);
        add("box", 0xb67155, 0, 1.1, -0.1, 1, 0.12, 0.95);
        for (const dx of [-0.43, 0.43])
          add("box", 0x606b6e, dx, 0.69, -0.32, 0.07, 0.85, 0.07);
        break;
      default:
        add("box", 0xba9a79, 0, 0.27, 0, 0.62, 0.54, 0.62);
    }
  }
  return parts;
}

export function agentParts(
  map: MapData,
  agents: readonly AgentSnapshot[],
  roads: readonly Road[],
): Part[] {
  const parts: Part[] = [];
  const bridges = new Set(
    roads
      .filter((road) =>
        ["water", "bridge"].includes(
          map.tiles[road.cell.y * map.width + road.cell.x],
        ),
      )
      .map((road) => `${road.cell.x},${road.cell.y}`),
  );
  for (const agent of agents.slice(0, 150)) {
    const bridge = bridges.has(
      `${Math.round(agent.position.x)},${Math.round(agent.position.y)}`,
    );
    const add = builder(
      parts,
      worldX(map, agent.position.x),
      worldZ(map, agent.position.y),
      bridge ? 0.56 : 0.08,
    );
    const color =
      GROUP_COLORS[Math.max(0, GROUP_IDS.indexOf(agent.groupId ?? ""))];
    const ry = -agent.heading;
    if (agent.kind === "pedestrian") {
      add("cylinder", color, 0, 0.19, 0, 0.16, 0.38, 0.16, ry);
      add("sphere", 0xdab58b, 0, 0.44, 0, 0.17, 0.17, 0.17);
    } else if (agent.kind === "bike") {
      add("box", 0x477f85, 0, 0.19, 0, 0.42, 0.05, 0.08, ry);
      add("cylinder", color, 0, 0.35, 0, 0.14, 0.3, 0.14, ry);
      add("sphere", 0xdab58b, 0, 0.55, 0, 0.14, 0.14, 0.14);
    } else {
      const bus = agent.kind === "bus";
      add(
        "box",
        bus ? 0xc89150 : 0xf0d5ac,
        0,
        0.24,
        0,
        bus ? 1.18 : 0.55,
        0.34,
        0.3,
        ry,
      );
      add("box", 0x566e7a, 0, 0.39, 0, bus ? 1 : 0.32, 0.09, 0.28, ry);
    }
  }
  return parts;
}
