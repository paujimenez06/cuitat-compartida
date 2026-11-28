import type { AiProvenance, Conflict, Protagonist, Resolution } from "../core/contracts";
import { aiFooter } from "./ai/AiBadge";
import { Component, element, renderContent } from "./common";
import { GROUP_LABELS } from "./labels";
import type { ConflictChoice } from "../ai/director";
import "../civic/cards.css";

export interface ConflictCardData {
  conflict: Conflict;
  protagonists?: readonly Protagonist[];
  resolution?: Resolution | null;
  busy?: boolean;
  error?: string | null;
  /** Task 031: who wrote the conflict (✦ IA / ⚙ Text local) and "Per què?". */
  provenance?: AiProvenance | null;
}
export class ConflictCard extends Component<ConflictCardData> {
  private draft = "";
  private conflictId = "";
  constructor(
    private readonly resolve?: (
      id: string,
      choice: ConflictChoice,
    ) => Promise<Resolution | null>,
  ) {
    super();
  }
  private async choose(choice: ConflictChoice): Promise<void> {
    if (!this.data || this.data.busy || !this.resolve) return;
    const conflictId = this.data.conflict.id;
    this.update({ ...this.data, busy: true, error: null });
    try {
      const resolution = await this.resolve(conflictId, choice);
      if (this.data?.conflict.id === conflictId)
        this.update({ ...this.data, busy: false, resolution });
    } catch (error) {
      if (this.data?.conflict.id === conflictId)
        this.update({
          ...this.data,
          busy: false,
          error:
            error instanceof Error
              ? error.message
              : "No s’ha pogut aplicar la mesura.",
        });
    }
  }
  protected render(data: ConflictCardData): void {
    if (!this.root) return;
    if (this.conflictId !== data.conflict.id) {
      this.conflictId = data.conflict.id;
      this.draft = "";
    }
    this.root.classList.add("civic-card");
    // Task 025 (H8): inside the side panel the header already shows the title and "Convivència".
    const inPanel = Boolean(this.root.closest(".game-sheet"));
    const content: HTMLElement[] = [
      ...(inPanel ? [] : [element("span", "civic-eyebrow", "CONVIVÈNCIA"), element("h2", "cc-heading", data.conflict.title)]),
      element("p", "civic-description", data.conflict.description),
    ];
    const voices = element("div", "civic-voices");
    for (const id of data.conflict.protagonistIds) {
      const name =
        data.protagonists?.find((person) => person.id === id)?.name ?? id;
      const avatar = element(
        "span",
        "civic-avatar",
        name.slice(0, 1).toLocaleUpperCase("ca"),
      );
      avatar.title = name;
      avatar.setAttribute("aria-label", name);
      voices.append(avatar);
    }
    content.push(
      voices,
      element(
        "p",
        "civic-meta",
        data.conflict.groupIds.map((id) => GROUP_LABELS[id]).join(" · "),
      ),
      element("p", "civic-meta", `Gravetat ${data.conflict.severity} de 3`),
    );
    const footer = aiFooter(data.provenance);
    if (footer) content.push(footer);
    if (data.resolution) {
      const result = element("div", "civic-result");
      result.append(
        element(
          "h3",
          "cc-subheading",
          data.resolution.resolved ? "Mesura acordada" : "El diàleg continua",
        ),
        element("p", "", data.resolution.summary),
      );
      const effects = element("ul", "civic-impacts");
      for (const impact of data.resolution.impacts) {
        const name =
          impact.target.kind === "colectivo"
            ? GROUP_LABELS[impact.target.id]
            : (data.protagonists?.find((p) => p.id === impact.target.id)
                ?.name ?? impact.target.id);
        effects.append(
          element(
            "li",
            impact.delta >= 0 ? "cc-up" : "cc-down",
            `${impact.delta >= 0 ? "▲" : "▼"} ${name}: ${impact.delta >= 0 ? "+" : ""}${Number(impact.delta.toFixed(2))}`,
          ),
        );
      }
      result.append(effects);
      content.push(result);
    }
    if (!data.resolution?.resolved) {
      const options = element("div", "civic-actions");
      for (const option of data.conflict.options) {
        const button = element(
          "button",
          "civic-button",
          `${option.text} · ${option.cost} €`,
        );
        button.type = "button";
        button.disabled = Boolean(data.busy) || !this.resolve;
        button.addEventListener("click", () => {
          void this.choose({ optionId: option.id });
        });
        options.append(button);
      }
      const form = element("form", "civic-proposal"),
        label = element("label", "", "Proposa la teva mesura");
      const input = element("textarea");
      input.value = this.draft;
      input.rows = 2;
      input.maxLength = 500;
      input.required = true;
      input.disabled = Boolean(data.busy);
      input.placeholder = "Proposa la teva mesura";
      input.setAttribute("aria-label", "Proposa la teva mesura");
      input.addEventListener("input", () => {
        this.draft = input.value;
      });
      label.append(input);
      const submit = element(
        "button",
        "civic-button civic-primary",
        data.busy ? "Escoltant el veïnat…" : "Aplicar la proposta",
      );
      submit.type = "submit";
      submit.disabled = Boolean(data.busy) || !this.resolve;
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        const customMeasure = this.draft.trim();
        if (customMeasure) void this.choose({ customMeasure });
      });
      form.append(label, submit);
      content.push(options, form);
    }
    if (data.error) {
      const error = element("p", "civic-error", data.error);
      error.setAttribute("role", "status");
      content.push(error);
    }
    renderContent(this.root, ...content);
  }
}
