import { describe, expect, it } from "vitest";
import { map as lleida } from "../config";
import { cameraStart } from "./ThreeView";

describe("initial camera (task 028)", () => {
  it("uses the optional map target and zoom before buildings", () => {
    expect(cameraStart({ ...lleida, camera: { target: [62, 37], zoom: 1.8 } }))
      .toEqual({ target: { x: 62, y: 37 }, zoom: 1.8 });
    expect(cameraStart(lleida)).toEqual({ target: { x: 14, y: 18 }, zoom: 1 });
  });

  it("centres on existing buildings when camera data is absent", () => {
    const { camera: _camera, ...map } = lleida as typeof lleida & { camera?: unknown };
    const initialBuildings = [
      { ...map.initialBuildings[0], cell: { x: 6, y: 10 } },
      { ...map.initialBuildings[0], cell: { x: 18, y: 26 } },
    ];
    expect(cameraStart({ ...map, initialBuildings })).toEqual({ target: { x: 12, y: 18 }, zoom: 1 });
  });

  it("handles empty maps and invalid camera data without coordinates tied to Lleida", () => {
    expect(cameraStart({ ...lleida, width: 30, height: 16, initialBuildings: [], camera: { target: [NaN, 0], zoom: 0 } }))
      .toEqual({ target: { x: 14.5, y: 7.5 }, zoom: 1 });
  });
});
