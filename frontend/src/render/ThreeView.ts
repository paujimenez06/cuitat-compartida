import * as THREE from "three";
import { BIG_ITEM_IDS, itemFootprint } from "./monuments";
import { MapControls } from "three/examples/jsm/controls/MapControls.js";
import { CameraKeys } from "./cameraKeys";
import { TrafficLightLamps, type LightState } from "./trafficLights";
import type {
  AgentSnapshot,
  GridPoint,
  Building,
  BuildPreview,
  Cell,
  CivicIncident,
  Franja,
  Heatmap,
  MapData,
  PlacedItem,
  ProtagonistMarker,
  RenderQuality,
  Road,
  ViewAdapter,
  Zone, MapMarker } from "../core/contracts";
import { InstanceBatch, Resources } from "./instances";
import type { Part } from "./instances";
import {
  agentParts,
  buildingParts,
  itemParts,
  roadParts,
  zoneParts,
  GROUP_COLORS,
} from "./models";
import {
  HeatOverlay,
  landmarkParts,
  terrainTexture,
  occupancyKey,
  repaintTerrainTexture,
  worldX,
  worldZ,
} from "./terrain";
import { Overlays } from "./overlays";
import { RiverDecoration } from "./river";
import { archetypeFor, heightOf, variantOf } from "./buildings";

/** Duration of a level-up (scaffolding + growth). */
const UPGRADE_MS = 2200;
import { GridInput } from "./input";
import { RealBackdrop, type RealMap } from "./realBackdrop";

class Signal<Args extends unknown[]> {
  readonly listeners = new Set<(...args: Args) => void>();
  on(callback: (...args: Args) => void): () => void {
    this.listeners.add(callback);
    return () => {
      this.listeners.delete(callback);
    };
  }
  emit(...args: Args): void {
    for (const callback of [...this.listeners]) callback(...args);
  }
  clear(): void {
    this.listeners.clear();
  }
}

/** Local extension until MapData.camera is added to the shared contract. Zoom is magnification. */
type CameraMap = MapData & { camera?: { target: [number, number]; zoom: number } };

export function cameraStart(map: CameraMap): { target: GridPoint; zoom: number } {
  const configured = map.camera;
  if (configured && configured.target.length === 2 && configured.target.every(Number.isFinite)
      && Number.isFinite(configured.zoom) && configured.zoom > 0)
    return { target: { x: configured.target[0], y: configured.target[1] }, zoom: configured.zoom };
  const buildings = map.initialBuildings;
  const target = buildings.length
    ? buildings.reduce((sum, { cell }) => ({ x: sum.x + cell.x / buildings.length, y: sum.y + cell.y / buildings.length }), { x: 0, y: 0 })
    : { x: (map.width - 1) / 2, y: (map.height - 1) / 2 };
  return { target, zoom: 1 };
}

/** Three.js adapter. The harness/engine supplies every object and numerical layer. */
export class ThreeView implements ViewAdapter {
  private map!: MapData;
  private container!: HTMLElement;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private controls!: MapControls;
  private keys!: CameraKeys;
  private lamps!: TrafficLightLamps;
  /** Task 037: junction cells with a traffic light (for stop lines and lamps). */
  private lightCells = new Set<string>();
  private resources!: Resources;
  private ground!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshLambertMaterial>;
  private sun!: THREE.DirectionalLight;
  private ambient!: THREE.HemisphereLight;
  private heat!: HeatOverlay;
  private river: RiverDecoration | null = null;
  /** Real-Lleida demo (`?lleida`): the 3D model of the real city around and under the grid. */
  private backdrop: RealBackdrop | null = null;
  private overlays!: Overlays;
  private input!: GridInput;
  private observer!: ResizeObserver;
  private layers!: Record<
    | "roads"
    | "buildings"
    | "items"
    | "zones"
    | "agents"
    | "protagonists"
    | "landmarks"
    | "preview",
    InstanceBatch
  >;
  private zonesMaterial!: THREE.MeshLambertMaterial;
  private ring!: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private roads: readonly Road[] = [];
  private zones: readonly Zone[] = [];
  private terrainDirty = false;
  private terrainKey = "";
  private markers: readonly ProtagonistMarker[] = [];
  private readonly buildingHeights = new Map<string, number>();
  private buildings: readonly Building[] = [];
  private densities = new Map<string, number>();
  private readonly upgrades = new Map<string, number>();
  private readonly reducedMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  private lastUpgradeDraw = 0;
  private target: THREE.Vector3 | null = null;
  private frame = 0;
  private lastFrame = 0;
  private initialized = false;
  private width = 1;
  private height = 1;
  private readonly skyDay = new THREE.Color(0xcfe3e8);
  private readonly skyNight = new THREE.Color(0x526a86);
  private readonly fogColor = new THREE.Color(0xeef0ee);
  private fogAmount = 0;
  private readonly sky = new THREE.Color();
  private readonly offset = new THREE.Vector3();
  private readonly cellTap = new Signal<[Cell]>();
  private readonly cellLongPress = new Signal<[Cell]>();
  private readonly straightDrag = new Signal<[Cell, Cell, boolean]>();
  private readonly protagonistTap = new Signal<[string]>();
  private readonly alertTap = new Signal<[string]>();
  private readonly incidentTap = new Signal<[string]>();

  initialize(container: HTMLElement, map: MapData): void {
    if (this.initialized) throw new Error("ThreeView is already initialized");
    this.initialized = true;
    this.map = map;
    this.container = container;
    this.scene = new THREE.Scene();
    const real = (map as RealMap).real;
    // The real city reaches kilometres away: a logarithmic depth buffer keeps its thin layers apart.
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, logarithmicDepthBuffer: Boolean(real) });
    this.renderer.domElement.setAttribute("aria-label", "Mapa 3D de Lleida");
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.append(this.renderer.domElement);
    const size = Math.max(map.width / 64, map.height / 48);
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 220 * size);
    const start = cameraStart(map);
    const focus = new THREE.Vector3(worldX(map, start.target.x), 0, worldZ(map, start.target.y));
    const distance = THREE.MathUtils.clamp(Math.min(38, Math.max(map.width, map.height) * 0.7) / start.zoom, 7, 100 * size);
    this.camera.position.copy(new THREE.Vector3(-0.18, 0.72, 0.67).normalize().multiplyScalar(distance).add(focus));
    this.controls = new MapControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(focus);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.12;
    this.controls.minDistance = 7;
    this.controls.maxDistance = 100 * size;
    this.controls.minPolarAngle = 0.3;
    this.controls.maxPolarAngle = 1.22;
    // Task 027: keyboard camera (WASD/arrows, Q/E, R/F, Shift) that ignores keys typed in text fields.
    this.keys = new CameraKeys(window);
    this.lamps = new TrafficLightLamps(this.scene, map);
    this.controls.update();
    this.resources = new Resources();
    this.layers = Object.fromEntries(
      [
        "roads",
        "buildings",
        "items",
        "zones",
        "agents",
        "protagonists",
        "landmarks",
        "preview",
      ].map((name) => [name, new InstanceBatch(this.resources)]),
    ) as typeof this.layers;
    for (const batch of Object.values(this.layers)) this.scene.add(batch.group);
    // Zoning is a translucent overlay, independent of the opaque city palette.
    this.zonesMaterial = this.resources.materials.stone.clone();
    this.zonesMaterial.transparent = true;
    this.zonesMaterial.opacity = 0.42;
    this.zonesMaterial.depthWrite = false;
    this.ground = new THREE.Mesh(
      new THREE.PlaneGeometry(map.width, map.height),
      new THREE.MeshLambertMaterial({ map: terrainTexture(map) }),
    );
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);
    const edge = new THREE.Mesh(
      new THREE.BoxGeometry(map.width, 0.5, map.height),
      new THREE.MeshLambertMaterial({ color: 0xa1af7e }),
    );
    edge.position.y = -0.27;
    // Ground owns this edge so its geometry/material are also released on dispose.
    this.ground.userData.edge = edge;
    this.scene.add(edge);
    if (real) {
      // The real relief, Seu Vella and Segre replace the low-poly landmarks and river; the flat board shows until it loads.
      this.backdrop = new RealBackdrop(map, real, this.scene, this.renderer.capabilities.getMaxAnisotropy(), (labels) => {
        this.ground.visible = false;
        edge.visible = false;
        for (const label of labels) this.overlays.put(`real:${label.name}`, label.name, label.at, 0.1, "district");
      });
    } else {
      this.layers.landmarks.draw(landmarkParts(map));
      this.river = new RiverDecoration(map, this.scene, this.resources);
    }
    this.ambient = new THREE.HemisphereLight(0xffffff, 0x7e8f68, 1.75);
    this.sun = new THREE.DirectionalLight(0xfff0d3, 2.2);
    this.sun.position.set(-25, 45, 20);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    Object.assign(this.sun.shadow.camera, {
      left: -(map.width / 2 + 14),
      right: map.width / 2 + 14,
      top: map.height / 2 + 16,
      bottom: -(map.height / 2 + 16),
      near: 1,
      far: 130 * Math.max(map.width / 64, map.height / 48),
    });
    this.sun.shadow.normalBias = 0.035;
    this.scene.add(this.ambient, this.sun);
    this.heat = new HeatOverlay(map);
    this.scene.add(this.heat.mesh);
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.98, 1, 64),
      new THREE.MeshBasicMaterial({
        color: 0x42b279,
        transparent: true,
        opacity: 0.8,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.visible = false;
    this.ring.renderOrder = 5;
    this.scene.add(this.ring);
    this.overlays = new Overlays(map, container);
    for (const district of map.districts) {
      const sum = district.cells.reduce(
        (total, cell) => ({ x: total.x + cell.x, y: total.y + cell.y }),
        { x: 0, y: 0 },
      );
      if (district.cells.length)
        this.overlays.put(
          `district:${district.id}`,
          district.name,
          {
            x: sum.x / district.cells.length,
            y: sum.y / district.cells.length,
          },
          0.1,
          "district",
        );
    }
    for (const landmark of map.landmarks)
      this.overlays.put(
        `landmark:${landmark.id}`,
        landmark.name,
        { x: landmark.cell.x + 2, y: landmark.cell.y + 1.5 },
        6.9,
        "landmark",
      );
    if (map.riverPath.length)
      this.overlays.put(
        "river",
        "Riu Segre",
        map.riverPath[Math.floor(map.riverPath.length * 0.25)],
        0.1,
        "river",
      );
    this.input = new GridInput(
      this.renderer.domElement,
      map,
      this.camera,
      this.controls,
      () => this.straightDrag.listeners.size > 0,
      (cell) => this.cellTap.emit(cell),
      (start, end, done) => this.straightDrag.emit(start, end, done),
      () => this.showBuildPreview(null),
      () => {
        this.target = null;
      },
      (cell) => this.cellLongPress.emit(cell),
    );
    this.observer = new ResizeObserver(this.resize);
    this.observer.observe(container);
    this.setQuality("high");
    this.resize();
    this.setDayProgress(0.3);
    this.paintRoads(map.initialRoads);
    this.paintBuildings(map.initialBuildings);
    this.paintItems(map.initialItems);
    this.frame = requestAnimationFrame(this.animate);
  }

  /** Riverside trees and benches give way to whatever the city builds on their cell. */
  private refreshPromenade(): void {
    if (!this.river) return;
    const blocked = new Set<string>();
    const mark = (x: number, y: number, w = 1, h = 1) => {
      for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) blocked.add(`${x + dx},${y + dy}`);
    };
    for (const road of this.roads) mark(road.cell.x, road.cell.y);
    for (const building of this.buildings) mark(building.cell.x, building.cell.y);
    for (const zone of this.zones) mark(zone.cell.x, zone.cell.y);
    for (const item of this.itemCells) mark(item.x, item.y, item.w, item.h);
    this.river.setBlocked(blocked);
  }
  private itemCells: Array<{ x: number; y: number; w: number; h: number }> = [];

  paintRoads(roads: readonly Road[]): void {
    this.roads = roads;
    this.refreshPromenade();
    this.terrainDirty = true;
    this.layers.roads.draw(roadParts(this.map, roads, this.lightCells));
    // Buildings without a saved `facing` turn towards the streets they touch.
    if (this.buildings.length) this.drawBuildings(performance.now());
  }
  paintBuildings(buildings: readonly Building[]): void {
    // A building that goes up a level grows inside scaffolding for ~2 s (task 013).
    const now = performance.now();
    if (!this.reducedMotion) {
      for (const building of buildings) {
        const before = this.densities.get(building.uid);
        if (before !== undefined && building.density > before) this.upgrades.set(building.uid, now);
      }
    }
    this.densities = new Map(buildings.map((building) => [building.uid, building.density]));
    this.buildings = buildings;
    this.refreshPromenade();
    this.terrainDirty = true;
    this.drawBuildings(now);
    this.buildingHeights.clear();
    for (const building of buildings)
      this.buildingHeights.set(
        `${building.cell.x},${building.cell.y}`,
        heightOf(archetypeFor(building.zone, building.density), variantOf(building)),
      );
    if (this.markers.length) this.setProtagonists(this.markers);
  }
  private drawBuildings(now: number): void {
    const growth = new Map<string, number>();
    for (const [uid, start] of this.upgrades) {
      const progress = (now - start) / UPGRADE_MS;
      if (progress >= 1) this.upgrades.delete(uid);
      else growth.set(uid, progress);
    }
    this.layers.buildings.draw(buildingParts(this.map, this.buildings, this.roads, growth));
  }
  paintZones(zones: readonly Zone[]): void {
    this.zones = zones;
    this.refreshPromenade();
    this.terrainDirty = true;
    this.layers.zones.draw(zoneParts(this.map, zones));
    this.layers.zones.group.traverse((object) => {
      if (object instanceof THREE.InstancedMesh)
        object.material = this.zonesMaterial;
    });
  }
  paintItems(items: readonly PlacedItem[]): void {
    // Items on a sidewalk (with a side) stand on a street cell already counted; the rest take their cell.
    this.itemCells = items.filter((item) => !item.side).map((item) => {
      const size = itemFootprint(item.itemId);
      return { x: item.cell.x, y: item.cell.y, w: size.width, h: size.height };
    });
    this.refreshPromenade();
    this.layers.items.draw(itemParts(this.map, items));
    // Task 037: traffic lights — lamps, and stop lines on the streets around them.
    const lights = items.filter((item) => item.itemId.startsWith("semafor")).map((item) => item.cell);
    const lightKeys = new Set(lights.map((cell) => `${cell.x},${cell.y}`));
    if ([...lightKeys].sort().join("|") !== [...this.lightCells].sort().join("|")) {
      this.lightCells = lightKeys;
      if (this.roads.length) this.layers.roads.draw(roadParts(this.map, this.roads, this.lightCells));
    }
    this.lamps.setCells(lights);
    this.overlays.removePrefix("item:");
    const known = new Set([
      "tree",
      "bench",
      "backrest_bench",
      "streetlight",
      "bin",
      "small_park",
      "terrace",
      "bus_stop",
      "ramp",
      "public_toilet",
      "playground",
      "fountain",
      "school",
      "market",
      "dog_park",
      "scooter_parking",
      "bridge",
      "purple_point",
      "civic_center",
      "skatepark",
      "event_stage",
      "semafor",
      "semafor_sonor",
      "rotonda",
    ]);
    for (const id of BIG_ITEM_IDS) known.add(id);
    for (const item of items)
      if (!known.has(item.itemId))
        this.overlays.put(`item:${item.uid}`, "◆", item.cell, 0.9, "item-icon");
  }
  setPeriod(period: Franja): void {
    this.setDayProgress(
      { mati: 0.3, tarda: 0.55, nit: 0.8, matinada: 0.05 }[period],
    );
  }
  setDayProgress(progress: number): void {
    const phase = ((progress % 1) + 1) % 1;
    const daylight = THREE.MathUtils.smoothstep(
      Math.sin((phase - 0.25) * Math.PI * 2),
      -0.18,
      0.35,
    );
    const night = 1 - daylight;
    this.sky.copy(this.skyNight).lerp(this.skyDay, daylight);
    this.scene.background = this.sky;
    // Fog (Lleida's winter "boira"): the sky turns milky white and the far plane closes in on the camera.
    const fog = this.fogAmount;
    if (fog > 0) this.sky.lerp(this.fogColor, Math.min(1, fog * 1.2));
    const distance = this.camera.position.distanceTo(this.controls.target);
    this.scene.fog = new THREE.Fog(this.sky, THREE.MathUtils.lerp(100, distance * 0.15, fog), THREE.MathUtils.lerp(210, distance * 1.25, fog));
    this.ambient.intensity = 1.75;
    this.ambient.color
      .setHex(0xc2d1ec)
      .lerp(new THREE.Color(0xffffff), daylight);
    this.sun.intensity = 0.7 + daylight * 1.5;
    this.sun.color.setHex(0x9caddb).lerp(new THREE.Color(0xffefd2), daylight);
    this.sun.position.set(
      Math.cos(phase * Math.PI * 2) * 32,
      18 + daylight * 27,
      20,
    );
    // A small moonlit fill lifts the terrain without washing out windows or streetlights.
    this.ground.material.emissive.setHex(0xb4c9da);
    this.ground.material.emissiveIntensity = night * 0.16;
    this.resources.setNight(night);
    this.river?.setDayProgress(progress);
    this.backdrop?.setNight(night);
  }
  /** 0 = clear, 1 = thick fog. Applied with the next day/night update. */
  setFog(amount: number): void {
    this.fogAmount = Math.min(1, Math.max(0, amount));
  }
  /** Seasonal palette: a colour remap for every model and a multiplier for the ground texture. */
  setSeason(tint: ((color: number) => number) | null, ground: number): void {
    this.resources.setTint(tint);
    this.ground.material.color.setHex(ground);
    (this.ground.userData.edge as THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial> | undefined)?.material.color.setHex(tint ? tint(0xa1af7e) : 0xa1af7e);
  }
  setHeatmap(heatmap: Heatmap | null): void {
    this.heat.paint(heatmap);
  }
  showBuildPreview(preview: BuildPreview | null): void {
    const parts: Part[] = preview
      ? preview.cells.map((cell) => ({
          shape: "plane",
          color: preview.valid ? 0x62ce8e : 0xdf6652,
          x: worldX(this.map, cell.x),
          y: 0.22,
          z: worldZ(this.map, cell.y),
          sx: 0.95,
          sy: 1,
          sz: 0.95,
        }))
      : [];
    this.layers.preview.draw(parts);
    this.ring.visible = Boolean(
      preview && preview.cells.length && preview.radius > 0,
    );
    if (preview && preview.cells.length) {
      // Task 016: big items radiate from the centre of their footprint.
      const cx = preview.cells.reduce((sum, cell) => sum + cell.x, 0) / preview.cells.length;
      const cy = preview.cells.reduce((sum, cell) => sum + cell.y, 0) / preview.cells.length;
      this.ring.position.set(worldX(this.map, cx), 0.23, worldZ(this.map, cy));
      this.ring.scale.setScalar(preview.radius);
      this.ring.material.color.setHex(preview.valid ? 0x42b279 : 0xd85542);
    }
  }
  private readonly serviceRings: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>[] = [];
  showServiceRadii(circles: ReadonlyArray<{ center: GridPoint; radius: number }>): void {
    while (this.serviceRings.length < circles.length) {
      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(1, 48),
        new THREE.MeshBasicMaterial({ color: 0x3f8fbf, transparent: true, opacity: 0.16, depthWrite: false }),
      );
      disc.rotation.x = -Math.PI / 2;
      disc.renderOrder = 4;
      this.scene.add(disc);
      this.serviceRings.push(disc);
    }
    this.serviceRings.forEach((disc, i) => {
      const circle = circles[i];
      disc.visible = Boolean(circle);
      if (!circle) return;
      disc.position.set(worldX(this.map, circle.center.x), 0.2, worldZ(this.map, circle.center.y));
      disc.scale.setScalar(circle.radius);
    });
  }
  setAgents(agents: readonly AgentSnapshot[]): void {
    this.layers.agents.draw(agentParts(this.map, agents, this.roads));
  }
  setProtagonists(markers: readonly ProtagonistMarker[]): void {
    this.markers = markers;
    const parts: Part[] = [];
    this.overlays.removePrefix("protagonist:");
    markers.forEach((marker, index) => {
      const x = worldX(this.map, marker.position.x),
        z = worldZ(this.map, marker.position.y);
      const base =
        this.buildingHeights.get(
          `${Math.round(marker.position.x)},${Math.round(marker.position.y)}`,
        ) ?? 0;
      parts.push({
        shape: "cylinder",
        color: GROUP_COLORS[index % GROUP_COLORS.length],
        x,
        y: base + 0.53,
        z,
        sx: 0.3,
        sy: 0.85,
        sz: 0.3,
      });
      parts.push({
        shape: "sphere",
        color: 0xe6bd94,
        x,
        y: base + 1.08,
        z,
        sx: 0.31,
        sy: 0.31,
        sz: 0.31,
      });
      this.overlays.put(
        `protagonist:${marker.id}`,
        marker.name,
        marker.position,
        base + 1.5,
        "protagonist",
        () => this.protagonistTap.emit(marker.id),
      );
      this.overlays.move(`speech:${marker.id}`, marker.position);
    });
    this.layers.protagonists.draw(parts);
  }
  showSpeechBubble(protagonistId: string, text: string): void {
    const marker = this.markers.find((person) => person.id === protagonistId);
    if (marker) {
      const base =
        this.buildingHeights.get(
          `${Math.round(marker.position.x)},${Math.round(marker.position.y)}`,
        ) ?? 0;
      this.overlays.bubble(protagonistId, text, marker.position, base + 2.2);
    }
  }
  showAlert(id: string, cell: Cell, text: string): void {
    const element = this.overlays.put(
      `alert:${id}`,
      "⚠",
      cell,
      0.65,
      "alert",
      () => this.alertTap.emit(id),
    );
    element.title = text;
    element.setAttribute("aria-label", `Avís: ${text}`);
  }
  clearAlert(id: string): void {
    this.overlays.remove(`alert:${id}`);
  }
  setMarkers(group: string, markers: readonly MapMarker[]): void {
    this.overlays.removePrefix(`marker:${group}:`);
    for (const marker of markers) {
      const base =
        this.buildingHeights.get(`${marker.cell.x},${marker.cell.y}`) ?? 0;
      const element = this.overlays.put(
        `marker:${group}:${marker.id}`,
        marker.text,
        marker.cell,
        base + 0.9,
        `marker ${marker.tone} marker-${group}`,
      );
      if (marker.title) {
        element.title = marker.title;
        element.setAttribute("aria-label", marker.title);
      }
    }
  }
  setIncidents(incidents: readonly CivicIncident[]): void {
    this.overlays.removePrefix("incident:");
    const icons = {
      litter: "🗑",
      dog_fouling: "💩",
      graffiti: "🎨",
      parked_scooters: "🛴",
      night_shouting: "🔊",
    };
    for (const incident of incidents) {
      const element = this.overlays.put(
        `incident:${incident.id}`,
        icons[incident.type],
        incident.cell,
        0.8,
        "incident",
        () => this.incidentTap.emit(incident.id),
      );
      element.title = incident.description;
      element.setAttribute("aria-label", incident.description);
    }
  }
  focusCell(cell: Cell): void {
    this.target = new THREE.Vector3(
      worldX(this.map, cell.x),
      0,
      worldZ(this.map, cell.y),
    );
  }
  /** Task 037: colours of the traffic lights (the app sends them only when a phase changes). Not in ViewAdapter yet. */
  setTrafficLights(states: readonly LightState[]): void {
    this.lamps.setStates(states);
  }
  /** Snapshot for the development performance overlay; no mutable renderer internals escape. */
  renderInfo(): { calls: number; triangles: number } {
    const info = this.renderer.info.render;
    return { calls: info.calls, triangles: info.triangles };
  }
  setQuality(quality: RenderQuality): void {
    this.renderer.shadowMap.enabled = quality === "high";
    this.renderer.setPixelRatio(
      quality === "low" ? 1 : Math.min(devicePixelRatio, 1.75),
    );
    this.sun.castShadow = quality === "high";
    this.resize();
  }
  onCellTap(callback: (cell: Cell) => void): () => void {
    return this.cellTap.on(callback);
  }
  /** Task 027: touch hold of 500 ms on a cell (show its information). Not in ViewAdapter yet. */
  onCellLongPress(callback: (cell: Cell) => void): () => void {
    return this.cellLongPress.on(callback);
  }
  onStraightDrag(
    callback: (start: Cell, end: Cell, done: boolean) => void,
  ): () => void {
    return this.straightDrag.on(callback);
  }
  onProtagonistTap(callback: (id: string) => void): () => void {
    return this.protagonistTap.on(callback);
  }
  onAlertTap(callback: (id: string) => void): () => void {
    return this.alertTap.on(callback);
  }
  onIncidentTap(callback: (id: string) => void): () => void {
    return this.incidentTap.on(callback);
  }

  private resize = (): void => {
    this.width = Math.max(1, this.container.clientWidth);
    this.height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.width, this.height);
  };
  private refreshTerrain(): void {
    if (!this.terrainDirty) return;
    this.terrainDirty = false;
    const occupied = [...this.roads.map(entry => entry.cell), ...this.buildings.map(entry => entry.cell), ...this.zones.map(entry => entry.cell)];
    // A repaint costs ~10 ms of CPU plus a texture upload: skip it unless the occupied cells changed.
    const key = occupancyKey(occupied, this.map.width);
    if (key === this.terrainKey) return;
    this.terrainKey = key;
    repaintTerrainTexture(this.ground.material.map as THREE.CanvasTexture, this.map, occupied);
  }
  private animate = (now: number): void => {
    const dt = this.lastFrame
      ? Math.min(0.05, (now - this.lastFrame) / 1000)
      : 1 / 60;
    this.lastFrame = now;
    if (this.target) {
      this.offset
        .copy(this.target)
        .sub(this.controls.target)
        .multiplyScalar(1 - Math.exp(-dt * 7));
      this.controls.target.add(this.offset);
      this.camera.position.add(this.offset);
      if (this.controls.target.distanceTo(this.target) < 0.015)
        this.target = null;
    }
    // Keyboard movement wins over a pending "focus on" animation.
    if (this.keys.step(dt, this.camera, this.controls.target, this.controls.minDistance, this.controls.maxDistance,
      this.controls.minPolarAngle, this.controls.maxPolarAngle))
      this.target = null;
    if (this.upgrades.size && now - this.lastUpgradeDraw > 50) {
      this.lastUpgradeDraw = now;
      this.drawBuildings(now);
    }
    this.controls.update();
    this.offset.copy(this.controls.target);
    this.controls.target.x = THREE.MathUtils.clamp(
      this.controls.target.x,
      -this.map.width / 2,
      this.map.width / 2,
    );
    this.controls.target.z = THREE.MathUtils.clamp(
      this.controls.target.z,
      -this.map.height / 2,
      this.map.height / 2,
    );
    this.offset.sub(this.controls.target);
    this.camera.position.sub(this.offset);
    this.refreshTerrain();
    this.renderer.render(this.scene, this.camera);
    this.overlays.project(this.camera, this.width, this.height);
    this.frame = requestAnimationFrame(this.animate);
  };
  dispose(): void {
    if (!this.initialized) return;
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    this.input.dispose();
    this.keys.dispose();
    this.lamps.dispose();
    this.controls.dispose();
    this.overlays.dispose();
    Object.values(this.layers).forEach((layer) => layer.dispose());
    this.heat.dispose();
    this.river?.dispose();
    this.backdrop?.dispose();
    this.backdrop = null;
    this.resources.dispose();
    this.zonesMaterial.dispose();
    this.ground.material.map?.dispose();
    this.ground.geometry.dispose();
    this.ground.material.dispose();
    const edge = this.ground.userData.edge as THREE.Mesh<
      THREE.BoxGeometry,
      THREE.MeshLambertMaterial
    >;
    edge.geometry.dispose();
    edge.material.dispose();
    this.ring.geometry.dispose();
    this.ring.material.dispose();
    this.sun.shadow.dispose();
    this.scene.clear();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    [
      this.cellTap,
      this.straightDrag,
      this.protagonistTap,
      this.alertTap,
      this.incidentTap,
    ].forEach((signal) => signal.clear());
    this.initialized = false;
    this.roads = [];
    this.markers = [];
    this.buildingHeights.clear();
    this.target = null;
    this.lastFrame = 0;
  }
}
