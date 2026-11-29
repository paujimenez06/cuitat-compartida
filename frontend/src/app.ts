import { balance, catalog, map, mapMode, milestones, policies, realWholeCity } from './config';
import { createRealCity } from './app/realCity';
import type { BuildPreview, CatalogItem, Cell, GameState, LayerId, MapLayerId, MapMarker, Perspective, ViewAdapter, ZoneType } from './core/contracts';
import { EventBus } from './core/events';
import { Engine, festivalStatus, buildingEconomy, homeProblems, layerDifference, primaryLayer, simulateAction, summarizeScope, type BuildForecast, getEconomy, computeTargets, forecastBuild, perspectiveHeatmap, serialize, SAVE_KEY } from './engine';
import { straightLine } from './engine/grid';
import { ThreeView } from './render/ThreeView';
import { localizedMask, type MaskedHeatmap } from './render/overlays';
import { GameUI, LAYER_NAMES, money } from './ui/GameUI';
import { MandateReview } from './ui/MandateReview';
import { assessPlacement, cellKey, isUnlocked } from './app/build';
import { createCity, type City } from './app/city';
import { commitDecision, compareTargets, forecastBikeLane } from './app/decisions';
import { createMandateController } from './app/mandate';
import { connectConvivencia } from './app/convivencia';
import { connectLleida } from './lleida';
import { connectPresenter } from './presenter';
import demoSave from './demo/demo-save.json';
import { DEMO_TERRACE_CELL } from './demo/buildDemoSave';
import { GROUP_LABELS } from './ui/labels';
import { computeDemand, levelUpNeeds, createBusLine, paintZones, planZonePaint, removeBusLine, unpaintZones, zoneCellsAlongRoad } from './sim';
import { applyDemolish, demolishCells, demolishTarget, describeDemolish, forecastDemolish, type DemolishTarget } from './app/demolish';
import { createCityFixture } from './app/fixtures';
import { AFTER_MARKERS_MS, COIN_EVERY_MS, afterMarkers, coinMarkers, dailySummary, daySnapshot } from './app/feedback';
import { Celebration } from './ui/notify/Celebration';
import { reducedMotion } from './ui/settings/a11y';
import { jamCells, lightColour } from './sim/roads';
import { UiRefresh } from './app/uiRefresh';
import { FpsMeter, type DrawInfo } from './dev/fps';
import { trackMissions } from './app/missions';
import { installGameShortcuts } from './app/shortcuts';
import { localWalkPoints, walkRequest, walkRoute, walker } from './app/walk';
import { walk as aiWalk } from './ai';

export interface GameSession { engine: Engine; bus: EventBus; view: ViewAdapter; city: City; dispose(): void }

/** Composition root. All numeric changes use existing engine/simulation APIs. */
export function startGame(): GameSession {
  const stage = document.querySelector<HTMLElement>('#stage')!;
  const overlay = document.querySelector<HTMLElement>('#ui')!;
  const baseMap = structuredClone(map);
  const bus = new EventBus();
  const engine = new Engine(baseMap, undefined, bus);
  const params = new URLSearchParams(location.search);
  const fixture = import.meta.env.DEV && params.get('fixture') === 'city';
  const fixtureSize = Number(params.get('n')) || 60;
  // ?demo: the jury demo always starts from the same Ciutat petita save (GDD 16) and never touches the player's save.
  const demo = new URLSearchParams(location.search).has('demo');
  // ?presenta / ?tutorial: like the jury demo, every presentation starts from the same city and never loads a save.
  const presenting = params.has('presenta') || params.has('tutorial');
  // ?nova: a brand-new game from the starting village; the next autosave replaces the old one.
  const fresh = params.has('nova');
  if (fixture) engine.loadGame({ getItem: () => serialize(createCityFixture(baseMap, fixtureSize)), setItem: () => {} });
  if (demo) engine.loadGame({ getItem: () => JSON.stringify(demoSave), setItem: () => {} });
  // ?lleida: the team's private demo on la Lleida real, with the whole real city (or the village with ?lleida=poble).
  if (realWholeCity && !fixture) engine.loadGame({ getItem: () => serialize(createRealCity(baseMap)), setItem: () => {} });
  const initialSave = serialize(engine.state);
  const storageKey = (key: string) => fixture ? `${key}:fixture-city` : demo ? `${key}:demo` : presenting ? `${key}:presenta`
    : mapMode === 'real' ? `${key}:lleida-real${realWholeCity ? '-ciutat' : ''}` : key;
  const storage = {
    getItem: (key: string) => window.localStorage.getItem(storageKey(key)),
    setItem: (key: string, value: string) => window.localStorage.setItem(storageKey(key), value),
  };
  let loadNotice = fixture ? `Escena de prova: ${fixtureSize} edificis. La partida habitual es conserva.`
    : demo ? 'Partida de demostració: Lleida, Ciutat petita.'
    : mapMode === 'real' ? (realWholeCity ? 'Demo: la Lleida real, amb tots els carrers i edificis.' : 'Demo: la Lleida real, des del poble.') : '';
  try {
    if (!demo && !presenting && !fresh && storage.getItem(SAVE_KEY) !== null) loadNotice = engine.loadGame(storage)
      ? 'Continuem la partida desada.' : 'No s’ha pogut llegir la partida. Comencem de nou.';
  } catch {
    engine.loadGame({ getItem: () => initialSave, setItem: () => {} });
    loadNotice = 'No s’ha pogut carregar la partida. Comencem de nou.';
  }
  const threeView = new ThreeView(); const view: ViewAdapter = threeView;
  view.initialize(stage, baseMap);
  let tool: CatalogItem | null = null, special: string | null = null;
  let pending: { item: CatalogItem | null; cells: Cell[] } | null = null;
  let pendingPreview: BuildPreview | null = null;
  let offDrag: (() => void) | null = null;
  let layer: MapLayerId | null = null, perspective: Perspective | null = null;
  let qualityLow = false, frame = 0, last = performance.now(), lastSavedDay = engine.state.time.day;
  let dirty = true, allDirty = true, roadsDirty = true, itemsDirty = true, buildingsDirty = true, zonesDirty = true;
  let frames = 0, fpsStart = last;
  const listeners: Array<() => void> = [], stops: Cell[] = [];
  if (mapMode === 'real') {
    // Private demo only: a way back to the 3D model of the real city (lleida.html, dev server).
    const link = document.createElement('a');
    link.href = './lleida.html';
    link.textContent = '🗺️ Maqueta 3D';
    link.setAttribute('style', 'position:fixed;left:12px;bottom:12px;z-index:30;padding:7px 11px;border-radius:9px;background:rgba(20,28,38,.82);color:#fff;font:600 12px/1 Inter,system-ui,sans-serif;text-decoration:none');
    document.body.append(link);
    listeners.push(() => link.remove());
  }
  const abort = new AbortController();
  const modal = new MandateReview();
  let ui: GameUI;
  // Task 033: the HUD refreshes once per real second; player actions call updateUI() for an immediate refresh.
  const uiRefresh = new UiRefresh(() => {
    ui.update(engine.state, engine.getEconomy(), engine.targets.needsByProtagonist,
      (engine.state.time.day + engine.state.time.dayProgress) * balance.time.daySeconds, computeDemand(engine.state));
  }, import.meta.env.DEV && Number(params.get('uims')) || 1000); // ?uims=150 reproduces the old rate for measuring
  const updateUI = (): void => uiRefresh.now();
  // Task 033: ?fps shows a dev counter (fps, p5, draw calls, logic ms). Draw calls read the renderer of ThreeView
  // without changing render/ (requested in COORDINACION as a public getter).
  const fpsMeter = import.meta.env.DEV && params.has('fps') ? new FpsMeter(
    () => {
      // Prefer ThreeView.renderInfo() (requested to Codex-028); fall back to the private renderer until it lands.
      const probe = view as unknown as { renderInfo?: () => DrawInfo; renderer?: { info: { render: DrawInfo } } };
      return probe.renderInfo?.() ?? probe.renderer?.info.render ?? null;
    },
    () => { const stats = uiRefresh.takeStats(); return { uiCalls: stats.calls, uiMs: stats.ms, agents: city.agents.length, buildings: engine.state.buildings.length }; },
  ) : null;
  // Task 015: undo the last decision (whole-state snapshot, only within the same part of the day).
  let undoSnapshot: { state: string; label: string } | null = null;
  const decide = <T,>(action: () => T, prediction?: Parameters<typeof commitDecision>[2]): T => {
    const before = serialize(engine.state);
    const count = engine.state.decisions.length;
    const result = commitDecision(engine, action, prediction);
    if (engine.state.decisions.length > count) {
      undoSnapshot = { state: before, label: engine.state.decisions.at(-1)!.summary };
      ui.setUndo(undoSnapshot.label);
      showAfterMarkers();
    }
    return result;
  };
  // Task 030 (H14): the ▲▼ of the decision being confirmed stay 3 s over the homes and neighbours.
  let lastForecast: MapMarker[] = [];
  let afterTimer: ReturnType<typeof setTimeout> | undefined;
  const showAfterMarkers = (): void => {
    const markers = afterMarkers(lastForecast);
    if (!markers.length) return;
    clearTimeout(afterTimer); view.setMarkers('after', markers);
    afterTimer = setTimeout(() => view.setMarkers('after', []), AFTER_MARKERS_MS);
  };
  const clearUndo = (): void => { if (undoSnapshot) { undoSnapshot = null; ui.setUndo(null); } };
  // Task 014: the scope of the decision being previewed (difference map + ▲▼ over homes and neighbours).
  let scopeHeat: MaskedHeatmap | null = null;
  let autoLayer = false;
  // Only explicit rail selections enable a full-city layer. Automatic tool layers stay local.
  listeners.push(bus.on('layerSelected', () => { autoLayer = false; scopeHeat = null; dirty = true; }),
    bus.on('perspectiveSelected', () => { autoLayer = false; scopeHeat = null; dirty = true; }));
  let lastProblems = 0;
  /** Task 014: an icon over the unhappiest homes with their main reason (refreshed every few seconds, hidden while building). */
  const refreshProblems = (now: number): void => {
    if (now - lastProblems < 3000) return;
    lastProblems = now;
    if (tool || special || pending) { view.setMarkers('problems', []); view.setMarkers('jams', []); return; }
    // Task 037: 🚗 over the most jammed streets (traffic above the street's capacity).
    view.setMarkers('jams', jamCells(city.traffic, engine.state.roads).map(({ cell, load }) => ({
      id: `jam-${cell.x}-${cell.y}`, cell, text: '🚗', tone: 'problem' as const,
      title: `Embús: el carrer va al ${Math.round(load * 100)} % de la seva capacitat. Una avinguda, un semàfor o el bus ho poden alleujar.` })));
    const problems = homeProblems(baseMap, engine.state, engine.config, { onlyBelow: 50, limit: 25 });
    view.setMarkers('problems', problems.filter(entry => entry.causes.length).map(entry => ({
      id: entry.building.uid, cell: entry.building.cell, text: entry.causes[0].icon, tone: 'problem' as const,
      title: `Per què no estan contents? ${entry.causes.map(cause => cause.text).join(' · ')}` })));
  };
  const clearScope = (): void => {
    if (scopeHeat) { scopeHeat = null; dirty = true; ui.setLegend(!autoLayer && layer ? LAYER_NAMES[layer] : null, layer === 'noise' || layer === 'traffic'); }
    view.setMarkers('forecast', []); lastForecast = [];
    lastProblems = 0;
  };
  const showScope = (prediction: BuildForecast, after: GameState | null, scopeLayer: LayerId | null): string => {
    const homes = prediction.buildings ?? {};
    const byUid = new Map(engine.state.buildings.map(building => [building.uid, building]));
    const markers: MapMarker[] = Object.entries(homes).filter(([, delta]) => Math.abs(delta) >= 0.5)
      .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 40)
      .flatMap(([uid, delta]) => {
        const building = byUid.get(uid);
        return building ? [{ id: uid, cell: building.cell, text: `${delta > 0 ? '▲' : '▼'}${Math.max(1, Math.round(Math.abs(delta)))}`, tone: delta > 0 ? 'up' as const : 'down' as const }] : [];
      });
    for (const person of engine.state.protagonists) {
      const delta = prediction.byProtagonist[person.id] ?? 0;
      if (Math.abs(delta) >= 1) markers.push({ id: `p-${person.id}`, cell: person.home, text: `${person.name} ${delta > 0 ? '▲' : '▼'}`,
        tone: delta > 0 ? 'up' : 'down', title: `${person.name}: ${delta > 0 ? '+' : ''}${delta.toFixed(1)}` });
    }
    view.setMarkers('problems', []);
    view.setMarkers('forecast', markers); lastForecast = markers;
    if (after && scopeLayer && autoLayer) {
      // Show the moment of the day when this layer changes the most (a terrace at night, not in the morning).
      let values: number[] = [], strongest = -1;
      for (const period of engine.config.balance.time.periods) {
        const diff = layerDifference(baseMap, engine.state, after, scopeLayer, period, engine.config);
        const total = diff.reduce((sum, value) => sum + Math.abs(value), 0);
        if (total > strongest) { strongest = total; values = diff; }
      }
      const centers = (pendingPreview?.cells ?? []).map(cell => ({
        x: cell.x + ((tool?.size.width ?? 1) - 1) / 2,
        y: cell.y + ((tool?.size.height ?? 1) - 1) / 2,
      }));
      scopeHeat = { layer: scopeLayer, perspective: null, diverging: true, width: baseMap.width, height: baseMap.height, values,
        mask: localizedMask(baseMap.width, baseMap.height, centers, tool?.radius ?? 0) };
      ui.setLegend(`Canvi · ${LAYER_NAMES[scopeLayer]}`);
      dirty = true;
    }
    const summary = summarizeScope(homes, 0.5);
    return summary.homes ? ` · Afecta ${summary.homes} cases: ${summary.better} ▲ · ${summary.worse} ▼` : ' · No canvia cap casa';
  };
  const cancel = (): void => {
    clearScope();
    view.setMarkers('walk', []); view.setMarkers('blocked', []);
    engine.resume('decision');
    stops.length = 0;
    bus.emit('toolSelected', { itemId: null });
    ui.closePanels();
  };
  const save = (silent = false): void => {
    try { engine.saveGame(storage); lastSavedDay = engine.state.time.day; if (!silent) ui.notify('Partida desada.'); }
    catch { ui.warn('No s’ha pogut desar la partida en aquest navegador.'); }
  };
  const names = () => Object.fromEntries(engine.state.protagonists.map(person => [person.id, person.name]));
  const showPlacement = (item: CatalogItem | null, line: Cell[], final: boolean): void => {
    // Zones (task 012): dragging along a street selects both of its sidewalks.
    const cells = !item || item.zoneType ? zoneCellsAlongRoad(engine.state, line) : line;
    ui.root.dataset.selection = JSON.stringify(cells);
    let preview: BuildPreview, reason: string | null = null, blocked: Cell | null = null;
    if (!item || item.zoneType) {
      if (item && !isUnlocked(item.unlockMilestone, engine.state.milestone)) reason = 'Aquesta zona encara no està desbloquejada.';
      const plan = item?.zoneType ? planZonePaint(engine.state, baseMap, cells, item.zoneType, engine.config) : null;
      const built = new Set(engine.state.buildings.map(building => cellKey(building.cell)));
      const selected = plan ? plan.zones.map(zone => zone.cell)
        : engine.state.zones.filter(zone => cells.some(cell => cellKey(cell) === cellKey(zone.cell)) && !built.has(cellKey(zone.cell))).map(zone => zone.cell);
      reason ??= !selected.length ? 'No hi ha caselles disponibles al costat d’un carrer.'
        : plan && !plan.affordable ? 'No hi ha prou diners.' : null;
      preview = { itemId: item?.id ?? 'residential', cells: selected.length ? selected : cells, valid: !reason, cost: plan?.cost ?? 0, radius: 0 };
    } else {
      const assessment = assessPlacement(baseMap, engine.state, item, cells, catalog);
      preview = assessment.preview; reason = assessment.reason;
      // Task 037: a street stops before an obstacle; mark the obstacle with ⛔.
      if (assessment.cells) { line = assessment.cells; cells.splice(0, cells.length, ...assessment.cells); }
      blocked = assessment.blocked ?? null;
    }
    view.showBuildPreview(preview);
    view.setMarkers('blocked', blocked ? [{ id: 'blocked', cell: blocked, text: '⛔', tone: 'problem', title: 'Aquí no es pot construir' }] : []);
    ui.setToolHint(`${item?.name ?? 'Treure zona'} · ${preview.cells.length} caselles · ${money(preview.cost)}${reason ? ' · ' + reason : blocked ? ' · S’atura davant d’un obstacle' : ''}`);
    if (!final) return;
    // Task 037: say clearly why an action is not possible (⛔ notice), and when a street was shortened.
    if (reason) ui.warn(reason);
    else if (blocked) ui.notify('El carrer s’atura davant d’un obstacle (edifici, element o turó).');
    pending = { item, cells: line }; pendingPreview = preview;
    const action = item && !item.zoneType && !item.bikeLane ? (item.roadType ? { kind: 'drawRoad' as const, itemId: item.id, cells }
      : { kind: 'placeItem' as const, itemId: item.id, cell: cells[0] }) : null;
    const prediction = item && !item.zoneType ? item.bikeLane ? forecastBikeLane(engine, cells)
      : forecastBuild(baseMap, engine.state, action!)
      : compareTargets(engine.targets, engine.targets);
    let after: GameState | null = action ? simulateAction(engine.state, action, engine.config) : null;
    if (item?.bikeLane) {
      after = structuredClone(engine.state);
      const keys = new Set(cells.map(cellKey));
      for (const road of after.roads) if (keys.has(cellKey(road.cell)) && road.type !== 'vianants') road.bikeLane = true;
    }
    const scope = showScope(prediction, after, primaryLayer(item));
    ui.showDecision({ title: item?.name ?? 'Treure zona', detail: `${preview.cells.length} caselles · ${money(preview.cost)}${scope}`,
      reason, forecast: { ...prediction, valid: preview.valid, protagonistNames: names() }, confirm: confirmBuild });
    engine.pause('decision');
  };
  const confirmBuild = (): void => {
    if (!pending) return;
    const { item, cells: line } = pending;
    const cells = !item || item.zoneType ? zoneCellsAlongRoad(engine.state, line) : line;
    if (!item || item.zoneType) {
      if (item && !isUnlocked(item.unlockMilestone, engine.state.milestone)) return;
      const changed = decide(() => item?.zoneType
        ? paintZones(engine.state, baseMap, cells, item.zoneType, engine.config) : unpaintZones(engine.state, cells));
      if (!changed.length) { showPlacement(item, cells, true); return; }
      bus.emit('zonePainted', { zones: engine.state.zones });
      engine.refreshHappiness();
      ui.notify(item ? `Zona pintada · ${changed.length} caselles` : `Zona retirada · ${changed.length} caselles`);
    } else {
      const assessment = assessPlacement(baseMap, engine.state, item, cells, catalog);
      if (assessment.reason) { showPlacement(item, cells, true); return; }
      const built = assessment.cells ?? cells; // Task 037: never build through an obstacle
      if (item.bikeLane) {
        const prediction = forecastBikeLane(engine, cells);
        if (!decide(() => engine.addBikeLane(cells), prediction)) { ui.warn('No s’ha pogut afegir el carril bici.'); return; }
        ui.notify(`Carril bici afegit · ${money(assessment.preview.cost)}`);
      } else if (item.roadType) {
        if (!decide(() => engine.buyRoad(item.id, built, assessment.bridgeCells), { kind: 'drawRoad', itemId: item.id, cells: built })) {
          ui.warn(engine.state.money < assessment.preview.cost ? 'No hi ha prou diners per a aquest carrer.' : 'No s’ha pogut construir el carrer.'); return;
        }
        unpaintZones(engine.state, built); zonesDirty = true;
        ui.notify(`Carrer construït · ${money(assessment.preview.cost)}`);
      } else if (item.placement === 'sidewalk') {
        const spots = assessment.spots;
        const bought = decide(() => spots.filter(spot => engine.buyItem(item.id, spot.cell, spot.side)).length,
          { kind: 'placeItem', itemId: item.id, cell: spots[0].cell });
        if (!bought) return;
        ui.notify(`${item.name} ${bought > 1 ? `×${bought} ` : ''}a la vorera · ${money(item.cost * bought)}`);
      } else bus.emit('constructionRequested', { itemId: item.id, cell: cells[0] });
    }
    cancel(); updateUI();
  };
  let demolition: DemolishTarget | null = null;
  const showDemolish = (cells: Cell[], final: boolean): void => {
    demolition = demolishTarget(engine, cells);
    if (!demolition) {
      view.showBuildPreview(null);
      ui.setToolHint('Enderrocar · Aquí no hi ha res a enderrocar');
      if (final) ui.warn('Aquí no hi ha res a enderrocar.');
      return;
    }
    const text = describeDemolish(demolition, catalog, engine.state);
    // Red preview: valid=false paints the cells in red; the decision itself stays confirmable.
    view.showBuildPreview({ itemId: 'demolish', cells: demolishCells(demolition), valid: false, cost: 0, radius: 0 });
    ui.setToolHint(`${text.title} · ${text.detail}${text.warning ? ' · ' + text.warning : ''}`);
    if (!final) return;
    const target = demolition;
    const demolishForecast = forecastDemolish(engine, target);
    const demolishScope = showScope(demolishForecast, null, null);
    ui.showDecision({ title: text.title, detail: `${text.warning ? `${text.detail} · ⚠️ ${text.warning}` : text.detail}${demolishScope}`, reason: null,
      forecast: { ...demolishForecast, valid: true, protagonistNames: names() },
      confirm: () => {
        if (!decide(() => applyDemolish(engine, target))) { ui.warn('No s’ha pogut enderrocar.'); return; }
        city.invalidate(); dirty = true;
        ui.notify(target.kind === 'roads' && target.plan.buildingsWithoutAccess.length
          ? `Carrer enderrocat · ${target.plan.buildingsWithoutAccess.length} cases sense accés` : 'Enderrocat.', { priority: target.kind === 'roads' && target.plan.buildingsWithoutAccess.length ? 'conflict' : 'info' });
        cancel(); updateUI();
      } });
    engine.pause('decision');
  };
  const addStop = (cell: Cell): void => {
    const road = engine.state.roads.find(road => cellKey(road.cell) === cellKey(cell) && road.type !== 'vianants');
    const placed = engine.state.items.some(item => item.itemId === 'bus_stop' && cellKey(item.cell) === cellKey(cell));
    const candidate = road?.cell ?? (placed ? engine.state.roads.find(road => road.type !== 'vianants' && Math.abs(road.cell.x-cell.x)+Math.abs(road.cell.y-cell.y) === 1)?.cell : undefined);
    if (!candidate) { ui.warn('Tria un carrer o una parada accessible al bus.'); return; }
    if (stops.some(stop => cellKey(stop) === cellKey(candidate))) { ui.warn('Aquesta parada ja és a la línia.'); return; }
    stops.push({ ...candidate });
    ui.showBusEditor(stops);
    view.showBuildPreview({ itemId: 'bus_stop', cells: stops, valid: true, cost: 0, radius: 0 });
  };
  ui = new GameUI(overlay, bus, catalog, policies, {
    speed: speed => { engine.setSpeed(speed); updateUI(); }, save: () => save(), cancel,
    quality: () => { qualityLow = !qualityLow; view.setQuality(qualityLow ? 'low' : 'high'); ui.setQuality(qualityLow); },
    reset: () => {
      cancel(); modal.destroy(); mandate.dispose();
      bus.emit('layerSelected', null); bus.emit('perspectiveSelected', null);
      engine.loadGame({ getItem: () => initialSave, setItem: () => {} });
      mandate = makeMandate(); lastSavedDay = engine.state.time.day; save(true); updateUI();
    },
    mandate: () => mandate.launch(), addBusStop: addStop,
    undo: () => {
      if (!undoSnapshot) return;
      const { state, label } = undoSnapshot;
      cancel();
      engine.loadGame({ getItem: () => state, setItem: () => {} });
      clearUndo(); city.invalidate(); allDirty = true; dirty = true; updateUI();
      ui.notify(`Desfet: ${label}`);
    },
    walk: () => {
      const person = walker(engine);
      if (!person) return;
      cancel();
      const route = walkRoute(engine, person);
      if (route.length < 3) { ui.warn('Cal una mica més de carrer per fer una marxa.'); return; }
      view.showBuildPreview({ itemId: 'walk', cells: route, valid: true, cost: 0, radius: 0 });
      view.focusCell(route[Math.floor(route.length / 2)]);
      engine.pause('decision');
      const request = walkRequest(engine, person, route);
      ui.notify(`${person.name} fa el seu camí de tornada a casa…`);
      void aiWalk(request).then(result => {
        const points = result.points.length ? result.points : localWalkPoints(request);
        view.setMarkers('walk', points.map((point, i) => ({ id: `w${i}`, cell: point.cell, text: point.feeling === 'unsafe' ? '⚠️' : '✅',
          tone: point.feeling === 'unsafe' ? 'down' as const : 'up' as const, title: point.reason })));
        ui.showWalk(person.name, result.summary, points, id => catalog.find(item => item.id === id)?.name ?? id);
        bus.emit('walkCompleted', { protagonistId: person.id });
      });
    },
    propose: (itemId: string, cell: Cell) => {
      const item = catalog.find(entry => entry.id === itemId);
      if (!item) return;
      cancel();
      bus.emit('toolSelected', { itemId });
      view.focusCell(cell);
      showPlacement(item, [cell], true);
    },
    previewTaxes: (taxes: Record<ZoneType, number>) => {
      const copy = { ...engine.state, taxes };
      return { incomePerMinute: getEconomy(copy, engine.config, { busLineCount: engine.state.busLines.length }).net * 60,
        demand: computeDemand(copy, engine.config.balance.land.taxes) };
    },
    buyPreparation: (id: string) => {
      const preparation = decide(() => engine.buyPreparation(id));
      if (!preparation) { ui.warn('No es pot contractar ara.'); return; }
      dirty = true; updateUI(); ui.notify(`${preparation.name} contractat · ${money(preparation.cost)}`);
    },
    skipToFestival: () => {
      cancel();
      if (!engine.skipToFestival()) { ui.warn('No hi ha cap festa per avançar.'); return; }
      city.invalidate(); allDirty = true; dirty = true; updateUI();
      if (!festivalStatus(engine.state, engine.config).active) ui.notify('S’ha aturat per un conflicte obert: resol-lo i torna a avançar.', { priority: 'conflict' });
    },
    setTaxes: (taxes: Record<ZoneType, number>) => { engine.setTaxes(taxes); updateUI(); ui.notify('Impostos actualitzats.'); }, decisionClosed: () => engine.resume('decision'),
    createBus: () => {
      const busStop = catalog.find(item => item.id === 'bus_stop')!;
      if (!isUnlocked(busStop.unlockMilestone, engine.state.milestone)) { ui.warn('Les línies de bus es desbloquegen a Vila.'); return; }
      const line = decide(() => createBusLine(engine.state, stops));
      if (!line) { ui.warn('No hi ha un camí complet entre les parades.'); return; }
      bus.emit('busLineCreated', { lineId: line.id });
      engine.refreshHappiness(); city.invalidate(); dirty = true;
      cancel(); updateUI(); ui.notify(`${line.name} creada.`);
    },
    removeBus: id => {
      if (!decide(() => removeBusLine(engine.state, id))) return;
      engine.refreshHappiness(); city.invalidate(); dirty = true; updateUI(); ui.showBusEditor(stops);
    },
    policy: id => {
      const policy = policies.find(policy => policy.id === id);
      if (!policy || !isUnlocked(policy.unlockMilestone, engine.state.milestone)) { ui.warn('Aquesta política encara no està desbloquejada.'); return; }
      const active = engine.state.activePolicies.some(policy => policy.id === id);
      const before = computeTargets(baseMap, engine.state);
      const copy = structuredClone(engine.state); copy.activePolicies = copy.activePolicies.filter(policy => policy.id !== id);
      const prediction = active ? compareTargets(before, computeTargets(baseMap, copy)) : forecastBuild(baseMap, engine.state, { kind: 'activatePolicy', id });
      ui.showDecision({ title: policy.name, detail: active ? 'Desactivar a tota la ciutat' : `${money(policy.costPerMinute-policy.incomePerMinute)}/min · Tota la ciutat`,
        reason: prediction.valid ? null : 'No hi ha prou diners.', forecast: { ...prediction, protagonistNames: names() }, confirm: () => {
          const result = active ? decide(() => engine.deactivatePolicy(id))
            : decide(() => engine.activatePolicy(id), { kind: 'activatePolicy', id });
          if (!result) { ui.warn('No es pot canviar aquesta política.'); return; }
          cancel(); updateUI(); ui.notify(active ? 'Política desactivada.' : 'Política activada.');
        } });
      engine.pause('decision');
    },
  });
  // Traffic is game information, not decoration: it only stops when the player asks for it in Ajustos →
  // Reduir moviment. The system "reduce motion" setting alone (common on Windows) froze the whole city.
  const city = createCity(engine, view, () => { dirty = true; }, () => document.documentElement.hasAttribute('data-a11y-motion'));
  const celebration = new Celebration(overlay);
  let dayStart = daySnapshot(engine.state);
  listeners.push(bus.on('gameLoaded', () => { dayStart = daySnapshot(engine.state); }));
  // Task 030: a few shops show "+€" while time runs (not in pause, not with reduced motion).
  const coinTimer = setInterval(() => {
    if (!engine.state.time.speed || document.hidden || reducedMotion()) return; // Task 029: also Ajustos -> Reduir moviment
    view.setMarkers('coins', coinMarkers(engine.state.buildings, Math.random));
    setTimeout(() => view.setMarkers('coins', []), 1600);
  }, COIN_EVERY_MS);
  listeners.push(() => { clearInterval(coinTimer); clearTimeout(afterTimer); });
  listeners.push(() => celebration.clear());
  listeners.push(bus.on('milestoneReached', ({ milestone }) => {
    const reached = milestones.find(entry => entry.id === milestone);
    ui.notify(`🎉 La ciutat ja és ${reached?.name ?? milestone}! Nous elements i nous veïns.`, { priority: 'reward' });
    celebration.show(reached?.name ?? milestone, 'Nous elements i nous veïns'); // Task 030
    allDirty = true; dirty = true; updateUI();
  }));
  const convivencia = connectConvivencia(engine, {
    overlay, view, notify: text => ui.notify(text, { priority: text.startsWith('Nou conflicte:') || text.startsWith('📣') ? 'conflict' : 'info' }),
    openSheet: (title, kind, fill) => ui.openCustomSheet(title, kind, fill),
    closeSheet: () => ui.closePanels(),
    setPanelProvider: (kind, fill) => ui.setPanelProvider(kind, fill),
    changed: () => { dirty = true; },
  });
  // Seasons, fog, newspaper, Lo Marraco, Aplec del Caragol, sound traffic lights and the secret ending.
  const lleida = connectLleida({
    engine, overlay, view, scene: threeView,
    notify: (text, priority = 'info') => ui.notify(text, { priority }),
    openSheet: (title, kind, fill) => ui.openCustomSheet(title, kind, fill),
    closeSheet: () => ui.closePanels(),
    changed: () => { dirty = true; updateUI(); },
  });
  listeners.push(bus.on('gameLoaded', () => lleida.reset()));
  // Presentation mode: ?presenta (panel + keys), ?tutorial (opens the tutorial); always on in the private ?lleida demo.
  if (mapMode === 'real' || params.has('presenta') || params.has('tutorial')) {
    const presenter = connectPresenter({
      engine, overlay, view, lleida: lleida.demo,
      notify: (text, priority = 'info') => ui.notify(text, { priority }),
      changed: () => { dirty = true; updateUI(); },
    }, { open: params.has('presenta'), tutorial: params.has('tutorial') });
    listeners.push(() => presenter.dispose());
  }
  const makeMandate = () => createMandateController(engine, (review, close) => {
    cancel();
    const data = { review, chronicle: null, protagonistNames: names(), onContinue: () => { close(); save(true); updateUI(); } };
    modal.update(data);
    modal.mount(overlay); updateUI();
    // The three-voice chronicle arrives later (AI or local fallback).
    void convivencia.chronicle().then(chronicle => { if (chronicle && mandate.isOpen) modal.update({ ...data, chronicle }); });
  });
  let mandate = makeMandate();
  const refreshHeat = (): void => {
    if (scopeHeat) view.setHeatmap(scopeHeat);
    else if (autoLayer) view.setHeatmap(null); // No target cell yet: never tint the whole map for a tool.
    else if (perspective) view.setHeatmap(perspectiveHeatmap(baseMap, engine.state, perspective));
    else if (layer === 'landValue' || layer === 'wealth') {
      const grid = layer === 'landValue' ? engine.landValue() : engine.wealthGrid();
      view.setHeatmap({ layer, perspective: null, values: Array.from(grid.values), width: grid.width, height: grid.height });
    } else if (layer) {
      const grid = engine.computeLayers(engine.state.time.period, { traffic: city.traffic });
      view.setHeatmap({ layer, perspective: null, values: Array.from(grid[layer]), width: grid.width, height: grid.height });
    } else view.setHeatmap(null);
  };
  listeners.push(bus.on('toolSelected', ({ itemId }) => {
    engine.resume('decision'); offDrag?.(); offDrag = null;
    tool = catalog.find(item => item.id === itemId) ?? null;
    // Task 016: while a service tool is chosen, show the area already covered by the same service.
    view.showServiceRadii(tool && tool.radius > 0 && !tool.roadType && !tool.zoneType && tool.placement !== 'sidewalk'
      ? engine.state.items.filter(placed => placed.itemId === tool!.id).map(placed => ({
        center: { x: placed.cell.x + (tool!.size.width - 1) / 2, y: placed.cell.y + (tool!.size.height - 1) / 2 }, radius: tool!.radius }))
      : []);
    clearScope();
    // Task 014: choosing a tool opens the layer it changes the most (and closes it again afterwards).
    const toolLayer = primaryLayer(tool);
    if (toolLayer && !perspective && (autoLayer || !layer)) { layer = toolLayer; autoLayer = true; ui.setLegend(null); }
    else if (!toolLayer && autoLayer) { layer = null; autoLayer = false; ui.setLegend(null); }
    special = itemId === 'bus_line' || itemId === 'unpaint_zone' || itemId === 'demolish' ? itemId : null;
    demolition = null;
    pending = null; pendingPreview = null; view.showBuildPreview(null); stops.length = 0;
    if (special === 'bus_line') { updateUI(); ui.showBusEditor(stops); return; }
    if (special === 'demolish') {
      offDrag = view.onStraightDrag((start, end, done) => showDemolish(straightLine(start, end), done));
    } else if (tool?.roadType || tool?.zoneType || tool?.bikeLane || tool?.placement === 'sidewalk' || special === 'unpaint_zone') {
      offDrag = view.onStraightDrag((start, end, done) => showPlacement(tool, straightLine(start, end), done));
    }
  }));
  listeners.push(bus.on('constructionRequested', ({ itemId, cell }) => {
    const item = catalog.find(item => item.id === itemId);
    if (!item) return;
    const placement = assessPlacement(baseMap, engine.state, item, [cell], catalog);
    if (placement.reason) { ui.warn(placement.reason); return; }
    if (decide(() => engine.buyItem(itemId, cell), { kind: 'placeItem', itemId, cell })) ui.notify(`${item.name} construït · ${money(item.cost)}`);
  }));
  const handleTap = (cell: Cell): void => {
    ui.root.dataset.lastCell = cellKey(cell);
    if (special === 'bus_line') { addStop(cell); return; }
    if (special === 'demolish') { showDemolish([cell], true); return; }
    if (tool && !tool.roadType || special === 'unpaint_zone') {
      if (pending && pending.item?.id === tool?.id && cellKey(pending.cells[0]) === cellKey(cell)) confirmBuild();
      else showPlacement(tool, [cell], true);
    } else if (!tool) {
      const building = engine.state.buildings.find(building => cellKey(building.cell) === cellKey(cell));
      if (building) {
        const land = engine.landValue();
        const economy = buildingEconomy(building, land, engine.state, engine.config);
        ui.showBuilding(building, { landValue: economy.landValue, rentEuros: economy.rentEuros, incomeEuros: economy.incomeEuros,
          wealth: building.zone === 'residential' ? economy.wealth : null, canPay: economy.canPay,
          needs: levelUpNeeds(building, baseMap, engine.state, engine.config, land).map(need => need.text),
          causes: building.zone === 'residential' ? (homeProblems(baseMap, { ...engine.state, buildings: [building] }, engine.config, { land })[0]?.causes ?? [])
            .map(cause => `${cause.icon} ${cause.text}`) : [] });
      }
    }
  };
  listeners.push(view.onCellTap(handleTap));
  // Task 027: a touch hold shows what is under the finger, even with a tool selected.
  listeners.push(threeView.onCellLongPress(cell => { if (tool || special || pending) cancel(); handleTap(cell); }));
  // Task 027: Espai, 1/2/3, Esc, Ctrl/Cmd+Z, L (camera keys live in render/cameraKeys.ts).
  listeners.push(installGameShortcuts(window, ui, () => engine.state.time.speed, cancel));
  listeners.push(view.onProtagonistTap(id => { cancel(); ui.showProtagonist(id); bus.emit('protagonistOpened', { protagonistId: id }); updateUI(); }));
  // Task 015: tutorial missions (not in the jury demo).
  const missions = trackMissions(engine, completed => {
    if (completed) { ui.notify(`✓ Missió feta: ${completed.title} · +${money(completed.reward)}`, { priority: 'reward' }); updateUI(); }
    ui.setMission(demo ? null : missions.current());
  });
  ui.setMission(demo ? null : missions.current());
  listeners.push(() => missions.dispose());
  const markChanged = () => { dirty = true; };
  listeners.push(bus.on('roadDrawn', () => { roadsDirty = true; markChanged(); }),
    bus.on('constructionCompleted', () => { itemsDirty = true; markChanged(); }),
    bus.on('constructionRemoved', () => { itemsDirty = true; markChanged(); }),
    bus.on('zonePainted', () => { zonesDirty = true; markChanged(); }),
    bus.on('roadRemoved', () => { roadsDirty = itemsDirty = buildingsDirty = zonesDirty = true; markChanged(); }),
    bus.on('buildingRemoved', () => { buildingsDirty = zonesDirty = true; markChanged(); }),
    bus.on('buildingsChanged', () => { buildingsDirty = zonesDirty = true; markChanged(); }),
    bus.on('policyActivated', markChanged), bus.on('policyDeactivated', markChanged), bus.on('reactionsReceived', markChanged),
    bus.on('gameLoaded', () => { allDirty = true; markChanged(); }),
    bus.on('taxesChanged', markChanged),
    bus.on('householdsDisplaced', ({ households }) => ui.notify(`${households} llars han hagut de marxar perquè no podien pagar el lloguer.`, { priority: 'conflict' })),
    bus.on('periodChanged', ({ current }) => {
      view.setPeriod(current); markChanged(); clearUndo();
      // Task 019: announce festivals and refresh the streets (more people) when one starts or ends.
      if (current === 'mati') {
        // Task 030 (D8): "Com ho estic fent?" — one line, no score.
        ui.notify(dailySummary(dayStart, daySnapshot(engine.state)));
        dayStart = daySnapshot(engine.state);
        const status = festivalStatus(engine.state, engine.config);
        if (status.active && status.activeDay === 1) { ui.notify(`🎉 Comença ${status.active.name}!`); city.invalidate(); }
        else if (!status.active && status.next && status.daysUntil === engine.config.balance.calendar.preparationDays) ui.notify(`🎉 ${status.next.name} d’aquí a ${status.daysUntil} dies: ja pots preparar-la.`);
        else if (!status.active) city.invalidate();
      }
    }),
    bus.on('timeTick', () => { if (engine.state.time.day > lastSavedDay) { lastSavedDay = engine.state.time.day; save(true); } }),
    bus.on('layerSelected', value => { layer = value; if (value) perspective = null; ui.setLegend(value ? LAYER_NAMES[value] : null, value === 'noise' || value === 'traffic'); markChanged(); }),
    bus.on('perspectiveSelected', value => {
      perspective = value; if (value) layer = null;
      const label = value?.kind === 'protagonist' ? engine.state.protagonists.find(person => person.id === value.id)?.name : value?.kind === 'colectivo' ? GROUP_LABELS[value.id] : null;
      ui.setLegend(value ? `Mirada · ${label ?? ''}` : null); markChanged();
    }));
  const repaint = (): void => {
    if (allDirty || roadsDirty) view.paintRoads(engine.state.roads);
    if (allDirty || itemsDirty) view.paintItems(engine.state.items);
    if (allDirty || buildingsDirty) view.paintBuildings(engine.state.buildings);
    if (allDirty || zonesDirty) {
      const built = new Set(engine.state.buildings.map(building => cellKey(building.cell)));
      view.paintZones(engine.state.zones.filter(zone => !built.has(cellKey(zone.cell))));
    }
    if (allDirty) view.setProtagonists(engine.state.protagonists.map(person => ({ id: person.id, name: person.name, position: person.home })));
    allDirty = roadsDirty = itemsDirty = buildingsDirty = zonesDirty = false;
    if (dirty) { refreshHeat(); dirty = false; }
  };
  updateUI(); view.setPeriod(engine.state.time.period); repaint(); mandate.check();
  // Task 037: traffic light colours follow game time; the view is told only when a phase changes.
  let lightSignature = '';
  const refreshLights = (): void => {
    const lights = engine.state.items.filter(item => item.itemId.startsWith('semafor'));
    if (!lights.length) { if (lightSignature) { lightSignature = ''; threeView.setTrafficLights([]); } return; }
    const seconds = (engine.state.time.day + engine.state.time.dayProgress) * engine.config.balance.time.daySeconds;
    const states = lights.map(item => ({ cell: item.cell, ns: lightColour(item.cell, 'ns', seconds), ew: lightColour(item.cell, 'ew', seconds) }));
    const signature = states.map(state => `${state.cell.x},${state.cell.y}:${state.ns}${state.ew}`).join('|');
    if (signature !== lightSignature) { lightSignature = signature; threeView.setTrafficLights(states); }
  };
  const animate = (now: number): void => {
    const logicStart = performance.now();
    engine.advance(Math.min(Math.max(0, (now-last)/1000), 0.25)); last = now;
    view.setDayProgress((engine.state.time.dayProgress+0.3)%1); repaint(); refreshProblems(now); refreshLights(); lleida.frame();
    uiRefresh.tick(now);
    fpsMeter?.frame(now, { logicMs: performance.now() - logicStart });
    frames++;
    if (now-fpsStart >= 1000) {
      ui.root.dataset.fps = (frames*1000/(now-fpsStart)).toFixed(1); fpsStart = now; frames = 0;
      ui.root.dataset.buildingCount = String(engine.state.buildings.length);
      ui.root.dataset.agentCount = String(city.agents.length);
      ui.root.dataset.agentKinds = [...new Set(city.agents.map(agent => agent.kind))].join(',');
      ui.root.dataset.trafficRevision = String(city.recalculations);
    }
    frame = requestAnimationFrame(animate);
  };
  frame = requestAnimationFrame(animate);
  stage.addEventListener('lostpointercapture', () => { if (pending && pendingPreview) view.showBuildPreview(pendingPreview); }, { signal: abort.signal });
  const pointers = new Set<number>();
  stage.addEventListener('pointerdown', event => { pointers.add(event.pointerId); if (pointers.size > 1) cancel(); }, { signal: abort.signal });
  for (const event of ['pointerup', 'pointercancel'] as const) stage.addEventListener(event, e => pointers.delete(e.pointerId), { signal: abort.signal });
  document.addEventListener('visibilitychange', () => { last = performance.now(); }, { signal: abort.signal });
  window.addEventListener('pagehide', () => save(true), { signal: abort.signal });
  if (demo) {
    // Presenter shortcuts for the jury demo (GDD 16). They run the same game actions as the
    // normal controls (preview ▲▼ + Confirmar), so nothing is faked; they only avoid aiming live.
    const panel = document.createElement('nav');
    panel.className = 'demo-panel';
    panel.setAttribute('aria-label', 'Guió de la demostració');
    const step = (label: string, run: () => void): void => {
      const button = document.createElement('button');
      button.type = 'button'; button.textContent = label;
      button.addEventListener('click', run);
      panel.append(button);
    };
    step('1 · Terrassa a la plaça', () => {
      const terrace = catalog.find(item => item.id === 'terrace')!;
      bus.emit('toolSelected', { itemId: terrace.id });
      view.focusCell(DEMO_TERRACE_CELL);
      showPlacement(terrace, [DEMO_TERRACE_CELL], true);
    });
    step('2 · Avançar fins a la nit', () => bus.emit('skipToPeriod', 'nit'));
    step('3 · 🎉 Avançar fins a la festa', () => { ui.actions.skipToFestival?.(); });
    step('4 · Balanç del mandat', () => mandate.launch());
    overlay.append(panel);
  }
  if (loadNotice) ui.notify(loadNotice);
  return { engine, bus, view, city, dispose: () => {
    cancelAnimationFrame(frame); fpsMeter?.dispose(); abort.abort(); offDrag?.(); listeners.forEach(off => off());
    mandate.dispose(); modal.destroy(); convivencia.dispose(); lleida.dispose(); city.dispose(); ui.destroy(); engine.dispose(); view.dispose();
  } };
}
