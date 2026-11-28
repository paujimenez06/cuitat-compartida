// Screen regions of the game UI (UI-SPEC §1, decision D1). Each region is a `display: contents` wrapper,
// so components keep their own absolute positioning and nothing moves on screen.
import { element } from '../common';
import './shell.css';

export const REGIONS = ['top','left','overlay','bottom','right','toasts'] as const;
export type Region = typeof REGIONS[number];

export class Shell {
  readonly root = element('div','game-shell');
  readonly regions = {} as Record<Region,HTMLElement>;

  constructor() {
    for (const region of REGIONS) {
      const node = element('div',`game-region game-region-${region}`);
      node.dataset.region = region;
      this.regions[region] = node;
      this.root.append(node);
    }
  }

  mount(region:Region, ...nodes:HTMLElement[]):void { this.regions[region].append(...nodes); }
}
