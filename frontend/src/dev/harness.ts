import type {
  CatalogItem,
  Cell,
  GameState,
  Heatmap,
  MapData,
  Protagonist,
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
import { createTrafficSimulation, createBusLine, removeBusLine, type TrafficGrid } from '../sim';
import { createAgentSimulation, type AgentSimulation } from '../citizens';
import { computeLayers } from '../engine/layers';
import { computeTargets } from '../engine/satisfaction';
import { applyHappiness, computeIndicators, recordHappinessDay } from '../engine/happiness';
import { buildMandateReview } from '../engine/mandate';
import { MandateReview } from '../ui/MandateReview';

const key = (cell: Cell): string => `${cell.x},${cell.y}`;

/** Disposable integration driver: growth, routed traffic, visible samples and mandate review. */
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
      <div class="view-actions" role="toolbar" aria-label="Vista del mapa"><button type="button" data-action="growth-speed" aria-pressed="false">×4</button><button type="button" data-action="day" aria-pressed="false">☾ Nit</button><button type="button" data-action="heat" aria-pressed="false">◉ Soroll</button><button type="button" data-action="traffic" aria-pressed="false">Trànsit</button><button type="button" data-action="mandate">Balanç del mandat</button><button type="button" data-action="quality" aria-pressed="false">Qualitat alta</button></div></header>
    <aside class="growth-stats" style="position:absolute;left:16px;top:85px;display:flex;align-items:center;gap:12px;background:#fbf8edf2;border:1px solid #d8d4c2;border-radius:10px;padding:5px 12px;color:#35524b;pointer-events:auto"><div style="font-size:11px"><strong data-stat="population" aria-label="Població" style="font-size:22px;font-variant-numeric:tabular-nums">50</strong> habitants<br><span data-stat="buildings">21</span> edificis</div><div data-stat="demand"></div></aside>
    <div class="map-status"><span class="status-dot"></span><span data-stat="status">Arrossega per moure’t · roda per apropar · botó dret per girar</span><output data-stat="fps" aria-label="Rendiment">— fps</output></div>
    <div class="heat-legend" hidden><span>Menys soroll</span><i></i><span>Més soroll</span></div><div class="toast" role="status" aria-live="polite"></div>
    <nav class="tools" role="toolbar" aria-label="Eines de construcció"></nav><label class="bridge-toggle"><input type="checkbox" data-action="bridges"> Permetre ponts</label>
    <section class="bus-builder" hidden aria-label="Crear una línia de bus"><h2>Línia de bus</h2><p>Toca carrers o parades en ordre.</p><label>Parada <select aria-label="Parada de bus disponible"></select></label><button type="button" data-action="add-stop">Afegir parada</button><ol data-stat="stops"></ol><div><button type="button" data-action="create-line">Crear línia</button><button type="button" data-action="cancel-line">Cancel·lar</button></div><p data-stat="lines"></p><button type="button" data-action="remove-line">Retirar darrera línia</button></section>
    <section class="bus-builder bike-builder" hidden aria-label="Afegir carril bici"><h2>Carril bici</h2><p>Arrossega sobre un carrer o tria els extrems.</p><label>Inici <select aria-label="Inici del carril bici"></select></label><br><label>Final <select aria-label="Final del carril bici"></select></label><br><button type="button" data-action="add-bike">Afegir carril</button></section>
    <style>
      .harness .topbar{top:8px;left:12px;right:12px;gap:10px}.harness .identity{padding:7px 10px;white-space:nowrap}.harness .identity h1{font-size:18px}.harness .identity p{display:none}.harness .city-mark{font-size:24px}.harness .view-actions{overflow-x:auto;white-space:nowrap;max-width:calc(100% - 215px)}.harness .view-actions button{font-size:11px;padding:7px 9px;flex-shrink:0}.harness .growth-stats{top:64px!important;left:12px!important}.harness .tools{bottom:22px}.harness .tools button{min-width:66px;padding:7px 8px;font-size:10px}.harness .heat-legend{top:67px;right:12px}.bus-builder{position:absolute;right:12px;top:110px;width:252px;max-height:calc(100% - 212px);overflow:auto;padding:13px;background:#fffdf2f5;border:1px solid #cbd5c4;border-radius:12px;pointer-events:auto;font-size:11px;box-shadow:0 5px 25px #294f3522}.bus-builder h2{font-size:15px;margin:0 0 4px}.bus-builder p{margin:5px 0 9px}.bus-builder select{max-width:160px;font-size:11px}.bus-builder button{font-size:11px;min-height:30px;border:1px solid #b8c9b6;border-radius:6px;background:#f5f5e7;color:#33523e;padding:4px 8px;margin:3px 2px 0 0}.bus-builder ol{margin:8px 0;padding-left:22px}.bus-builder [data-action=create-line]{background:#365c46;color:white}
    </style>`;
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
    trafficVisible = false,
    lowQuality = false;
  let toastTimer: ReturnType<typeof setTimeout> | undefined,
    previewTimer: ReturnType<typeof setTimeout> | undefined;
  let frame = 0,
    last = performance.now(),
    fpsStart = last,
    frames = 0,
    progress = 0.35;
  let transition: { from: number; to: number; start: number } | null = null;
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
  const trafficSimulation = createTrafficSimulation(terrainMap);
  let traffic: TrafficGrid | null = null, agents: AgentSimulation | null = null, lastAgentTime = 0;
  let busEditing = false, reviewOpen = false;
  const selectedStops: Cell[] = [];
  const review = new MandateReview();
  const builder = root.querySelector<HTMLElement>('[aria-label="Crear una línia de bus"]')!;
  const bikeBuilder = root.querySelector<HTMLElement>('.bike-builder')!;
  const stopSelect = root.querySelector<HTMLSelectElement>('[aria-label="Parada de bus disponible"]')!;
  const lineLabel = root.querySelector<HTMLElement>('[data-stat="lines"]')!;
  const trafficButton = root.querySelector<HTMLButtonElement>('[data-action="traffic"]')!;
  const updateHeat = (): void => {
    if ((!heatVisible && !trafficVisible) || !traffic) { view.setHeatmap(null); return; }
    const layers = computeLayers(terrainMap, simulation, simulation.time.period, undefined, { traffic });
    const heatmap: Heatmap = { layer: trafficVisible ? 'traffic' : 'noise', perspective: null,
      values: Array.from(trafficVisible ? layers.traffic : layers.noise), width: map.width, height: map.height };
    view.setHeatmap(heatmap);
  };
  const refreshTraffic = (): void => {
    const next = trafficSimulation.update(simulation);
    if (next === traffic) return;
    traffic = next;
    agents = createAgentSimulation(simulation, traffic);
    agents.update(gameSecondsElapsed);
    lastAgentTime = gameSecondsElapsed;
    const targets = computeTargets(terrainMap, simulation);
    applyHappiness(simulation, targets, 0, undefined, true);
    simulation.indicators = computeIndicators(terrainMap, simulation, undefined, { busLineCount: simulation.busLines.length });
    const layers = computeLayers(terrainMap, simulation, simulation.time.period, undefined, { traffic });
    const homes = simulation.buildings.filter(building => building.residents > 0);
    const population = homes.reduce((sum, home) => sum + home.residents, 0);
    simulation.indicators.noise = population ? homes.reduce((sum, home) => sum + home.residents * layers.noise[home.cell.y * map.width + home.cell.x], 0) / population : 0;
    simulation.indicators.mobility = Math.max(0, 100 - traffic.stats.averageTripSeconds * 2);
    lineLabel.textContent = `${simulation.busLines.length} línies · ${traffic.stats.modePercent.bus.toFixed(0)} % de viatges en bus`;
    status.dataset.trafficRevision = String(trafficSimulation.recalculations);
    status.dataset.tripModes = JSON.stringify(traffic.stats.modeTrips);
    status.dataset.busLines = String(simulation.busLines.length);
    status.dataset.averageTripSeconds = traffic.stats.averageTripSeconds.toFixed(2);
    updateHeat();
  };
  const recordAction = (kind: string, summary: string, before: GameState['happiness']['byGroup']): void => {
    refreshTraffic();
    simulation.decisions.push({ id: `harness-${simulation.decisions.length}`, day: simulation.time.day, kind, summary,
      impacts: COLECTIVOS.flatMap(id => {
        const delta = simulation.happiness.byGroup[id] - before[id];
        return Math.abs(delta) > 0.001 ? [{ target: { kind: 'colectivo' as const, id }, delta, memory: null }] : [];
      }) });
  };
  const updateStops = (): void => {
    const list = root.querySelector<HTMLOListElement>('[data-stat="stops"]')!;
    list.replaceChildren(...selectedStops.map((stop, index) => {
      const row = document.createElement('li'); row.textContent = `Parada ${index + 1} · ${stop.x}, ${stop.y}`; return row;
    }));
    root.querySelector<HTMLButtonElement>('[data-action="create-line"]')!.disabled = selectedStops.length < 2;
    view.showBuildPreview(selectedStops.length ? { itemId: 'bus_stop', cells: selectedStops, valid: true, cost: 0, radius: 0 } : null);
  };
  const addStop = (cell: Cell): void => {
    const road = roads.get(key(cell));
    const placed = items.find(item => item.itemId === 'bus_stop' && key(item.cell) === key(cell));
    const stop = road && road.type !== 'vianants' ? road.cell : placed ? trafficSimulation.network.entrances(cell, 'bus')[0] : undefined;
    if (!stop) { notify('Tria una parada al costat d’un carrer per on pugui passar el bus.'); return; }
    if (selectedStops.some(existing => key(existing) === key(stop))) { notify('Aquesta parada ja és a la línia.'); return; }
    selectedStops.push({ ...stop }); updateStops();
  };
  const fillRoadSelect = (select: HTMLSelectElement): void => {
    select.replaceChildren();
    for (const road of [...roads.values()].sort((a,b) => a.cell.y - b.cell.y || a.cell.x - b.cell.x)) {
      const option = document.createElement('option'); option.value = key(road.cell); option.textContent = `Carrer ${road.cell.x}, ${road.cell.y}`; select.append(option);
    }
  };
  const openBikeBuilder = (): void => {
    for (const select of bikeBuilder.querySelectorAll<HTMLSelectElement>('select')) fillRoadSelect(select);
    bikeBuilder.hidden = false;
  };
  root.querySelector<HTMLButtonElement>('[data-action="add-bike"]')!.addEventListener('click', () => {
    const [start, end] = Array.from(bikeBuilder.querySelectorAll<HTMLSelectElement>('select')).map(select => {
      const [x,y] = select.value.split(',').map(Number); return { x, y };
    });
    previewTrace(start, end, true);
  }, { signal: abort.signal });
  const openBuilder = (): void => {
    selectedStops.length = 0; stopSelect.replaceChildren();
    for (const road of [...roads.values()].filter(road => road.type !== 'vianants').sort((a,b) => a.cell.y - b.cell.y || a.cell.x - b.cell.x)) {
      const option = document.createElement('option'); option.value = key(road.cell); option.textContent = `Carrer ${road.cell.x}, ${road.cell.y}`; stopSelect.append(option);
    }
    busEditing = true; builder.hidden = false; updateStops();
  };
  const closeBuilder = (): void => { busEditing = false; builder.hidden = true; view.showBuildPreview(null); };
  root.querySelector<HTMLButtonElement>('[data-action="add-stop"]')!.addEventListener('click', () => {
    const [x, y] = stopSelect.value.split(',').map(Number); addStop({ x, y });
  }, { signal: abort.signal });
  root.querySelector<HTMLButtonElement>('[data-action="create-line"]')!.addEventListener('click', () => {
    const line = createBusLine(simulation, selectedStops, trafficSimulation.network);
    if (!line) { notify('No hi ha un camí complet entre aquestes parades.'); return; }
    refreshTraffic(); closeBuilder(); notify(`${line.name} creada amb ${line.stops.length} parades.`);
  }, { signal: abort.signal });
  root.querySelector<HTMLButtonElement>('[data-action="cancel-line"]')!.addEventListener('click', closeBuilder, { signal: abort.signal });
  root.querySelector<HTMLButtonElement>('[data-action="remove-line"]')!.addEventListener('click', () => {
    const line = simulation.busLines.at(-1); if (!line) return;
    removeBusLine(simulation, line.id); refreshTraffic(); notify('Línia retirada.');
  }, { signal: abort.signal });
  trafficButton.addEventListener('click', () => {
    trafficVisible = !trafficVisible; heatVisible = false;
    heatButton.setAttribute('aria-pressed', 'false'); trafficButton.setAttribute('aria-pressed', String(trafficVisible));
    legend.hidden = !trafficVisible;
    legend.querySelectorAll('span').forEach((node, i) => { node.textContent = i ? 'Més trànsit' : 'Menys trànsit'; });
    updateHeat();
  }, { signal: abort.signal });
  root.querySelector<HTMLButtonElement>('[data-action="mandate"]')!.addEventListener('click', () => {
    closeBuilder(); bikeBuilder.hidden = true; reviewOpen = true; refreshTraffic();
    const savedSpeed = simulation.time.speed; simulation.time.speed = 0;
    review.update({ review: buildMandateReview(simulation, Math.max(0, simulation.time.day - 6), simulation.time.day), chronicle: null,
      protagonistNames: Object.fromEntries(initialPeople.map(person => [person.id, person.name])),
      onContinue: () => { simulation.time.speed = savedSpeed; reviewOpen = false; } });
    review.mount(ui);
  }, { signal: abort.signal });
  const previewTrace = (start: Cell, end: Cell, done: boolean): void => {
    if (done) status.dataset.lastCell = key(end);
    if (tool?.bikeLane) {
      const cells = straightLine(start, end), valid = cells.every(cell => roads.has(key(cell)));
      view.showBuildPreview({ itemId: tool.id, cells, valid, cost: tool.cost * cells.length, radius: 0 });
      if (!done) return;
      view.showBuildPreview(null);
      if (!valid) { notify('El carril bici s’afegeix sobre un carrer existent.'); return; }
      const before = { ...simulation.happiness.byGroup };
      for (const cell of cells) roads.get(key(cell))!.bikeLane = true;
      simulation.roads = [...roads.values()]; view.paintRoads(simulation.roads);
      recordAction('buyBikeLane', `Carril bici en ${cells.length} caselles`, before); bikeBuilder.hidden = true; notify('Carril bici afegit.'); return;
    }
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
    const before = { ...simulation.happiness.byGroup };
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
    recordAction("buyRoad", `Construcció: ${tool.name}`, before);
    syncCounts();
    bus.emit("roadDrawn", { roads: [...roads.values()] });
    notify(`Carrer traçat: ${cells.length} caselles.`);
  };
  const options = [
    ["move", "✋", "Moure"],
    ["carrer", "▤", "Carrer"],
    ["avinguda", "═", "Avinguda"],
    ["vianants", "⋮", "Vianants"],
    ["bike_lane", "↔", "Carril bici"],
    ["bus_line", "▣", "Línia de bus"],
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
      closeBuilder(); bikeBuilder.hidden = true;
      tool = catalog.find((entry) => entry.id === itemId) ?? null;
      if (itemId === "bus_line") openBuilder();
      if (itemId === "bike_lane") openBikeBuilder();
      tools
        .querySelectorAll<HTMLButtonElement>("button")
        .forEach((button) =>
          button.setAttribute(
            "aria-pressed",
            String(button.dataset.tool === (itemId ?? "move")),
          ),
        );
      if (tool?.roadType || tool?.zoneType || tool?.bikeLane)
        unsubscribeDrag = view.onStraightDrag(previewTrace);
      status.textContent = tool?.bikeLane ? "Arrossega sobre un carrer per afegir un carril bici" : tool?.zoneType
        ? "Arrossega per pintar zones fins a dues caselles d’un carrer"
        : tool?.roadType
          ? "Arrossega per traçar un carrer recte"
          : tool
            ? "Toca una casella lliure al costat d’un carrer"
            : "Arrossega per moure’t · dos dits per girar i fer zoom";
    }),
    view.onCellTap((cell) => {
      status.dataset.lastCell = key(cell);
      if (busEditing) { addStop(cell); return; }
      if (tool?.bikeLane) { previewTrace(cell, cell, true); return; }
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
      const before = { ...simulation.happiness.byGroup };
      items.push(placed);
      unpaintZones(simulation, cells);
      occupyItems();
      view.paintItems(items);
      paintSimulation();
      syncCounts();
      recordAction("buyItem", `Construcció: ${tool.name}`, before);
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
      const target = night ? 0.5 : 0;
      const current = (gameSecondsElapsed / balance.time.daySeconds) % 1;
      let delta = target - current; if (delta <= 0) delta += 1;
      gameSecondsElapsed += delta * balance.time.daySeconds;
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
      heatVisible = !heatVisible; trafficVisible = false;
      trafficButton.setAttribute('aria-pressed', 'false');
      legend.querySelectorAll('span').forEach((node, i) => { node.textContent = i ? 'Més soroll' : 'Menys soroll'; });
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
  refreshTraffic(); recordHappinessDay(simulation);
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let firstFrame = true;
  const animate = (now: number): void => {
    // The first RAF timestamp can precede initialization within the same browser frame.
    const dt = Math.max(0, Math.min(0.06, (now - last) / 1000));
    last = now;
    const elapsed = reviewOpen ? 0 : dt * simulation.time.speed;
    gameSecondsElapsed += elapsed;
    const previousPeriod = simulation.time.period;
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
    if (previousPeriod !== simulation.time.period) {
      night = simulation.time.period === 'nit' || simulation.time.period === 'matinada';
      transition = { from: progress, to: { mati: 0.35, tarda: 0.55, nit: 0.83, matinada: 0.05 }[simulation.time.period], start: now };
      dayButton.textContent = night ? '☀ Dia' : '☾ Nit';
      dayButton.setAttribute('aria-pressed', String(night));
      status.dataset.period = simulation.time.period;
    }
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
    refreshTraffic(); recordHappinessDay(simulation);
    if (transition) {
      const t = Math.min(1, (now - transition.start) / 1400),
        smooth = t * t * (3 - 2 * t);
      progress = transition.from + (transition.to - transition.from) * smooth;
      view.setDayProgress(progress);
      if (t === 1) transition = null;
    }
    if (!reduceMotion || firstFrame) {
      agents?.update(Math.max(0, gameSecondsElapsed - lastAgentTime));
      lastAgentTime = gameSecondsElapsed;
      const snapshots = agents?.snapshot() ?? [];
      view.setAgents(snapshots);
      status.dataset.agentKinds = snapshots.map(agent => agent.kind).filter((kind, index, all) => all.indexOf(kind) === index).join(',');
      status.dataset.agentCount = String(snapshots.length);
      status.dataset.agentSample = JSON.stringify(snapshots.slice(0, 4));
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
    review.destroy();
    root.remove();
  };
}
