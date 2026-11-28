// Right-hand tabs (Indicadors, Conflictes, La Xarxa, Capes). Task 022 replaces them with the ☰ menu and 🔔.
import { element } from '../common';
import { button } from '../shared';
import './panel-tabs.css';

export type CityPanelKind = 'indicators'|'conflicts'|'feed'|'layers';

export class PanelTabs {
  readonly root=element('nav','game-panel-tabs');

  constructor(open:(kind:CityPanelKind,label:string)=>void) {
    this.root.setAttribute('aria-label','Panells de ciutat');
    for (const [label,kind] of [['Indicadors','indicators'],['Conflictes','conflicts'],['La Xarxa','feed'],['Capes','layers']] as const)
      this.root.append(button(label,'',()=>open(kind,label)));
  }
}
