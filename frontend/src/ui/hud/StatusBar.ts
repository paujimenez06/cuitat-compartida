// Compact status bar (UI-SPEC §§1–3): details live in the single contextual panel.
import type { GameState, Speed, ZoneType } from '../../core/contracts';
import type { EventBus } from '../../core/events';
import { dateOf, festivalStatus, formatDate } from '../../engine/calendar';
import { milestoneProgress } from '../../engine/milestones';
import { element } from '../common';
import { HappinessBar } from '../HappinessBar';
import { button, PERIOD_NAMES, money } from '../shared';
import { noticeCount } from '../panels/NoticesPanel';
import './status-bar.css';

export interface StatusBarHandlers {
  speed(speed:Speed):void;
  showTaxes():void;
  showFestival():void;
  happinessOpened():void;
  showMenu?():void;
  showNotices?():void;
  showMilestones?():void;
}

export class StatusBar {
  readonly root=element('header','game-hud');
  private readonly balance=element('strong');
  private readonly income=element('small');
  private readonly population=element('strong');
  private readonly populationGroup=element('div','game-stat game-population');
  private readonly milestone=button('','game-milestone');
  private readonly milestoneText=element('span');
  private readonly progress=element('progress','game-milestone-progress');
  private readonly clock=button('','game-clock');
  private readonly notices=button('','game-notices');
  private readonly noticeBadge=element('span','game-notice-count','0');
  private readonly happiness:HappinessBar;
  private readonly speedButtons=new Map<Speed,HTMLButtonElement>();
  private state:GameState|null=null;
  private readonly resize=():void=>{if(this.state){this.paintDate(this.state);this.fit();}};

  // Keep the original call signature; demand now belongs to the Zones drawer (task 023).
  constructor(_bus:EventBus, handlers:StatusBarHandlers, signal:AbortSignal) {
    this.root.setAttribute('aria-label','Estat de la ciutat');
    this.milestone.setAttribute('aria-haspopup','dialog');
    this.milestone.append(this.milestoneText,this.progress);
    this.progress.max=1;
    this.progress.setAttribute('aria-label','Progrés cap a la propera fita');
    this.milestone.addEventListener('click',()=>handlers.showMilestones?.(),{signal});
    const finances=button('','game-stat game-finances',()=>handlers.showTaxes());
    finances.setAttribute('aria-label','Pressupost i impostos');finances.setAttribute('aria-haspopup','dialog');finances.title='Impostos i pressupost';
    this.balance.dataset.stat='money';this.income.dataset.stat='income';finances.append(this.balance,this.income);
    const population=this.populationGroup;population.setAttribute('aria-label','Població');
    this.population.dataset.stat='population';population.append(this.population);
    const happiness=element('div','game-happiness');
    this.happiness=new HappinessBar(open=>{if(open)handlers.happinessOpened();});
    this.happiness.mount(happiness);
    this.clock.setAttribute('aria-haspopup','dialog');
    this.clock.addEventListener('click',()=>handlers.showFestival(),{signal});
    const speeds=element('div','game-speeds');speeds.setAttribute('role','group');speeds.setAttribute('aria-label','Velocitat del joc');
    for(const [speed,label] of [[0,'⏸'],[1,'▶'],[2,'▶▶'],[4,'▶▶▶']] as const){
      const node=button(label,'',()=>handlers.speed(speed));node.setAttribute('aria-label',speed===0?'Pausa':`Velocitat ×${speed}`);
      speeds.append(node);this.speedButtons.set(speed,node);
    }
    const bell=element('span','','🔔');bell.setAttribute('aria-hidden','true');
    this.notices.setAttribute('aria-haspopup','dialog');
    this.notices.append(bell,this.noticeBadge);
    this.notices.setAttribute('aria-label','Avisos: 0 pendents');
    this.notices.addEventListener('click',()=>handlers.showNotices?.(),{signal});
    const menu=button('☰','game-menu-toggle',()=>handlers.showMenu?.());
    menu.setAttribute('aria-label','Menú de partida');menu.setAttribute('aria-haspopup','dialog');menu.title='Menú de partida';
    this.root.append(this.milestone,finances,population,happiness,this.clock,speeds,this.notices,menu);
    window.addEventListener('resize',this.resize,{signal});
  }

  update(state:GameState, economy:{net:number}, gameSeconds:number, _demand?:Record<ZoneType,number>):void {
    this.state=state;this.balance.textContent=money(state.money);
    this.income.textContent=`${economy.net>=0?'+':''}${money(economy.net*60)}/min`;
    this.income.className=economy.net>=0?'cc-up':'cc-down';
    this.balance.parentElement?.setAttribute('aria-label',`Pressupost: ${money(state.money)}. Balanç: ${this.income.textContent}. Obrir impostos`);
    const progress=milestoneProgress(state);
    const people=progress.population.toLocaleString('ca-ES');
    this.population.textContent=`♟ ${people}`;
    this.milestoneText.textContent=progress.next?`${progress.current.name} ▸ ${people}/${progress.next.population.toLocaleString('ca-ES')}`:`${progress.current.name} · Màxim`;
    this.progress.value=progress.next?Math.min(1,progress.population/progress.next.population):1;
    this.milestone.setAttribute('aria-label',progress.next?`${progress.current.name}. Propera fita: ${progress.next.name}, ${people} de ${progress.next.population} habitants`:`${progress.current.name}. Fita màxima`);
    this.happiness.update({happiness:state.happiness,gameSeconds});
    this.paintDate(state);
    const count=noticeCount(state);
    this.noticeBadge.textContent=String(count);
    this.notices.setAttribute('aria-label',`Avisos: ${count} pendents`);
    this.notices.title=`${count} avisos pendents · Conflictes, incidències i signatures`;
    for(const [speed,node] of this.speedButtons)node.setAttribute('aria-pressed',String(speed===state.time.speed));
    this.fit();
  }

  /** Drop the lowest priorities first when unusually long numbers need more room. */
  private fit():void {
    if(!this.root.clientWidth)return;
    const optional=[this.milestone,this.populationGroup,this.clock];
    for(const node of optional)node.hidden=false;
    const fits=():boolean=>this.root.scrollWidth<=this.root.clientWidth+1 &&
      [...this.root.children].every(node=>{
        const el=node as HTMLElement;
        return getComputedStyle(el).display==='none'||el.scrollWidth<=el.clientWidth+1;
      }) && (getComputedStyle(this.milestone).display==='none'||this.milestoneText.scrollWidth<=this.milestoneText.clientWidth+1);
    for(const node of optional){if(fits())break;node.hidden=true;}
  }

  private paintDate(state:GameState):void {
    const date=dateOf(state.time.day), weekdays=['Dl','Dt','Dc','Dj','Dv','Ds','Dg'];
    const short=`${weekdays[((Math.floor(state.time.day)%7)+7)%7]} ${date.day}/${date.month}`;
    const status=festivalStatus(state);
    const festival=status.active??(status.daysUntil<=7?status.next:null);
    const festivalText=festival?`${festival.name}${status.active?' · Ara mateix':` · d’aquí a ${status.daysUntil} dies`}`:'';
    const full=`${formatDate(state.time.day)} · ${PERIOD_NAMES[state.time.period]}`;
    this.clock.textContent=`${window.innerWidth<=900?short:window.innerWidth<=1100?`${short} · ${PERIOD_NAMES[state.time.period]}`:full}${festival?' 🎉':''}`;
    this.clock.title=[full,festivalText,'Veure la festa'].filter(Boolean).join(' · ');
    this.clock.setAttribute('aria-label',this.clock.title);
  }

  collapse():void { this.happiness.setExpanded(false); }
  destroy():void { window.removeEventListener('resize',this.resize);this.happiness.destroy();this.root.remove(); }
}
