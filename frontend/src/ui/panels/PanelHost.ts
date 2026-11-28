// The one game window (decision D1, task 025): opening a window always closes the previous one.
// Title bar (icon, title, subtitle, minimise, ✕) that drags the window around the screen; each kind of window
// reopens where the player left it (double-click the title bar to send it back). Opaque from the first frame;
// 120–180 ms in and out, none with reduced motion.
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
/** Margin kept between a dragged window and the screen edges (and the status bar on top). */
const EDGE=6, TOP=52;
/** Where the player left each kind of window during this session. */
const positions=new Map<string,{left:number;top:number}>();


export class PanelHost {
  readonly root=element('aside','game-sheet');
  private readonly icon=element('span','game-sheet-icon');
  private readonly title=element('h2');
  private readonly subtitle=element('p','game-sheet-subtitle');
  private readonly body=element('div','game-sheet-body');
  private readonly footer=element('div','game-sheet-footer');
  private readonly header=element('header','game-sheet-header');
  private readonly minimize:HTMLButtonElement;
  private drag:{id:number;dx:number;dy:number}|null=null;
  private kind='';
  private cleanups:Array<()=>void>=[];
  /** Task 029: where the focus was before the panel opened, to give it back on close (2.4.3). */
  private opener:HTMLElement|null=null;

  /** @param closeRequested the × button was pressed (the app cancels the tool and closes everything). */
  constructor(closeRequested:()=>void) {
    this.root.hidden=true;
    this.root.setAttribute('role','dialog');
    this.icon.setAttribute('aria-hidden','true');
    const header=this.header;
    const titles=element('div','game-sheet-titles');titles.append(this.title,this.subtitle);
    this.minimize=button('–','game-minimize',()=>this.setMinimized(!this.root.classList.contains('is-minimized')));
    this.minimize.setAttribute('aria-label','Minimitzar finestra');this.minimize.setAttribute('aria-expanded','true');
    this.minimize.title='Minimitzar';
    const close=button('×','game-close',closeRequested);close.setAttribute('aria-label','Tancar panell');close.title='Tancar';
    const controls=element('div','game-sheet-controls');controls.append(this.minimize,close);
    header.append(this.icon,titles,controls);
    header.title='Arrossega per moure la finestra · doble clic per tornar-la al seu lloc';
    this.root.setAttribute('aria-label','Detall de ciutat');this.root.append(header,this.body,this.footer);
    this.enableDrag();
  }

  /** Drag the window by its title bar (mouse, pen or finger). Buttons in the bar keep working. */
  private enableDrag():void {
    const header=this.header;
    header.addEventListener('pointerdown',event=>{
      if(event.button!==0||(event.target as Element).closest('button'))return;
      const rect=this.root.getBoundingClientRect();
      this.drag={id:event.pointerId,dx:event.clientX-rect.left,dy:event.clientY-rect.top};
      header.setPointerCapture?.(event.pointerId);
      this.root.classList.add('is-dragging');
      event.preventDefault();
    });
    header.addEventListener('pointermove',event=>{
      if(!this.drag||event.pointerId!==this.drag.id)return;
      this.place(event.clientX-this.drag.dx,event.clientY-this.drag.dy);
    });
    const end=(event:PointerEvent)=>{
      if(!this.drag||event.pointerId!==this.drag.id)return;
      this.drag=null;this.root.classList.remove('is-dragging');
      if(this.kind&&this.root.style.left)positions.set(this.kind,{left:parseFloat(this.root.style.left),top:parseFloat(this.root.style.top)});
    };
    header.addEventListener('pointerup',end);
    header.addEventListener('pointercancel',end);
    header.addEventListener('dblclick',event=>{
      if((event.target as Element).closest('button'))return;
      positions.delete(this.kind);this.clearPlacement();
    });
  }

  /** Put the window at (left, top), kept fully inside the screen. */
  private place(left:number, top:number):void {
    const width=this.root.offsetWidth, height=this.header.offsetHeight||40;
    const maxLeft=Math.max(EDGE,window.innerWidth-width-EDGE), maxTop=Math.max(TOP,window.innerHeight-height-EDGE);
    this.root.style.left=`${Math.round(Math.min(maxLeft,Math.max(EDGE,left)))}px`;
    this.root.style.top=`${Math.round(Math.min(maxTop,Math.max(TOP,top)))}px`;
    this.root.style.right='auto';
  }
  private clearPlacement():void { this.root.style.left='';this.root.style.top='';this.root.style.right=''; }

  /** Fold the window down to its title bar (the map stays visible) or open it again. */
  setMinimized(minimized:boolean):void {
    this.root.classList.toggle('is-minimized',minimized);
    this.minimize.textContent=minimized?'▢':'–';
    this.minimize.setAttribute('aria-label',minimized?'Restaurar finestra':'Minimitzar finestra');
    this.minimize.setAttribute('aria-expanded',String(!minimized));
    this.minimize.title=minimized?'Restaurar':'Minimitzar';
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
    this.setMinimized(false);
    const saved=positions.get(kind);
    if(saved)this.place(saved.left,saved.top);
    else this.clearPlacement();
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
