import type { CivicIncident, IncidentResponse } from "../core/contracts";
import { Component, element, renderContent } from "./common";
import { GROUP_LABELS } from "./labels";
import {
  EDUCATION_COST,
  INCIDENT_ICONS,
  RESPONSE_GROUP_EFFECTS,
} from "../civic/constants";
import type { IncidentActionResult } from "../civic/incidents";
import "../civic/cards.css";

export interface IncidentCardData {
  incident: CivicIncident;
  infrastructureCost?: number;
  resolved?: boolean;
  pending?: boolean;
  error?: string;
}
export class IncidentCard extends Component<IncidentCardData> {
  constructor(
    private readonly respond?: (
      id: string,
      response: IncidentResponse,
    ) => IncidentActionResult | Promise<IncidentActionResult>,
  ) {
    super();
  }
  private async choose(response: IncidentResponse): Promise<void> {
    if (!this.data || !this.respond) return;
    const result = await this.respond(this.data.incident.id, response);
    if (this.data)
      this.update({
        ...this.data,
        resolved: result.resolved,
        pending: result.pending,
        error: result.ok ? undefined : result.reason,
      });
  }
  protected render(data: IncidentCardData): void {
    if (!this.root) return;
    this.root.classList.add("civic-card");
    const content: HTMLElement[] = [
      element("span", "civic-eyebrow", "ESPAI COMPARTIT"),
      element(
        "h2",
        "cc-heading",
        `${INCIDENT_ICONS[data.incident.type]} Incidència cívica`,
      ),
      element("p", "civic-description", data.incident.description),
    ];
    if (data.resolved)
      content.push(
        element(
          "p",
          "civic-result",
          "La incidència s’ha atès. Continuem cuidant aquest espai.",
        ),
      );
    else {
      if (data.pending)
        content.push(
          element(
            "p",
            "civic-result",
            "L’acció educativa està en marxa; necessita una franja de joc.",
          ),
        );
      const names = {
        sanction: "Sancionar",
        educate: `Educar · ${EDUCATION_COST} €`,
        infrastructure: `Infraestructura${data.infrastructureCost !== undefined ? ` · ${data.infrastructureCost} €` : ""}`,
        ignore: "Ignorar",
      };
      const options = element("div", "civic-actions");
      for (const response of data.incident.responses) {
        const button = element("button", "civic-button");
        button.type = "button";
        button.disabled =
          !this.respond || Boolean(data.pending && response === "educate");
        button.append(element("strong", "", names[response]));
        const effects = Object.entries(RESPONSE_GROUP_EFFECTS[response]).map(
          ([id, delta]) =>
            `${delta! >= 0 ? "▲" : "▼"} ${GROUP_LABELS[id as keyof typeof GROUP_LABELS]} ${delta! >= 0 ? "+" : ""}${delta}`,
        );
        button.append(element("small", "civic-meta", effects.join(" · ")));
        button.addEventListener("click", () => {
          void this.choose(response);
        });
        options.append(button);
      }
      content.push(options);
    }
    if (data.error) {
      const error = element("p", "civic-error", data.error);
      error.setAttribute("role", "status");
      content.push(error);
    }
    renderContent(this.root, ...content);
  }
}
