import { map, catalog, protagonists } from "./config";
import { ThreeView } from "./render/ThreeView";
import { createHarness } from "./dev/harness";
import "./style.css";

const stage = document.querySelector<HTMLElement>("#stage")!;
const ui = document.querySelector<HTMLElement>("#ui")!;
const view = new ThreeView();
// The temporary harness owns its copy; imported configuration remains unchanged.
const currentMap = structuredClone(map);
view.initialize(stage, currentMap);
const disposeHarness = createHarness(
  ui,
  view,
  currentMap,
  catalog,
  protagonists,
);
if (import.meta.hot)
  import.meta.hot.dispose(() => {
    disposeHarness();
    view.dispose();
  });
