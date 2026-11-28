// The one side panel (decision D1, task 025): opening a panel always closes the previous one.
// Common header (icon, title, subtitle, ✕); opaque from the first frame; 120–180 ms in and out, none with reduced motion.
import { element } from '../common';
import { button } from '../shared';
import { reducedMotion } from '../settings/a11y';
import './panels.css';

export interface PanelSlots { body:HTMLElement; footer:HTMLElement }
export interface PanelOptions { icon?:string; subtitle?:string }

/** Default icon and subtitle per kind of panel (a panel can override them). */
const KIND_META:Record<string,PanelOptions> = {
  decision:{icon:'◆',subtitle:'Abans de decidir'},
  building:{icon:'🏠',subtitle:'Edifici'},
  protagonist:{icon:'🙂',subtitle:'Fitxa del veïnat'},
  conflict:{icon:'⚠️',subtitle:'Convivència · conflicte'},
  incident:{icon:'🧹',subtitle:'Civisme · incidència'},
  petition:{icon:'✍️',subtitle:'Organització veïnal'},
  conflicts:{icon:'⚠️',subtitle:'Conflictes oberts'},
  feed:{icon:'💬',subtitle:'La Xarxa del Barri'},
  indicators:{icon:'📊',subtitle:'Indicadors de la ciutat'},
  layers:{icon:'👁',subtitle:'Capes i mirades'},
  taxes:{icon:'💶',subtitle:'Pressupost'},
  festival:{icon:'🎉',subtitle:'Festa'},
  transport:{icon:'🚌',subtitle:'Transport'},
  walk:{icon:'🚶',subtitle:'Perspectiva de gènere'},
  reset:{icon:'↻',subtitle:'Partida'},
};
/** Exit animation length; keep in sync with `panel-out` in panels.css. */
export const PANEL_EXIT_MS=140;


export class PanelHost {
  readonly root=element('aside','game-sheet');
  private readonly icon=element('span','game-sheet-icon');
  private readonly title=element('h2');
  private readonly subtitle=element('p','game-sheet-subtitle');
  private readonly body=element('div','game-sheet-body');
  private readonly footer=element('div','game-sheet-footer');
  private kind='';
  private cleanups:Array<()=>void>=[];
  /** Task 029: where the focus was before the panel opened, to give it back on close (2.4.3). */
  private opener:HTMLElement|null=null;

  /** @param closeRequested the × button was pressed (the app cancels the tool and closes everything). */
  constructor(closeRequested:()=>void) {
    this.root.hidden=true;
    this.root.setAttribute('role','dialog');
    this.icon.setAttribute('aria-hidden','true');
    const header=element('header','game-sheet-header');
    const titles=element('div','game-sheet-titles');titles.append(this.title,this.subtitle);
    const close=button('×','game-close',closeRequested);close.setAttribute('aria-label','Tancar panell');
    header.append(this.icon,titles,close);
    this.root.setAttribute('aria-label','Detall de ciutat');this.root.append(header,this.body,this.footer);
  }

  /** Kind of the open panel ("decision", "building"…), or null. */
  current():string|null { return this.kind||null; }
  isOpen():boolean { return !this.root.hidden; }

  /** Close the current panel (without animation) and open an empty one; fill the returned body and footer. */
  open(kind:string, title:string, options:PanelOptions={}):PanelSlots {
    const wasOpen=this.isOpen();
    const active=document.activeElement;
    if(!wasOpen&&active instanceof HTMLElement&&active!==document.body&&!this.root.contains(active))this.opener=active;
    this.reset();
    const meta={...KIND_META[kind],...options};
    this.title.textContent=title;this.root.setAttribute('aria-label',title);
    this.icon.textContent=meta.icon??'';this.icon.hidden=!meta.icon;
    this.subtitle.textContent=meta.subtitle??'';this.subtitle.hidden=!meta.subtitle;
    this.kind=kind;this.root.dataset.kind=kind;this.root.hidden=false;
    // Only a panel that appears slides in; switching between panels is instant.
    this.root.classList.toggle('is-entering',!wasOpen&&!reducedMotion());
    return {body:this.body,footer:this.footer};
  }

  /** Run `cleanup` when the current panel closes (destroy components, tell the app…). */
  onClose(cleanup:()=>void):void { this.cleanups.push(cleanup); }

  /** Close the panel. State changes at once; a static copy plays the exit animation. */
  close():void {
    if(this.isOpen()&&!reducedMotion()&&this.root.parentElement){
      const ghost=this.root.cloneNode(true) as HTMLElement;
      ghost.classList.remove('is-entering');ghost.classList.add('is-leaving');
      ghost.setAttribute('aria-hidden','true');ghost.inert=true;
      this.root.after(ghost);
      setTimeout(()=>ghost.remove(),PANEL_EXIT_MS+40);
    }
    const hadFocus=this.root.contains(document.activeElement);
    this.reset();
    if(hadFocus&&this.opener?.isConnected)this.opener.focus();
    this.opener=null;
  }

  private reset():void {
    const cleanups=this.cleanups;this.cleanups=[];
    for(const cleanup of cleanups)cleanup();
    this.root.hidden=true;this.root.classList.remove('is-entering');this.body.replaceChildren();this.footer.replaceChildren();
    this.kind='';delete this.root.dataset.kind;
  }
}
