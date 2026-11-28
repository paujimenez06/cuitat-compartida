import type {
  AgentKind,
  AgentSnapshot,
  CatalogItem,
  Cell,
  GameState,
  Heatmap,
  MapData,
  Protagonist,
  Road,
  ViewAdapter,
} from "../core/contracts";
import { COLECTIVOS } from "../core/contracts";
import { EventBus } from "../core/events";
import { canPlaceItem, canPlaceRoad, straightLine } from "../engine/grid";
import { balance } from "../config";
import {
  computeDemand,
  growthTick,
  paintZones,
  planZonePaint,
  unpaintZones,
} from "../sim";
import { DemandBars } from "../ui/DemandBars";

interface Walker {
  kind: AgentKind;
  from: Cell;
  to: Cell;
  previous: Cell | null;
  progress: number;
  speed: number;
}
const key = (cell: Cell): string => `${cell.x},${cell.y}`;

/** Temporary zone-growth driver and street-neighbour walks; no Engine facade or traffic simulation. */
export function createHarness(
  ui: HTMLElement,
  view: ViewAdapter,
  map: MapData,
  catalog: readonly CatalogItem[],
  people: readonly Protagonist[],
): () => void {
  const bus = new EventBus(),
    abort = new AbortController();
  const root = document.createElement("div");
  root.className = "harness";
  root.innerHTML = `
    <header class="topbar"><div class="identity"><span class="city-mark" aria-hidden="true">◈</span><div><h1>Ciutat Compartida</h1><p>El poble, al peu de la Seu</p></div></div>
      <div class="view-actions" role="toolbar" aria-label="Vista del mapa"><button type="button" data-action="growth-speed" aria-pressed="false">×4</button><button type="button" data-action="day" aria-pressed="false">☾ Nit</button><button type="button" data-action="heat" aria-pressed="false">◉ Soroll</button><button type="button" data-action="quality" aria-pressed="false">Qualitat alta</button></div></header>
    <aside class="growth-stats" style="position:absolute;left:16px;top:85px;display:flex;align-items:center;gap:12px;background:#fbf8edf2;border:1px solid #d8d4c2;border-radius:10px;padding:5px 12px;color:#35524b;pointer-events:auto"><div style="font-size:11px"><strong data-stat="population" aria-label="Població" style="font-size:22px;font-variant-numeric:tabular-nums">50</strong> habitants<br><span data-stat="buildings">21</span> edificis</div><div data-stat="demand"></div></aside>
    <div class="map-status"><span class="status-dot"></span><span data-stat="status">Arrossega per moure’t · roda per apropar · botó dret per girar</span><output data-stat="fps" aria-label="Rendiment">— fps</output></div>
    <div class="heat-legend" hidden><span>Menys soroll</span><i></i><span>Més soroll</span></div><div class="toast" role="status" aria-live="polite"></div>
    <nav class="tools" role="toolbar" aria-label="Eines de construcció"></nav><label class="bridge-toggle"><input type="checkbox" data-action="bridges"> Permetre ponts</label>`;
  ui.append(root);
  const status = root.querySelector<HTMLElement>('[data-stat="status"]')!;
  const fps = root.querySelector<HTMLOutputElement>('[data-stat="fps"]')!;
  const toast = root.querySelector<HTMLElement>(".toast")!,
    tools = root.querySelector<HTMLElement>(".tools")!;
  const legend = root.querySelector<HTMLElement>(".heat-legend")!;
  const dayButton = root.querySelector<HTMLButtonElement>(
    '[data-action="day"]',
  )!;
  const heatButton = root.querySelector<HTMLButtonElement>(
    '[data-action="heat"]',
  )!;
  const qualityButton = root.querySelector<HTMLButtonElement>(
    '[data-action="quality"]',
  )!;
  const bridges = root.querySelector<HTMLInputElement>(
    '[data-action="bridges"]',
  )!;
  const speedButton = root.querySelector<HTMLButtonElement>(
    '[data-action="growth-speed"]',
  )!;
  const populationLabel = root.querySelector<HTMLElement>(
    '[data-stat="population"]',
  )!;
  const buildingLabel = root.querySelector<HTMLElement>(
    '[data-stat="buildings"]',
  )!;
  const demandBars = new DemandBars();
  demandBars.mount(root.querySelector<HTMLElement>('[data-stat="demand"]')!);
  const roads = new Map(
    map.initialRoads.map((road) => [key(road.cell), structuredClone(road)]),
  );
  const items = structuredClone(map.initialItems),
    initialPeople = people.filter(
      (person) => person.unlockMilestone === "poble",
    );
  // Immutable terrain stays separate from the view's temporary occupancy mask.
  const terrainMap = structuredClone(map);
  const simulationConfig = { balance, catalog };
  const simulation: GameState = {
    version: 1,
    time: { day: 0, dayOfWeek: 0, dayProgress: 0, period: "mati", speed: 1 },
    money: balance.economy.initialMoney,
    roads: [...roads.values()],
    items,
    zones: [],
    buildings: structuredClone(map.initialBuildings),
    activePolicies: [],
    protagonists: initialPeople,
    happiness: {
      general: 60,
      byGroup: Object.fromEntries(
        COLECTIVOS.map((id) => [id, 60]),
      ) as GameState["happiness"]["byGroup"],
      byProtagonist: Object.fromEntries(
        initialPeople.map((person) => [person.id, 60]),
      ),
    },
    busLines: [],
    groupModifiers: {},
    incomeModifiers: [],
    activeConflicts: [],
    resolvedConflicts: [],
    incidents: [],
    petitions: [],
    protests: [],
    decisions: [],
    randomSeed: 2026,
    milestone: "poble",
    happinessHistory: [],
    indicators: {
      coexistence: 60,
      perceivedSafety: 50,
      noise: 0,
      cleanliness: 50,
      mobility: 50,
      inclusion: 60,
      publicSpaceUse: 0,
      activity: 0,
      cost: 0,
    },
  };
  let gameSecondsElapsed = 0;
  const updateGrowthHud = (): void => {
    const population = simulation.buildings.reduce(
      (total, building) => total + building.residents,
      0,
    );
    populationLabel.textContent = String(population);
    buildingLabel.textContent = String(simulation.buildings.length);
    status.dataset.buildingCount = String(simulation.buildings.length);
    status.dataset.zoneCount = String(simulation.zones.length);
    demandBars.update(computeDemand(simulation));
  };
  const paintSimulation = (): void => {
    const built = new Set(
      simulation.buildings.map((building) => key(building.cell)),
    );
    view.paintZones(
      simulation.zones.filter((zone) => !built.has(key(zone.cell))),
    );
    view.paintBuildings(simulation.buildings);
    for (const building of simulation.buildings)
      map.tiles[building.cell.y * map.width + building.cell.x] = "building";
    updateGrowthHud();
  };
  updateGrowthHud();
  let tool: CatalogItem | null = null,
    unsubscribeDrag: (() => void) | null = null;
  let night = false,
    heatVisible = false,
    lowQuality = false;
  let toastTimer: ReturnType<typeof setTimeout> | undefined,
    previewTimer: ReturnType<typeof setTimeout> | undefined;
  let frame = 0,
    last = performance.now(),
    fpsStart = last,
    frames = 0,
    progress = 0.35,
    seed = 2026;
  let transition: { from: number; to: number; start: number } | null = null;
  const random = (): number => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const notify = (text: string): void => {
    clearTimeout(toastTimer);
    toast.textContent = text;
    toast.classList.add("visible");
    toastTimer = setTimeout(() => toast.classList.remove("visible"), 2800);
  };
  const syncCounts = (): void => {
    status.dataset.roadCount = String(roads.size);
    status.dataset.itemCount = String(items.length);
  };
  // A temporary occupancy mask informs the pure grid helpers about current objects.
  const occupyItems = (): void => {
    for (const placed of items) {
      const size = catalog.find((entry) => entry.id === placed.itemId)
        ?.size ?? { width: 1, height: 1 };
      for (let y = 0; y < size.height; y++)
        for (let x = 0; x < size.width; x++)
          map.tiles[(placed.cell.y + y) * map.width + placed.cell.x + x] =
            "building";
    }
  };
  occupyItems();
  syncCounts();
  const noiseMap = (): Heatmap => {
    const values = new Array<number>(map.width * map.height).fill(5);
    for (const road of roads.values())
      for (let dy = -3; dy <= 3; dy++)
        for (let dx = -3; dx <= 3; dx++) {
          const x = road.cell.x + dx,
            y = road.cell.y + dy,
            distance = Math.hypot(dx, dy);
          if (
            x >= 0 &&
            y >= 0 &&
            x < map.width &&
            y < map.height &&
            distance < 3.5
          )
            values[y * map.width + x] +=
              (road.type === "avinguda"
                ? 17
                : road.type === "vianants"
                  ? 2
                  : 10) *
              (1 - distance / 3.5);
        }
    return {
      layer: "noise",
      perspective: null,
      values,
      width: map.width,
      height: map.height,
    };
  };
  const updateHeat = (): void =>
    view.setHeatmap(heatVisible ? noiseMap() : null);
  const previewTrace = (start: Cell, end: Cell, done: boolean): void => {
    if (tool?.zoneType) {
      const cells = straightLine(start, end);
      const plan = planZonePaint(
        simulation,
        terrainMap,
        cells,
        tool.zoneType,
        simulationConfig,
      );
      const valid = plan.affordable && plan.zones.length > 0;
      view.showBuildPreview({
        itemId: tool.id,
        cells: plan.zones.length ? plan.zones.map((zone) => zone.cell) : cells,
        valid,
        cost: plan.cost,
        radius: 0,
      });
      status.textContent = `${plan.zones.length} caselles · ${plan.cost.toLocaleString("ca-ES")} €`;
      if (!done) return;
      view.showBuildPreview(null);
      const painted = paintZones(
        simulation,
        terrainMap,
        cells,
        tool.zoneType,
        simulationConfig,
      );
      if (!painted.length) {
        notify(
          plan.affordable
            ? "Cal terra lliure a dues caselles o menys d’un carrer."
            : "No hi ha prou diners per pintar totes les caselles.",
        );
        return;
      }
      paintSimulation();
      bus.emit("zonePainted", { zones: painted });
      notify(
        `Zona pintada: ${painted.length} caselles. Els edificis creixeran segons la demanda.`,
      );
      return;
    }
    if (!tool?.roadType) return;
    const cells = straightLine(start, end),
      valid = canPlaceRoad(map, cells, bridges.checked);
    const cost = cells.reduce(
      (total, cell) =>
        total +
        (roads.has(key(cell))
          ? 0
          : map.tiles[cell.y * map.width + cell.x] === "water"
            ? 1500
            : tool!.cost),
      0,
    );
    view.showBuildPreview({ itemId: tool.id, cells, valid, cost, radius: 0 });
    status.textContent = valid
      ? `${cells.length} caselles · ${cost.toLocaleString("ca-ES")} €`
      : "Traçat no vàlid: turó, edifici, element o aigua sense pont";
    if (!done) return;
    view.showBuildPreview(null);
    if (!valid) {
      notify(
        "No es pot construir aquí: evita el turó i els elements; activa els ponts per creuar l’aigua.",
      );
      return;
    }
    for (const cell of cells) {
      roads.set(key(cell), {
        cell: { ...cell },
        type: tool.roadType,
        bikeLane: false,
      });
      const i = cell.y * map.width + cell.x;
      map.tiles[i] =
        map.tiles[i] === "water" || map.tiles[i] === "bridge"
          ? "bridge"
          : "road";
    }
    view.paintRoads([...roads.values()]);
    simulation.roads = [...roads.values()];
    unpaintZones(simulation, cells);
    paintSimulation();
    updateHeat();
    syncCounts();
    bus.emit("roadDrawn", { roads: [...roads.values()] });
    notify(`Carrer traçat: ${cells.length} caselles.`);
  };
  const options = [
    ["move", "✋", "Moure"],
    ["carrer", "▤", "Carrer"],
    ["avinguda", "═", "Avinguda"],
    ["vianants", "⋮", "Vianants"],
    ["residential", "R", "Residencial"],
    ["commercial", "C", "Comercial"],
    ["work", "T", "Treball"],
    ["streetlight", "☀", "Fanal"],
    ["bench", "▰", "Banc"],
    ["tree", "♠", "Arbre"],
    ["terrace", "☂", "Terrassa"],
    ["bus_stop", "▣", "Parada de bus"],
  ];
  for (const [id, icon, label] of options) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.tool = id;
    button.setAttribute("aria-pressed", String(id === "move"));
    button.innerHTML = `<span aria-hidden="true">${icon}</span><span>${label}</span>`;
    button.addEventListener(
      "click",
      () => bus.emit("toolSelected", { itemId: id === "move" ? null : id }),
      { signal: abort.signal },
    );
    tools.append(button);
  }
  const unsubscribers = [
    bus.on("toolSelected", ({ itemId }) => {
      unsubscribeDrag?.();
      unsubscribeDrag = null;
      view.showBuildPreview(null);
      clearTimeout(previewTimer);
      tool = catalog.find((entry) => entry.id === itemId) ?? null;
      tools
        .querySelectorAll<HTMLButtonElement>("button")
        .forEach((button) =>
          button.setAttribute(
            "aria-pressed",
            String(button.dataset.tool === (itemId ?? "move")),
          ),
        );
      if (tool?.roadType || tool?.zoneType)
        unsubscribeDrag = view.onStraightDrag(previewTrace);
      status.textContent = tool?.zoneType
        ? "Arrossega per pintar zones fins a dues caselles d’un carrer"
        : tool?.roadType
          ? "Arrossega per traçar un carrer recte"
          : tool
            ? "Toca una casella lliure al costat d’un carrer"
            : "Arrossega per moure’t · dos dits per girar i fer zoom";
    }),
    view.onCellTap((cell) => {
      status.dataset.lastCell = key(cell);
      if (tool?.zoneType) {
        previewTrace(cell, cell, true);
        return;
      }
      if (!tool || tool.roadType) {
        status.textContent = `Casella ${cell.x}, ${cell.y}`;
        return;
      }
      const valid = canPlaceItem(
        map,
        [...roads.values()],
        items,
        cell,
        tool,
        catalog,
      );
      const cells = Array.from(
        { length: tool.size.width * tool.size.height },
        (_, i) => ({
          x: cell.x + (i % tool!.size.width),
          y: cell.y + Math.floor(i / tool!.size.width),
        }),
      );
      clearTimeout(previewTimer);
      view.showBuildPreview({
        itemId: tool.id,
        cells,
        valid,
        cost: tool.cost,
        radius: tool.radius,
      });
      previewTimer = setTimeout(() => view.showBuildPreview(null), 900);
      if (!valid) {
        notify("Cal una casella lliure al costat d’un carrer.");
        return;
      }
      const placed = {
        uid: `dev-${items.length}`,
        itemId: tool.id,
        cell: { ...cell },
      };
      items.push(placed);
      unpaintZones(simulation, cells);
      occupyItems();
      view.paintItems(items);
      paintSimulation();
      syncCounts();
      bus.emit("constructionCompleted", placed);
      notify(`${tool.name}: col·locat.`);
    }),
    view.onProtagonistTap((id) => {
      const person = initialPeople.find((entry) => entry.id === id);
      if (person) {
        view.focusCell(person.home);
        view.showSpeechBubble(
          id,
          id === "montse"
            ? "M’agrada veure la plaça viva. I poder descansar de nit."
            : "Fem lloc a les necessitats de tothom.",
        );
      }
    }),
    view.onAlertTap(() => {
      notify("A la plaça hi conviuen el descans i les ganes de trobar-se.");
      view.showSpeechBubble("montse", "Parlem de com compartim la plaça.");
    }),
    view.onIncidentTap(() =>
      notify(
        "Hi ha brutícia després del cap de setmana. Com podem cuidar aquest espai?",
      ),
    ),
  ];
  view.setProtagonists(
    initialPeople.map((person) => ({
      id: person.id,
      name: person.name,
      position: person.home,
    })),
  );
  view.showAlert("square", { x: 17, y: 23 }, "Compartim la plaça");
  view.setIncidents([
    {
      id: "sample-litter",
      type: "litter",
      cell: { x: 13, y: 24 },
      description: "Hi ha brutícia al costat de la plaça",
      responses: ["sanction", "educate", "infrastructure", "ignore"],
    },
  ]);
  view.paintZones([]);
  view.showSpeechBubble("montse", "Una plaça viva de dia, i descans a la nit.");
  view.setPeriod("mati");
  view.setDayProgress(progress);
  speedButton.addEventListener(
    "click",
    () => {
      simulation.time.speed = simulation.time.speed === 4 ? 1 : 4;
      speedButton.setAttribute(
        "aria-pressed",
        String(simulation.time.speed === 4),
      );
      status.dataset.growthSpeed = String(simulation.time.speed);
    },
    { signal: abort.signal },
  );
  dayButton.addEventListener(
    "click",
    () => {
      night = !night;
      root.classList.toggle("night", night);
      transition = {
        from: progress,
        to: night ? 0.83 : 0.35,
        start: performance.now(),
      };
      dayButton.textContent = night ? "☀ Dia" : "☾ Nit";
      dayButton.setAttribute("aria-pressed", String(night));
      status.dataset.period = night ? "nit" : "mati";
    },
    { signal: abort.signal },
  );
  heatButton.addEventListener(
    "click",
    () => {
      heatVisible = !heatVisible;
      heatButton.setAttribute("aria-pressed", String(heatVisible));
      legend.hidden = !heatVisible;
      updateHeat();
    },
    { signal: abort.signal },
  );
  qualityButton.addEventListener(
    "click",
    () => {
      lowQuality = !lowQuality;
      view.setQuality(lowQuality ? "low" : "high");
      qualityButton.textContent = lowQuality
        ? "Qualitat baixa"
        : "Qualitat alta";
      qualityButton.setAttribute("aria-pressed", String(lowQuality));
    },
    { signal: abort.signal },
  );
  const eligibleRoads = (kind: AgentKind): Road[] =>
    [...roads.values()].filter(
      (road) =>
        kind === "pedestrian" || kind === "bike" || road.type !== "vianants",
    );
  const walkers: Walker[] = Array.from({ length: 60 }, (_, index) => {
    const kind: AgentKind =
      index < 47
        ? "pedestrian"
        : index < 57
          ? "car"
          : index < 59
            ? "bike"
            : "bus";
    const list = eligibleRoads(kind),
      cell = list[Math.floor(random() * list.length)].cell;
    return {
      kind,
      from: cell,
      to: cell,
      previous: null,
      progress: 1,
      speed: kind === "pedestrian" ? 0.65 + random() * 0.5 : 1.2 + random(),
    };
  });
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let firstFrame = true;
  const animate = (now: number): void => {
    const dt = Math.min(0.06, (now - last) / 1000);
    last = now;
    const elapsed = dt * simulation.time.speed;
    gameSecondsElapsed += elapsed;
    const dayProgress =
      (gameSecondsElapsed % balance.time.daySeconds) / balance.time.daySeconds;
    simulation.time = {
      ...simulation.time,
      day: Math.floor(gameSecondsElapsed / balance.time.daySeconds),
      dayOfWeek: Math.floor(gameSecondsElapsed / balance.time.daySeconds) % 7,
      dayProgress,
      period:
        balance.time.periods[
          Math.min(
            balance.time.periods.length - 1,
            Math.floor(dayProgress * balance.time.periods.length),
          )
        ],
    };
    const growth = growthTick(
      simulation,
      terrainMap,
      elapsed,
      simulationConfig,
    );
    if (
      growth.created.length ||
      growth.densified.length ||
      growth.emptied.length ||
      growth.reoccupied.length
    ) {
      paintSimulation();
      bus.emit("buildingsChanged", { buildings: simulation.buildings });
    }
    if (transition) {
      const t = Math.min(1, (now - transition.start) / 1400),
        smooth = t * t * (3 - 2 * t);
      progress = transition.from + (transition.to - transition.from) * smooth;
      view.setDayProgress(progress);
      if (t === 1) transition = null;
    }
    if (!reduceMotion || firstFrame) {
      const snapshots: AgentSnapshot[] = walkers.map((walker, index) => {
        walker.progress += dt * walker.speed;
        if (walker.progress >= 1) {
          const candidates = eligibleRoads(walker.kind);
          if (!candidates.some((road) => key(road.cell) === key(walker.to)))
            walker.from = walker.to = candidates[0]?.cell ?? walker.from;
          const adjacent = candidates.filter(
            (road) =>
              Math.abs(road.cell.x - walker.to.x) +
                Math.abs(road.cell.y - walker.to.y) ===
              1,
          );
          const forward = adjacent.filter(
              (road) =>
                !walker.previous || key(road.cell) !== key(walker.previous),
            ),
            next = forward.length ? forward : adjacent;
          walker.previous = walker.from;
          walker.from = walker.to;
          walker.to = next.length
            ? next[Math.floor(random() * next.length)].cell
            : walker.from;
          walker.progress = 0;
        }
        return {
          id: `sample-${index}`,
          kind: walker.kind,
          groupId:
            walker.kind === "pedestrian"
              ? COLECTIVOS[index % COLECTIVOS.length]
              : null,
          position: {
            x: walker.from.x + (walker.to.x - walker.from.x) * walker.progress,
            y: walker.from.y + (walker.to.y - walker.from.y) * walker.progress,
          },
          heading: Math.atan2(
            walker.to.y - walker.from.y,
            walker.to.x - walker.from.x,
          ),
        };
      });
      view.setAgents(snapshots);
      firstFrame = false;
    }
    frames++;
    if (now - fpsStart >= 1000) {
      const measured = (frames * 1000) / (now - fpsStart);
      fps.textContent = `${measured.toFixed(1)} fps`;
      fps.dataset.value = measured.toFixed(2);
      frames = 0;
      fpsStart = now;
    }
    frame = requestAnimationFrame(animate);
  };
  frame = requestAnimationFrame(animate);
  return () => {
    cancelAnimationFrame(frame);
    clearTimeout(toastTimer);
    clearTimeout(previewTimer);
    abort.abort();
    unsubscribeDrag?.();
    unsubscribers.forEach((unsubscribe) => unsubscribe());
    demandBars.destroy();
    root.remove();
  };
}
