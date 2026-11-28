import { map, scriptedConflicts } from "../config";
import { Engine } from "../engine";
import { EventBus } from "../core/events";
import type { Resolution } from "../core/contracts";
import { ConflictCard } from "../ui/ConflictCard";
import { IncidentCard } from "../ui/IncidentCard";
import { PetitionCard } from "../ui/PetitionCard";
import { element } from "../ui/common";
import { createConvivencia } from "./index";
import { INCIDENT_INFRASTRUCTURE } from "./constants";
import "./cards.css";

const style = document.createElement("style");
style.textContent = `body{margin:0;background:#e8eddc;color:#2d4436;font-family:Inter,system-ui,sans-serif}#civic-preview{max-width:1300px;margin:auto;padding:28px 24px}.preview-header{display:flex;gap:16px;align-items:center;justify-content:space-between;margin-bottom:24px}.preview-header h1{font:500 32px Georgia,serif;margin:3px 0}.preview-header p{font-size:13px;color:#687b61;margin:5px 0}.preview-tools{display:flex;gap:8px;flex-wrap:wrap}.preview-grid{display:grid;grid-template-columns:1.2fr 1fr 1fr;gap:18px;align-items:start}.preview-status{background:#fffdf1;border:1px solid #d5dec9;padding:12px 16px;border-radius:10px;margin:16px 0;font-size:12px;line-height:1.7;white-space:pre-wrap}.preview-status strong{font-variant-numeric:tabular-nums}@media(max-width:950px){.preview-grid{grid-template-columns:1fr}.preview-header{align-items:start}.preview-header h1{font-size:25px}#civic-preview{padding:16px}.civic-card{max-width:none}}`;
document.head.append(style);
const root = document.querySelector<HTMLElement>("#civic-preview")!;
const header = element("header", "preview-header");
const heading = element("div");
heading.append(
  element("span", "civic-eyebrow", "CIUTAT COMPARTIDA"),
  element("h1", "", "Conviure és decidir"),
  element(
    "p",
    "",
    "Prova mesures, escolta les veus i observa qui hi guanya i qui hi perd.",
  ),
);
const tools = element("div", "preview-tools");
const openButton = element(
  "button",
  "civic-button",
  "Obrir un conflicte de prova",
);
openButton.type = "button";
const advanceButton = element("button", "civic-button", "Avançar una franja");
advanceButton.type = "button";
tools.append(openButton, advanceButton);
header.append(heading, tools);
const status = element("div", "preview-status");
status.setAttribute("role", "status");
status.setAttribute("aria-live", "polite");
const grid = element("div", "preview-grid"),
  conflictContainer = element("div"),
  incidentContainer = element("div"),
  petitionContainer = element("div");
grid.append(conflictContainer, incidentContainer, petitionContainer);
root.append(header, status, grid);
const bus = new EventBus(),
  engine = new Engine(map, undefined, bus);
const services = createConvivencia(engine, bus);
let lastResolution: Resolution | null = null,
  sequence = 0;
const conflictCard = new ConflictCard((id, choice) =>
  services.director.resolve(id, choice),
);
conflictCard.mount(conflictContainer);
const incidentCard = new IncidentCard((id, response) =>
  services.incidents.respond(id, response),
);
incidentCard.mount(incidentContainer);
const petitionCard = new PetitionCard((id, action) =>
  services.petitions.respond(id, action),
);
petitionCard.mount(petitionContainer);
function updateStatus(): void {
  const modifiers =
    Object.entries(engine.state.groupModifiers)
      .map(
        ([id, value]) =>
          `${id}: ${value! >= 0 ? "+" : ""}${Number(value!.toFixed(2))}`,
      )
      .join(" · ") || "Sense modificadors";
  status.textContent = `Conflictes actius: ${engine.state.activeConflicts.length} · Incidències: ${engine.state.incidents.length} · Carrers bloquejats: ${services.petitions.blockedCells().length}\n${modifiers}${lastResolution ? `\nÚltima mesura: ${lastResolution.summary}` : ""}`;
  status.dataset.activeConflicts = String(engine.state.activeConflicts.length);
  status.dataset.appliedImpacts = String(lastResolution?.impacts.length ?? 0);
}
const off = [
  bus.on("conflictOpened", (conflict) => {
    lastResolution = null;
    conflictCard.update({ conflict, protagonists: engine.state.protagonists });
    updateStatus();
  }),
  bus.on("conflictResolved", ({ resolution }) => {
    lastResolution = resolution;
    updateStatus();
  }),
  bus.on("happinessUpdated", updateStatus),
  bus.on("protestStarted", updateStatus),
  bus.on("incidentResolved", ({ incidentId }) => {
    if (incidentId === incident.id)
      incidentCard.update({ incident, resolved: true });
    updateStatus();
  }),
];
function openExample(): void {
  const sample = structuredClone(scriptedConflicts[0]);
  sample.id = `preview-noise:${++sequence}`;
  sample.cell = {
    ...engine.state.protagonists.find((p) => p.id === "montse")!.home,
  };
  services.director.open(sample);
  updateStatus();
}
openButton.addEventListener("click", openExample);
advanceButton.addEventListener("click", () => {
  // A preview-only explicit advance keeps delayed civic rules inspectable without app.ts.
  const seconds =
    engine.config.balance.time.daySeconds /
    engine.config.balance.time.periods.length;
  services.incidents.tick(seconds);
  services.petitions.tick(seconds);
  services.director.tick(seconds);
  updateStatus();
});
const incident = services.incidents.recordOccurrence("litter", {
  x: 17,
  y: 22,
})!;
incidentCard.update({
  incident,
  infrastructureCost: engine.config.catalog.find(
    (item) => item.id === INCIDENT_INFRASTRUCTURE[incident.type],
  )?.cost,
});
const petition = services.petitions.openPetition("gent_gran");
petitionCard.update({ petition });
openExample();
if (import.meta.hot)
  import.meta.hot.dispose(() => {
    off.forEach((unsubscribe) => unsubscribe());
    services.dispose();
    engine.dispose();
    conflictCard.destroy();
    incidentCard.destroy();
    petitionCard.destroy();
    root.replaceChildren();
    style.remove();
  });
