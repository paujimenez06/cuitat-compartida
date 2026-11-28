// Tutorial mission card (task 015). The tutorial is redesigned at the end of the IPO round.
import { element } from '../common';
import { button, money, type MissionCard as MissionCardData } from '../shared';
import './mission-card.css';

export class MissionCard {
  readonly root=element('aside','game-mission');
  private open=true;

  constructor() { this.root.hidden=true; this.root.setAttribute('aria-live','polite'); }

  /** Show the current mission (null hides the card). */
  set(card:MissionCardData|null):void {
    this.root.hidden=!card;
    if(!card)return;
    const head=button(`${this.open?'▾':'▸'} Missió ${card.position}/${card.total} · ${card.mission.title}`,'game-mission-head',()=>{this.open=!this.open;this.set(card);});
    head.setAttribute('aria-expanded',String(this.open));
    this.root.replaceChildren(head);
    if(!this.open)return;
    const bar=element('div','game-mission-bar');const fill=element('i');fill.style.width=`${Math.round(100*card.progress/card.count)}%`;bar.append(fill);
    this.root.append(element('p','',card.mission.text),
      element('p','cc-note',card.locked?`🔒 Es desbloqueja més endavant (${card.mission.unlockMilestone.replace('_',' ')}).`:`💡 ${card.mission.hint}`),
      bar,element('small','',`${card.progress}/${card.count} · Recompensa ${money(card.mission.reward)}`));
  }
}
