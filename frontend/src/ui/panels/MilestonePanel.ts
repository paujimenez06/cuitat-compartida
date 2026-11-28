// Display engine-derived progression and the configured unlocks; the UI awards nothing.
import type { CatalogItem, Policy } from '../../core/contracts';
import { milestones, protagonists } from '../../config';
import { milestoneProgress } from '../../engine/milestones';
import { element } from '../common';
import { GROUP_LABELS } from '../labels';
import type { PanelContext } from './context';
import './milestone-panel.css';

const EXTRA_UNLOCKS:Record<string,string>={bus_line:'Línia de bus',other_bank:'L’altra riba',exploratory_walk:'Marxa exploratòria',festa_major:'Festa Major',aplec_caragol:'Aplec del Caragol'};

export class MilestonePanel {
  private readonly names:Map<string,string>;
  private body:HTMLElement|null=null;
  private signature='';
  constructor(catalog:readonly CatalogItem[],policies:readonly Policy[]) {
    this.names=new Map([...catalog,...policies].map(entry=>[entry.id,entry.name]));
  }

  show(ctx:PanelContext):void {
    const {body}=ctx.open('milestones','Progrés de la ciutat',{icon:'🏘',subtitle:'Població, equilibri i desbloquejos'});
    this.body=body;this.signature='';
    ctx.onClose(()=>{this.body=null;});
    this.refresh(ctx,true);
  }

  refresh(ctx:PanelContext,isOpen:boolean):void {
    if(!isOpen||!this.body)return;
    const {current,next,population,blockingGroups}=milestoneProgress(ctx.state());
    const signature=`${current.id}|${population}|${blockingGroups.join(',')}`;
    if(signature===this.signature)return;
    this.signature=signature;
    const body=this.body;body.replaceChildren();
    const summary=element('section','game-milestone-summary');
    summary.append(element('h3','',next?`Propera fita: ${next.name}`:'Has arribat a Capital'),
      element('p','',next?`${population.toLocaleString('ca-ES')} / ${next.population.toLocaleString('ca-ES')} habitants`:'Continua cuidant la convivència de tots els col·lectius.'));
    const progress=element('progress');progress.max=next?.population??1;progress.value=next?Math.min(population,next.population):1;
    progress.setAttribute('aria-label',next?`Habitants per arribar a ${next.name}`:'Fita màxima assolida');summary.append(progress);
    if(next?.minimumBalance!==null&&next?.minimumBalance!==undefined){
      summary.append(element('p','',`Equilibri necessari: tots els col·lectius han d’arribar al ${next.minimumBalance} % de felicitat.`));
      const labels=blockingGroups.map(id=>GROUP_LABELS[id as keyof typeof GROUP_LABELS]);
      summary.append(element('p',labels.length?'game-milestone-blocked':'game-milestone-ready',labels.length?`Cal escoltar: ${labels.join(', ')}.`:'✓ Tots els col·lectius compleixen l’equilibri.'));
    }
    body.append(summary);
    const list=element('ol','game-milestone-list');
    for(const milestone of milestones){
      const entry=element('li');
      entry.setAttribute('data-milestone',milestone.id);
      if(milestone.id===current.id)entry.setAttribute('aria-current','step');
      entry.append(element('h3','',`${milestone.name} · ${milestone.population.toLocaleString('ca-ES')} habitants`));
      entry.append(element('p','',milestone.unlocks.map(id=>this.names.get(id)??EXTRA_UNLOCKS[id]??id).join(' · ')));
      const people=protagonists.filter(person=>milestone.protagonistIds.includes(person.id));
      if(people.length)entry.append(element('small','',`Nou veïnat: ${people.map(person=>person.name).join(', ')}`));
      list.append(entry);
    }
    body.append(list);
  }
}
