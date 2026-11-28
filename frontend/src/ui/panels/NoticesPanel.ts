// Compose the existing civic and feed providers inside one notices panel.
import type { GameState } from '../../core/contracts';
import { element } from '../common';
import type { PanelContext } from './context';
import './notices-panel.css';

export function noticeCount(state:GameState):number {
  return state.activeConflicts.length+state.incidents.length+state.petitions.filter(petition=>!petition.addressed).length;
}

export class NoticesPanel {
  private readonly providers:Record<string,(body:HTMLElement)=>void>={};
  private body:HTMLElement|null=null;
  private signature='';
  private revision=0;

  setProvider(kind:string,fill:(body:HTMLElement)=>void):void { this.providers[kind]=fill;this.invalidate(); }
  invalidate():void { this.revision++; }

  show(ctx:PanelContext):void {
    const {body}=ctx.open('notices','Avisos',{icon:'🔔',subtitle:'Convivència i La Xarxa del Barri'});
    this.body=body;this.signature='';
    ctx.onClose(()=>{this.body=null;});
    this.refresh(ctx,true);
  }

  refresh(ctx:PanelContext,isOpen:boolean):void {
    if(!isOpen||!this.body)return;
    const state=ctx.state();
    const signature=JSON.stringify([this.revision,state.activeConflicts,state.incidents,state.petitions]);
    if(signature===this.signature)return;
    this.signature=signature;
    const civic=element('section','game-notices-section');civic.setAttribute('aria-label','Convivència pendent');
    civic.append(element('h3','','Conflictes, incidències i signatures'));
    if(this.providers.conflicts)this.providers.conflicts(civic);
    else civic.append(element('p','game-empty',noticeCount(state)?`${noticeCount(state)} avisos pendents.`:'Ara mateix no hi ha avisos pendents.'));
    const feed=element('section','game-notices-section');feed.setAttribute('aria-label','La Xarxa');
    feed.append(element('h3','','La Xarxa'));
    if(this.providers.feed)this.providers.feed(feed);
    else feed.append(element('p','game-empty','Les primeres publicacions del veïnat apareixeran aquí.'));
    this.body.replaceChildren(civic,feed);
  }
}
