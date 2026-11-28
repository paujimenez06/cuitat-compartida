// The coming (or current) festival: preparations with winners ▲ and losers ▼, and the jump button (task 019).
import type { FestivalEvent, GameState } from '../../core/contracts';
import { boughtPreparations, festivalStatus, formatDate } from '../../engine/calendar';
import { element } from '../common';
import { GROUP_LABELS } from '../labels';
import { button, money } from '../shared';
import type { PanelContext } from './context';

export class FestivalPanel {
  private signature='';

  show(ctx:PanelContext):void {
    const state=ctx.state();
    const status=festivalStatus(state);
    const event:FestivalEvent|null=status.active??status.next;
    if(!event)return;
    const {body,footer}=ctx.open('festival',event.name);ctx.hideToolHint();
    const when=status.active?`Ara mateix · dia ${status.activeDay} de ${event.durationDays}`:`Comença ${status.daysUntil===1?'demà':`d’aquí a ${status.daysUntil} dies`} (${formatDate(state.time.day+status.daysUntil)})`;
    body.append(element('p','game-decision-detail',when),element('p','',event.description));
    const bought=new Set(boughtPreparations(state,event).map(entry=>entry.id));
    const open=status.preparing?.id===event.id;
    body.append(element('h4','','Preparatius'));
    if(!open)body.append(element('p','cc-note','Es podran contractar la setmana abans de la festa.'));
    for(const preparation of event.preparations){
      const card=element('div','game-preparation');
      const groups=element('p','game-preparation-groups');
      for(const [id,delta] of Object.entries(preparation.effects.groupDeltas).sort((a,b)=>(b[1]??0)-(a[1]??0)))
        groups.append(element('span',(delta??0)>0?'cc-up':'cc-down',`${GROUP_LABELS[id as keyof typeof GROUP_LABELS]} ${(delta??0)>0?'▲':'▼'}`));
      const action=bought.has(preparation.id)?element('strong','cc-up','✓ Contractat')
        :button(`Contractar · ${money(preparation.cost)}`,'',()=>ctx.actions.buyPreparation?.(preparation.id));
      if(action instanceof HTMLButtonElement)action.disabled=!open||state.money<preparation.cost;
      card.append(element('strong','',preparation.name),element('p','',preparation.description),groups,action);
      body.append(card);
    }
    if(!status.active&&ctx.actions.skipToFestival)footer.append(button('Avançar fins a la festa','game-primary',()=>{ctx.closePanels();ctx.actions.skipToFestival!();}));
  }

  /** Re-draw the open festival panel when the festival, the preparations or the affordable money change. */
  refresh(ctx:PanelContext, state:GameState, isOpen:boolean):void {
    const status=festivalStatus(state);
    const chip=status.active?`a${status.active.id}${status.activeDay}`:status.next&&status.daysUntil<=14?`n${status.next.id}${status.daysUntil}`:'';
    const signature=`${chip}|${(state.preparations??[]).join(',')}|${Math.floor(state.money/50)}`;
    if(isOpen&&signature!==this.signature)this.show(ctx);
    this.signature=signature;
  }
}
