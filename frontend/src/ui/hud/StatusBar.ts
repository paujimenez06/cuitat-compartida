// Top status bar: money, population, happiness, R/C/T demand, date, festival chip, speed and "skip" (UI-SPEC §1.1).
import type { GameState, Speed, ZoneType } from '../../core/contracts';
import type { EventBus } from '../../core/events';
import { festivalStatus, formatDate } from '../../engine/calendar';
import { element } from '../common';
import { DemandBars } from '../DemandBars';
import { HappinessBar } from '../HappinessBar';
import { PERIOD_NAMES, button, milestoneName, money } from '../shared';
import './status-bar.css';

export interface StatusBarHandlers {
  speed(speed:Speed):void;
  showTaxes():void;
  showFestival():void;
  /** The happiness breakdown opened: the rest of the UI makes room. */
  happinessOpened():void;
}

export class StatusBar {
  readonly root=element('header','game-hud');
  private readonly balance=element('strong');
  private readonly income=element('small');
  private readonly population=element('strong');
  private readonly milestone=element('small');
  private readonly clock=element('span','game-clock');
  private readonly skip=button('Avançar fins a la nit','game-skip');
  private readonly festival:HTMLButtonElement;
  private readonly happiness:HappinessBar;
  private readonly demand=new DemandBars();
  private readonly speedButtons=new Map<Speed,HTMLButtonElement>();
  private state:GameState|null=null;

  constructor(bus:EventBus, handlers:StatusBarHandlers, signal:AbortSignal) {
    this.festival=button('','game-festival',()=>handlers.showFestival());
    this.root.setAttribute('aria-label','Estat de la ciutat');
    const finances=element('div','game-stat');finances.setAttribute('aria-label','Pressupost');
    this.balance.dataset.stat='money';this.income.dataset.stat='income';finances.append(this.balance,this.income);
    finances.setAttribute('role','button');finances.tabIndex=0;finances.title='Impostos i pressupost';finances.classList.add('game-finances');
    finances.addEventListener('click',()=>handlers.showTaxes(),{signal});
    finances.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' ')handlers.showTaxes();},{signal});
    const population=element('div','game-stat');population.setAttribute('aria-label','Població');
    this.population.dataset.stat='population';population.append(this.population,this.milestone);
    const happiness=element('div','game-happiness');
    this.happiness=new HappinessBar(open=>{if(open)handlers.happinessOpened();});
    this.happiness.mount(happiness);
    const demand=element('div','game-demand');demand.id='demand-bars';
    this.demand.mount(demand);
    const speeds=element('div','game-speeds');speeds.setAttribute('role','group');speeds.setAttribute('aria-label','Velocitat del joc');
    for (const [speed,label] of [[0,'⏸'],[1,'▶'],[2,'▶▶'],[4,'▶▶▶']] as const) {
      const node=button(label,'',()=>handlers.speed(speed));node.setAttribute('aria-label',speed===0?'Pausa':`Velocitat ×${speed}`);
      speeds.append(node);this.speedButtons.set(speed,node);
    }
    this.skip.addEventListener('click',()=>{
      const period=this.state?.time.period;
      bus.emit('skipToPeriod',period==='nit'||period==='matinada'?'mati':'nit');
    });
    this.festival.hidden=true;
    this.root.append(finances,population,happiness,demand,this.clock,this.festival,speeds,this.skip);
  }

  update(state:GameState, economy:{net:number}, gameSeconds:number, demand?:Record<ZoneType,number>):void {
    this.state=state;this.balance.textContent=money(state.money);
    if(demand)this.demand.update(demand);
    this.income.textContent=`${economy.net>=0?'+':''}${money(economy.net*60)}/min`;
    this.income.className=economy.net>=0?'cc-up':'cc-down';
    this.population.textContent=`♟ ${state.buildings.reduce((sum,b)=>sum+b.residents,0).toLocaleString('ca-ES')}`;
    this.milestone.textContent=milestoneName(state.milestone);
    this.happiness.update({happiness:state.happiness,gameSeconds});
    this.clock.textContent=`${formatDate(state.time.day)} · ${PERIOD_NAMES[state.time.period]}`;
    // Task 019: festival chip (next festival within two weeks, or the one happening now).
    const status=festivalStatus(state);
    // Short name in the HUD ("Festa Major"), the full one in the tooltip.
    const short=(name:string)=>name.replace(/ de Lleida$/,'');
    const chip=status.active?`🎉 ${short(status.active.name)} · dia ${status.activeDay}/${status.active.durationDays}`
      :status.next&&status.daysUntil<=14?`🎉 ${short(status.next.name)} · ${status.daysUntil===1?'demà':`${status.daysUntil} dies`}`:'';
    const full=status.active?`${status.active.name}: dia ${status.activeDay} de ${status.active.durationDays}`
      :status.next?`${status.next.name} ${status.daysUntil===1?'demà':`d’aquí a ${status.daysUntil} dies`}`:'';
    this.festival.hidden=!chip;this.festival.textContent=chip;this.festival.title=full;this.festival.setAttribute('aria-label',full);this.festival.classList.toggle('is-active',Boolean(status.active));
    for(const [speed,node] of this.speedButtons)node.setAttribute('aria-pressed',String(speed===state.time.speed));
    this.skip.textContent=state.time.period==='nit'||state.time.period==='matinada'?'Avançar fins al matí':'Avançar fins a la nit';
    this.skip.title=this.skip.textContent;
  }

  /** Collapse the happiness breakdown (another panel is opening). */
  collapse():void { this.happiness.setExpanded(false); }

  destroy():void { this.happiness.destroy(); this.demand.destroy(); this.root.remove(); }
}
