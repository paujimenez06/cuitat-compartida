// The one side panel (decision D1): opening a panel always closes the previous one.
import { element } from '../common';
import { button } from '../shared';
import './panels.css';

export interface PanelSlots { body:HTMLElement; footer:HTMLElement }

export class PanelHost {
  readonly root=element('aside','game-sheet');
  private readonly title=element('h2');
  private readonly body=element('div','game-sheet-body');
  private readonly footer=element('div','game-sheet-footer');
  private kind='';
  private cleanups:Array<()=>void>=[];

  /** @param closeRequested the × button was pressed (the app cancels the tool and closes everything). */
  constructor(closeRequested:()=>void) {
    this.root.hidden=true;
    const header=element('header','game-sheet-header');
    const close=button('×','game-close',closeRequested);close.setAttribute('aria-label','Tancar panell');
    header.append(this.title,close);
    this.root.setAttribute('aria-label','Detall de ciutat');this.root.append(header,this.body,this.footer);
  }

  /** Kind of the open panel ("decision", "building"…), or null. */
  current():string|null { return this.kind||null; }
  isOpen():boolean { return !this.root.hidden; }

  /** Close the current panel and open an empty one; fill the returned body and footer. */
  open(kind:string, title:string):PanelSlots {
    this.close();
    this.title.textContent=title;this.kind=kind;this.root.hidden=false;
    return {body:this.body,footer:this.footer};
  }

  /** Run `cleanup` when the current panel closes (destroy components, tell the app…). */
  onClose(cleanup:()=>void):void { this.cleanups.push(cleanup); }

  close():void {
    const cleanups=this.cleanups;this.cleanups=[];
    for(const cleanup of cleanups)cleanup();
    this.root.hidden=true;this.body.replaceChildren();this.footer.replaceChildren();this.kind='';
  }
}
