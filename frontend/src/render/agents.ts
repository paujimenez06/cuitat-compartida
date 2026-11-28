import type { AgentSnapshot, MapData, Road } from "../core/contracts";
import { rotatedBuilder } from "./buildings";
import type { Part } from "./instances";
import { GROUP_COLORS, GROUP_IDS } from "./models";
import { worldX, worldZ } from "./terrain";

const SKIN_TONES = [0xf2ccb0, 0xe0b38d, 0xc68e62, 0x9b6844, 0x6f472c];
const HAIR_COLORS = [0x2b221e, 0x5c3c24, 0xa8763e, 0xd4b26a, 0x8e9296];
const PANTS_COLORS = [0x334454, 0x454a52, 0x5d4f41, 0x2d353c];
const CAR_COLORS = [0xe8d5b5, 0xc46b4f, 0x56829e, 0x6f966e, 0xb89748, 0x8a7d8c];
const BIKE_COLORS = [0x3f7b82, 0xb85e46, 0x568259, 0xc49540];

function hashId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Builds detailed low-poly parts for pedestrians, bikes, cars and buses. */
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
    const add = rotatedBuilder(
      parts,
      worldX(map, agent.position.x),
      worldZ(map, agent.position.y),
      -agent.heading,
      bridge ? 0.56 : 0.08,
    );
    const groupColor =
      GROUP_COLORS[Math.max(0, GROUP_IDS.indexOf(agent.groupId ?? ""))];
    const h = hashId(agent.id);

    if (agent.kind === "pedestrian") {
      const skin = SKIN_TONES[h % SKIN_TONES.length];
      const hair = HAIR_COLORS[(h >> 4) % HAIR_COLORS.length];
      const pants = PANTS_COLORS[(h >> 8) % PANTS_COLORS.length];
      const accessory = (h >> 12) % 4;
      // Legs (2)
      add("box", pants, 0, 0.09, -0.04, 0.06, 0.18, 0.06);
      add("box", pants, 0, 0.09, 0.04, 0.06, 0.18, 0.06);
      // Torso & arms (3)
      add("box", groupColor, 0, 0.27, 0, 0.11, 0.2, 0.16);
      add("box", groupColor, 0, 0.26, -0.1, 0.05, 0.16, 0.045);
      add("box", groupColor, 0, 0.26, 0.1, 0.05, 0.16, 0.045);
      // Head & hair (2)
      add("sphere", skin, 0, 0.44, 0, 0.13, 0.13, 0.13);
      add("sphere", hair, -0.01, 0.48, 0, 0.135, 0.08, 0.135);
      // Optional accessory (1 -> max 8 parts)
      if (accessory === 0) {
        add("box", 0x4b5d67, -0.08, 0.28, 0, 0.06, 0.14, 0.12); // backpack
      } else if (accessory === 1) {
        add("box", 0xd9b66c, 0.02, 0.15, 0.12, 0.08, 0.1, 0.05); // shopping bag
      } else if (accessory === 2) {
        add("cylinder", 0x3f4e59, 0.03, 0.16, -0.12, 0.025, 0.22, 0.025); // closed umbrella
      }
    } else if (agent.kind === "bike") {
      const skin = SKIN_TONES[h % SKIN_TONES.length];
      const frame = BIKE_COLORS[(h >> 4) % BIKE_COLORS.length];
      // Wheels (2)
      add("cylinder", 0x2b3033, -0.14, 0.09, 0, 0.17, 0.03, 0.17, Math.PI / 2, "stone", Math.PI / 2);
      add("cylinder", 0x2b3033, 0.14, 0.09, 0, 0.17, 0.03, 0.17, Math.PI / 2, "stone", Math.PI / 2);
      // Frame & handlebars (2)
      add("box", frame, 0, 0.17, 0, 0.28, 0.04, 0.04);
      add("box", 0x455054, 0.12, 0.26, 0, 0.04, 0.14, 0.14);
      // Cyclist torso, head & helmet (3 -> 7 parts)
      add("box", groupColor, -0.02, 0.34, 0, 0.14, 0.22, 0.13, 0, "stone", -0.22);
      add("sphere", skin, 0.03, 0.5, 0, 0.12, 0.12, 0.12);
      add("sphere", 0xe8e2d0, 0.03, 0.54, 0, 0.135, 0.07, 0.135);
    } else if (agent.kind === "car") {
      const carColor = CAR_COLORS[h % CAR_COLORS.length];
      // Body & cabin (2)
      add("box", carColor, 0, 0.15, 0, 0.58, 0.16, 0.3);
      add("box", carColor, -0.03, 0.28, 0, 0.32, 0.12, 0.25);
      // Windows & headlights (2)
      add("box", 0x4b6472, -0.03, 0.28, 0, 0.33, 0.08, 0.26, 0, "window");
      add("box", 0xfff0be, 0.295, 0.15, 0, 0.02, 0.05, 0.22, 0, "window");
      // 4 wheels (4 -> 8 parts)
      for (const dx of [-0.18, 0.18]) {
        for (const dz of [-0.14, 0.14]) {
          add("cylinder", 0x2b3033, dx, 0.07, dz, 0.13, 0.05, 0.13, Math.PI / 2, "stone", Math.PI / 2);
        }
      }
    } else {
      // Bus: body, green stripe & roof (3)
      add("box", 0xd69644, 0, 0.22, 0, 1.24, 0.32, 0.34);
      add("box", 0x2f5d48, 0, 0.13, 0, 1.25, 0.07, 0.35);
      add("box", 0xebe4d4, 0, 0.4, 0, 0.9, 0.04, 0.26);
      // Side windows (4) + front windshield (1)
      for (const dx of [-0.36, -0.12, 0.12, 0.36]) {
        add("box", 0x4b6472, dx, 0.28, 0, 0.18, 0.12, 0.35, 0, "window");
      }
      add("box", 0x4b6472, 0.625, 0.26, 0, 0.02, 0.16, 0.28, 0, "window");
      // 2 doors (2)
      add("box", 0x3b4d52, 0.44, 0.2, 0.175, 0.11, 0.24, 0.015);
      add("box", 0x3b4d52, -0.16, 0.2, 0.175, 0.11, 0.24, 0.015);
      // 4 wheels (4 -> 14 parts)
      for (const dx of [-0.38, 0.38]) {
        for (const dz of [-0.16, 0.16]) {
          add("cylinder", 0x2b3033, dx, 0.08, dz, 0.16, 0.06, 0.16, Math.PI / 2, "stone", Math.PI / 2);
        }
      }
    }
  }
  return parts;
}
