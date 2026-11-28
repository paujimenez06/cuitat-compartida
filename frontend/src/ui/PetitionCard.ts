import type { Petition } from "../core/contracts";
import { Component, element, renderContent } from "./common";
import { GROUP_LABELS } from "./labels";
import "../civic/cards.css";

export interface PetitionCardData {
  petition: Petition;
  ignored?: boolean;
}
export class PetitionCard extends Component<PetitionCardData> {
  constructor(
    private readonly respond?: (
      id: string,
      action: "attend" | "ignore",
    ) => boolean,
  ) {
    super();
  }
  protected render(data: PetitionCardData): void {
    if (!this.root) return;
    this.root.classList.add("civic-card");
    const content: HTMLElement[] = [
      element("span", "civic-eyebrow", "ORGANITZACIÓ VEÏNAL"),
      element(
        "h2",
        "cc-heading",
        `✍ Recollida de signatures · ${GROUP_LABELS[data.petition.colectivo]}`,
      ),
      element("p", "civic-description", data.petition.text),
      element(
        "strong",
        "civic-signatures",
        `${data.petition.signatures} signatures`,
      ),
    ];
    if (data.petition.addressed)
      content.push(
        element(
          "p",
          "civic-result",
          "Petició atesa. ▲ El col·lectiu se sent escoltat.",
        ),
      );
    else {
      if (data.ignored)
        content.push(
          element(
            "p",
            "civic-result",
            "La petició segueix pendent; el veïnat es pot mobilitzar.",
          ),
        );
      const buttons = element("div", "civic-actions");
      for (const [action, label] of [
        ["attend", "Atendre · ▲ +10"],
        ["ignore", "Ignorar · ▼ −5"],
      ] as const) {
        const button = element("button", "civic-button", label);
        button.type = "button";
        button.disabled =
          !this.respond || (action === "ignore" && data.ignored === true);
        button.addEventListener("click", () => {
          if (this.respond?.(data.petition.id, action))
            this.update({
              ...data,
              petition: { ...data.petition, addressed: action === "attend" },
              ignored: action === "ignore",
            });
        });
        buttons.append(button);
      }
      content.push(buttons);
    }
    renderContent(this.root, ...content);
  }
}
