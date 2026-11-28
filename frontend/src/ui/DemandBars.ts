import type { ZoneType } from "../core/contracts";
import "./DemandBars.css";

/** Small self-contained DOM widget; no global styles or game state ownership. */
export class DemandBars {
  private root: HTMLElement | null = null;
  private readonly bars = new Map<
    ZoneType,
    { meter: HTMLElement; fill: HTMLElement; value: HTMLElement }
  >();
  private demand: Record<ZoneType, number> = {
    residential: 50,
    commercial: 50,
    work: 50,
  };

  mount(container: HTMLElement): void {
    this.destroy();
    const root = document.createElement("div");
    root.className = "demand-bars";
    root.setAttribute("aria-label", "Demanda de zones");
    Object.assign(root.style, {
      display: "flex",
      gap: "10px",
      alignItems: "end",
      padding: "4px 8px",
    });
    for (const [type, letter, label, color] of [
      ["residential", "R", "Residencial", "#6eac70"],
      ["commercial", "C", "Comercial", "#669ec7"],
      ["work", "T", "Treball", "#d7b54f"],
    ] as const) {
      const column = document.createElement("div");
      Object.assign(column.style, {
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "3px",
        fontSize: "10px",
      });
      const meter = document.createElement("div");
      meter.setAttribute("role", "meter");
      meter.setAttribute("aria-label", label);
      meter.setAttribute("aria-valuemin", "0");
      meter.setAttribute("aria-valuemax", "100");
      meter.dataset.zone = type;
      Object.assign(meter.style, {
        position: "relative",
        width: "9px",
        height: "35px",
        borderRadius: "3px",
        background: "#d9dfce",
        overflow: "hidden",
      });
      const fill = document.createElement("div");
      Object.assign(fill.style, {
        position: "absolute",
        bottom: "0",
        left: "0",
        right: "0",
        background: color,
      });
      const midpoint = document.createElement("div");
      Object.assign(midpoint.style, {
        position: "absolute",
        top: "50%",
        left: "0",
        right: "0",
        height: "1px",
        background: "#3d524b70",
      });
      const text = document.createElement("span");
      text.textContent = letter;
      meter.append(fill, midpoint);
      const value = document.createElement("span");
      value.className = "demand-value";
      value.setAttribute("aria-hidden", "true");
      column.append(meter, text, value);
      root.append(column);
      this.bars.set(type, { meter, fill, value });
    }
    container.append(root);
    this.root = root;
    this.update(this.demand);
  }
  update(demand: Record<ZoneType, number>): void {
    this.demand = { ...demand };
    const labels = {
      residential: "Residencial",
      commercial: "Comercial",
      work: "Treball",
    };
    for (const [type, elements] of this.bars) {
      const value = Math.max(
        0,
        Math.min(100, Number.isFinite(demand[type]) ? demand[type] : 0),
      );
      elements.meter.setAttribute("aria-valuenow", value.toFixed(1));
      elements.meter.title = `${labels[type]}: ${value.toFixed(0)} %`;
      elements.fill.style.height = `${value}%`;
      elements.value.textContent = `${Math.round(value)}%`;
    }
  }
  destroy(): void {
    this.root?.remove();
    this.root = null;
    this.bars.clear();
  }
}
