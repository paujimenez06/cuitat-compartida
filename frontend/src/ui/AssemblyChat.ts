import type { AssemblyStance, Impact } from "../core/contracts";
import { MAX_PROPOSAL_LENGTH, type AssemblySession, type AssemblyState } from "../ai/assembly";
import { element } from "./common";
import { GROUP_LABELS } from "./labels";
import "./assembly.css";
import { aiBadge } from "./ai/AiBadge";

const STANCE_LABELS: Record<AssemblyStance, string> = {
  accepta: "✅ Accepta",
  negocia: "🤝 Negocia",
  rebutja: "❌ Rebutja",
};
const OUTCOME_TITLES = {
  consens: "Consens",
  majoria: "Acord per majoria",
  sense_acord: "Sense acord",
} as const;
const OUTCOME_TEXT = {
  consens: "Tothom accepta la proposta. El barri surt reforçat.",
  majoria: "La majoria hi està d’acord, però no tothom se sent escoltat.",
  sense_acord: "No s’ha arribat a cap acord. El conflicte continua obert.",
} as const;
const COLORS = ["#b5573c", "#3b6fb6", "#2f9e8f", "#7a5ea8", "#c8892b"];

/**
 * Full-screen assembly chat (GDD 11.3). Large text so it reads on a projector,
 * and the chat scrolls so the proposal field is never hidden by a phone keyboard.
 */
export class AssemblyChat {
  private root: HTMLElement | null = null;
  private chat!: HTMLElement;
  private footer!: HTMLElement;
  private header!: HTMLElement;
  private off: (() => void) | null = null;
  private draft = "";
  private confirmingLeave = false;
  private lastPhase: AssemblyState["phase"] | null = null;

  constructor(
    private readonly session: AssemblySession,
    private readonly onClose: () => void,
  ) {}

  mount(container: HTMLElement): void {
    this.destroy();
    const root = element("div", "asm-overlay");
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "Assemblea veïnal");
    const panel = element("div", "asm-panel");
    this.header = element("header", "asm-header");
    this.chat = element("div", "asm-chat");
    this.chat.setAttribute("aria-live", "polite");
    this.footer = element("footer", "asm-footer");
    panel.append(this.header, this.chat, this.footer);
    root.append(panel);
    root.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && this.session.state.phase !== "done") {
        event.preventDefault();
        this.confirmingLeave = true;
        this.render(this.session.state);
      }
    });
    container.append(root);
    this.root = root;
    this.off = this.session.subscribe((state) => this.render(state));
  }

  private color(id: string): string {
    const index = this.session.state.participants.findIndex((person) => person.id === id);
    return COLORS[Math.max(0, index) % COLORS.length];
  }
  private name(id: string): string {
    return this.session.state.participants.find((person) => person.id === id)?.name ?? id;
  }

  private avatar(id: string): HTMLElement {
    const node = element("span", "asm-avatar", this.name(id).charAt(0));
    node.style.background = this.color(id);
    node.setAttribute("aria-hidden", "true");
    return node;
  }

  private render(state: AssemblyState): void {
    if (!this.root) return;
    const title = element("div", "asm-title");
    title.append(
      element("span", "asm-eyebrow", "Assemblea veïnal"),
      element("h2", "", state.conflict.title),
    );
    // Task 031: the neighbours' words come from the AI (or the local text when it is not available).
    const badge = aiBadge(state.source);
    if (badge) title.append(badge);
    const round =
      state.phase === "done"
        ? "Resultat"
        : state.round === 0
          ? "Posicions"
          : `Ronda ${state.round} de negociació`;
    const people = element("div", "asm-people");
    for (const person of state.participants) {
      const chip = element("span", "asm-chip");
      chip.append(this.avatar(person.id), element("span", "", person.name));
      people.append(chip);
    }
    this.header.replaceChildren(title, element("span", "asm-round", round), people);

    const bubbles: HTMLElement[] = [];
    const marks = new Map(state.proposalMarks.map((mark) => [mark.index, mark.text]));
    state.messages.forEach((message, index) => {
      const mark = marks.get(index);
      if (mark) bubbles.push(element("div", "asm-proposal-note", `Proposta: «${mark}»`));
      const row = element("article", "asm-msg");
      const body = element("div", "asm-bubble");
      const meta = element("div", "asm-meta");
      meta.append(element("strong", "", this.name(message.protagonistId)));
      if (message.stance) meta.append(element("span", `asm-stance asm-${message.stance}`, STANCE_LABELS[message.stance]));
      body.append(meta, element("p", "", message.text));
      row.append(this.avatar(message.protagonistId), body);
      bubbles.push(row);
    });
    const pending = marks.get(state.messages.length);
    if (pending) bubbles.push(element("div", "asm-proposal-note", `Proposta: «${pending}»`));
    if (state.typing) {
      const typing = element("div", "asm-typing", `${this.name(state.typing)} està escrivint…`);
      bubbles.push(typing);
    }
    if (state.error) bubbles.push(element("p", "asm-error", state.error));
    this.chat.replaceChildren(...bubbles);
    this.chat.scrollTop = this.chat.scrollHeight;

    this.footer.replaceChildren(...this.footerContent(state));
    if (state.phase === "proposal" && this.lastPhase !== "proposal") {
      this.root.querySelector<HTMLTextAreaElement>("#asm-proposal")?.focus();
    }
    this.lastPhase = state.phase;
  }

  private footerContent(state: AssemblyState): HTMLElement[] {
    if (this.confirmingLeave && state.phase !== "done") {
      const box = element("div", "asm-leave");
      const stay = element("button", "asm-secondary", "Continuar a l’assemblea");
      const leave = element("button", "asm-danger", "Abandonar l’assemblea");
      stay.addEventListener("click", () => { this.confirmingLeave = false; this.render(this.session.state); });
      leave.addEventListener("click", () => { this.confirmingLeave = false; this.session.abandon(); });
      box.append(element("p", "", "Si marxes ara, l’assemblea acaba sense acord."), stay, leave);
      return [box];
    }
    if (state.phase === "done") return [this.result(state)];
    if (state.phase !== "proposal") {
      const leave = element("button", "asm-link", "Abandonar");
      leave.addEventListener("click", () => { this.confirmingLeave = true; this.render(this.session.state); });
      return [element("p", "asm-wait", "Escoltem els veïns…"), leave];
    }
    const wrap = element("div", "asm-propose");
    if (state.proposals.length) {
      const list = element("div", "asm-suggestions");
      list.append(element("span", "asm-label", "Propostes"));
      for (const proposal of state.proposals) {
        const button = element("button", "asm-suggestion", proposal.text);
        button.addEventListener("click", () => void this.session.propose(proposal.text));
        list.append(button);
      }
      wrap.append(list);
    }
    const form = element("form", "asm-form");
    const label = element("label", "asm-label", "Proposa la teva mesura");
    label.htmlFor = "asm-proposal";
    const input = element("textarea", "asm-input");
    input.id = "asm-proposal";
    input.rows = 2;
    input.maxLength = MAX_PROPOSAL_LENGTH;
    input.placeholder = "Per exemple: una hora de silenci a la plaça a partir de les 23 h";
    input.value = this.draft;
    input.addEventListener("input", () => { this.draft = input.value; });
    input.addEventListener("focus", () => setTimeout(() => input.scrollIntoView({ block: "nearest" }), 250));
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); form.requestSubmit(); }
    });
    const submit = element("button", "asm-primary", "Proposar");
    submit.type = "submit";
    form.append(label, input, submit);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const text = this.draft.trim();
      if (!text) return;
      this.draft = "";
      void this.session.propose(text);
    });
    const leave = element("button", "asm-link", "Abandonar");
    leave.type = "button";
    leave.addEventListener("click", () => { this.confirmingLeave = true; this.render(this.session.state); });
    wrap.append(form, leave);
    return [wrap];
  }

  private result(state: AssemblyState): HTMLElement {
    const box = element("div", `asm-result asm-result-${state.outcome}`);
    const outcome = state.outcome ?? "sense_acord";
    box.append(element("h3", "", OUTCOME_TITLES[outcome]), element("p", "", OUTCOME_TEXT[outcome]));
    const impacts = state.resolution?.impacts ?? [];
    const list = element("ul", "asm-impacts");
    const rows = new Map<string, number>();
    const label = (impact: Impact): string =>
      impact.target.kind === "protagonist" ? this.name(impact.target.id) : GROUP_LABELS[impact.target.id];
    for (const impact of impacts) {
      if (Math.abs(impact.delta) < 0.5) continue;
      rows.set(label(impact), (rows.get(label(impact)) ?? 0) + impact.delta);
    }
    for (const [who, delta] of [...rows].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))) {
      const up = delta > 0;
      list.append(element("li", up ? "asm-up" : "asm-down", `${up ? "▲" : "▼"} ${who} ${up ? "+" : ""}${Math.round(delta)}`));
    }
    if (rows.size) box.append(list);
    const close = element("button", "asm-primary", "Tornar a la ciutat");
    close.addEventListener("click", () => this.onClose());
    box.append(close);
    setTimeout(() => close.focus(), 0);
    return box;
  }

  destroy(): void {
    this.off?.();
    this.off = null;
    this.root?.remove();
    this.root = null;
  }
}
