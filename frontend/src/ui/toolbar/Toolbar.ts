// Bottom toolbar (category tabs), the utility row and the active-tool hint (UI-SPEC §1.1).
import type { CatalogCategory } from '../../core/contracts';
import { element } from '../common';
import { CATEGORIES, button, utilityButton } from '../shared';
import './toolbar.css';

export interface ToolbarHandlers {
  category(id:CatalogCategory):void;
  move():void;
  undo():void;
  walk():void;
  demolish():void;
  quality():void;
  mandate():void;
  save():void;
  reset():void;
}

export class Toolbar {
  /** Category tabs (bottom centre). */
  readonly tabs=element('nav','game-tabs');
  /** Utility row (top left today; task 023 folds it into the toolbar). */
  readonly utilities=element('nav','game-utilities');
  /** "Tool · what to do · Esc" hint while a tool is active. */
  readonly hint=element('div','game-tool-hint');
  private readonly undoButton:HTMLButtonElement;
  private readonly qualityButton:HTMLButtonElement;

  constructor(handlers:ToolbarHandlers) {
    this.hint.hidden=true;
    this.utilities.setAttribute('aria-label','Opcions de partida');
    this.undoButton=utilityButton('↶','Desfer',()=>handlers.undo());
    this.qualityButton=button('◈ Alta','',()=>handlers.quality());this.qualityButton.setAttribute('aria-label','Canviar qualitat gràfica');
    this.utilities.append(utilityButton('✋','Moure',()=>handlers.move()),this.undoButton,utilityButton('🚶','Marxa',()=>handlers.walk()),
      utilityButton('⛏','Enderrocar',()=>handlers.demolish()),this.qualityButton,utilityButton('⚖','Balanç del mandat',()=>handlers.mandate()),
      utilityButton('↓','Desar',()=>handlers.save()),utilityButton('↻','Partida nova',()=>handlers.reset()));
    this.tabs.setAttribute('aria-label','Menú de construcció');
    for (const [id,label] of CATEGORIES) {
      const tab=button(label,'',()=>handlers.category(id));
      tab.dataset.category=id;this.tabs.append(tab);
    }
    this.setUndo(null);
  }

  /** Highlight the open category (null = none). */
  setCategory(category:CatalogCategory|null):void {
    for(const node of this.tabs.querySelectorAll<HTMLButtonElement>('button'))node.setAttribute('aria-pressed',String(node.dataset.category===category));
  }
  setHint(text:string):void { this.hint.textContent=text; this.hint.hidden=!text; }
  hideHint():void { this.hint.hidden=true; }
  setUndo(label:string|null):void { this.undoButton.disabled=!label;this.undoButton.title=label?`Desfer: ${label}`:'No hi ha res per desfer'; }
  setQuality(low:boolean):void { this.qualityButton.textContent=low?'◈ Baixa':'◈ Alta';this.qualityButton.setAttribute('aria-pressed',String(low)); }
}
