import type { Building, CatalogCategory, CatalogItem, Cell, GameState, MapLayerId, NeedWeights, Wealth, Perspective, Policy, Speed, ZoneType } from '../core/contracts';
import { EventBus } from '../core/events';
import { HappinessBar } from './HappinessBar';
import { IndicatorsPanel } from './IndicatorsPanel';
import { ProtagonistCard } from './ProtagonistCard';
import { ForecastBadge, type ForecastBadgeData } from './ForecastBadge';
import { element, meter } from './common';
import { GROUP_LABELS } from './labels';
import { DemandBars } from './DemandBars';
import { festivalStatus, formatDate, boughtPreparations } from '../engine/calendar';
import type { FestivalEvent, Mission, WalkPoint } from '../core/contracts';
import './game.css';
import './missions.css';

const CATEGORIES: Array<[CatalogCategory, string]> = [['roads','Carrers'],['zones','Zones'],['services','Serveis'],['furniture','Mobiliari'],['transport','Transport'],['monuments','Monuments'],['policies','Polítiques']];
const MILESTONES = ['poble','vila','ciutat_petita','ciutat','capital'];
const MILESTONE_NAMES = ['Poble','Vila','Ciutat petita','Ciutat','Capital'];
export const LAYER_NAMES: Record<MapLayerId,string> = {noise:'Soroll',light:'Llum',activity:'Activitat',cleanliness:'Neteja',accessibility:'Accessibilitat',traffic:'Trànsit',landValue:'Valor del sòl',wealth:'Riquesa'};
const WEALTH_NAMES: Record<Wealth,string> = {baixa:'Renda baixa',mitjana:'Renda mitjana',alta:'Renda alta'};
const ZONE_TAX_NAMES: Record<ZoneType,string> = {residential:'Residencial',commercial:'Comercial',work:'Treball'};
const PERIOD_NAMES = {mati:'Matí',tarda:'Tarda',nit:'Nit',matinada:'Matinada'};
const ICONS: Record<string,string> = {carrer:'━',avinguda:'═',vianants:'♟',bike_lane:'♧',residential:'⌂',commercial:'▥',work:'▤',bench:'▰',backrest_bench:'▰',streetlight:'☼',bin:'♜',tree:'♠',small_park:'♣',park:'♣',big_park:'♣',pont_vell:'⌒',paeria:'⌂',mercat_del_pla:'▥',auditori:'♫',bus_stop:'▣',ramp:'◩',public_toilet:'WC',terrace:'☕',playground:'⚑',fountain:'♒',school:'⌂',market:'▥',dog_park:'♧',scooter_parking:'▥',bridge:'⌒',purple_point:'●',civic_center:'⌂',skatepark:'⌁',event_stage:'♫'};
export const money = (value:number):string => `${value.toLocaleString('ca-ES',{maximumFractionDigits:0})} €`;
function button(label:string, className = '', action?:()=>void):HTMLButtonElement {
  const node=element('button',className,label); node.type='button';
  if (action) node.addEventListener('click',action);
  return node;
}
/** Utility button: icon + label; on narrow screens only the icon shows (the label stays as tooltip and accessible name). */
function utilityButton(icon:string, label:string, action:()=>void):HTMLButtonElement {
  const node=button('','game-utility',action);
  const glyph=element('span','u-icon',icon);glyph.setAttribute('aria-hidden','true');
  node.append(glyph,element('span','u-label',label));
  node.setAttribute('aria-label',label);node.title=label;
  return node;
}
export interface UIActions {
  speed(speed:Speed):void;
  save():void;
  reset():void;
  quality():void;
  cancel():void;
  policy(id:string):void;
  mandate():void;
  addBusStop(cell:Cell):void;
  createBus():void;
  removeBus(id:string):void;
  decisionClosed?():void;
  /** Task 020: forecast for some tax rates (income €/min and R/C/T demand), and apply them. */
  previewTaxes?(taxes:Record<ZoneType,number>):TaxPreview;
  setTaxes?(taxes:Record<ZoneType,number>):void;
  /** Task 019: buy a festival preparation; jump to the next festival. */
  buyPreparation?(id:string):void;
  skipToFestival?():void;
  /** Task 015: exploratory walk, undo the last decision, propose an item at a cell. */
  walk?():void;
  undo?():void;
  propose?(itemId:string,cell:Cell):void;
}
export interface MissionCard { mission:Mission; progress:number; count:number; locked:boolean; position:number; total:number }
export interface TaxPreview { incomePerMinute:number; demand:Record<ZoneType,number> }
/** Task 020: economy of the tapped building (supplied by the app). */
export interface BuildingInfo {
  landValue:number; rentEuros:number; incomeEuros:number; wealth:Wealth|null; canPay:boolean; needs:string[];
  /** Task 014: the three main reasons for unhappiness, already with their icon. */
  causes?:string[];
}
export interface DecisionPreview {
  title:string;
  detail:string;
  reason:string|null;
  forecast:ForecastBadgeData;
  confirm():void;
}

/** DOM-only shell: engine commands and data are supplied by the app composition root. */
export class GameUI {
  readonly root=element('div','game-shell');
  private readonly hud=element('header','game-hud');
  private readonly balance=element('strong');
  private readonly income=element('small');
  private readonly population=element('strong');
  private readonly milestone=element('small');
  private readonly clock=element('span','game-clock');
  private readonly skip=button('Avançar fins a la nit','game-skip');
  private readonly festival=button('','game-festival',()=>this.showFestival());
  private festivalSignature='';
  private readonly undoButton=utilityButton('↶','Desfer',()=>this.actions.undo?.());
  private readonly missionCard=element('aside','game-mission');
  private missionOpen=true;
  private readonly toolHint=element('div','game-tool-hint');
  private readonly palette=element('div','game-palette');
  private readonly tabs=element('nav','game-tabs');
  private readonly sheet=element('aside','game-sheet');
  private readonly sheetBody=element('div','game-sheet-body');
  private readonly sheetFooter=element('div','game-sheet-footer');
  private readonly sheetTitle=element('h2');
  private readonly toast=element('div','game-toast');
  private readonly legend=element('div','game-legend');
  private readonly happiness:HappinessBar;
  private readonly indicators=new IndicatorsPanel();
  private readonly person=new ProtagonistCard();
  private readonly forecast=new ForecastBadge();
  private readonly demand=new DemandBars();
  private readonly speedButtons=new Map<Speed,HTMLButtonElement>();
  private state!:GameState;
  private category:CatalogCategory|null='roads';
  private toolId:string|null=null;
  private paletteSignature='';
  private panelKind='';
  private selectedLayer:MapLayerId|null=null;
  private selectedPerspective:Perspective|null=null;
  private protagonistId:string|null=null;
  private toastTimer:ReturnType<typeof setTimeout>|undefined;
  private readonly abort=new AbortController();
  private readonly cleanups:Array<()=>void>=[];
  private readonly qualityButton:HTMLButtonElement;

  constructor(container:HTMLElement, private readonly bus:EventBus,
    private readonly catalog:readonly CatalogItem[], private readonly policies:readonly Policy[],
    readonly actions:UIActions) {
    this.sheet.hidden=true;this.legend.hidden=true;this.toolHint.hidden=true;
    this.toast.setAttribute('role','status');this.toast.setAttribute('aria-live','polite');
    this.hud.setAttribute('aria-label','Estat de la ciutat');
    const finances=element('div','game-stat');finances.setAttribute('aria-label','Pressupost');
    this.balance.dataset.stat='money';this.income.dataset.stat='income';finances.append(this.balance,this.income);
    finances.setAttribute('role','button');finances.tabIndex=0;finances.title='Impostos i pressupost';finances.classList.add('game-finances');
    finances.addEventListener('click',()=>this.showTaxes(),{signal:this.abort.signal});
    finances.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' ')this.showTaxes();},{signal:this.abort.signal});
    const population=element('div','game-stat');population.setAttribute('aria-label','Població');
    this.population.dataset.stat='population';population.append(this.population,this.milestone);
    const happiness=element('div','game-happiness');
    this.happiness=new HappinessBar(open=>{if(open){this.closePanel();this.palette.hidden=true;}});
    this.happiness.mount(happiness);
    const demand=element('div','game-demand');demand.id='demand-bars';
    this.demand.mount(demand);
    const speeds=element('div','game-speeds');speeds.setAttribute('role','group');speeds.setAttribute('aria-label','Velocitat del joc');
    for (const [speed,label] of [[0,'⏸'],[1,'▶'],[2,'▶▶'],[4,'▶▶▶']] as const) {
      const node=button(label,'',()=>actions.speed(speed));node.setAttribute('aria-label',speed===0?'Pausa':`Velocitat ×${speed}`);
      speeds.append(node);this.speedButtons.set(speed,node);
    }
    this.skip.addEventListener('click',()=>bus.emit('skipToPeriod',this.state.time.period==='nit'||this.state.time.period==='matinada'?'mati':'nit'));
    this.festival.hidden=true;
    this.hud.append(finances,population,happiness,demand,this.clock,this.festival,speeds,this.skip);
    const utilities=element('nav','game-utilities');utilities.setAttribute('aria-label','Opcions de partida');
    this.qualityButton=button('◈ Alta','',()=>actions.quality());this.qualityButton.setAttribute('aria-label','Canviar qualitat gràfica');
    utilities.append(utilityButton('✋','Moure',()=>actions.cancel()),this.undoButton,utilityButton('🚶','Marxa',()=>actions.walk?.()),utilityButton('⛏','Enderrocar',()=>{actions.cancel();this.bus.emit('toolSelected',{itemId:'demolish'});}),this.qualityButton,utilityButton('⚖','Balanç del mandat',()=>actions.mandate()),utilityButton('↓','Desar',()=>actions.save()),utilityButton('↻','Partida nova',()=>this.showReset()));
    const panels=element('nav','game-panel-tabs');panels.setAttribute('aria-label','Panells de ciutat');
    for(const [label,kind] of [['Indicadors','indicators'],['Conflictes','conflicts'],['La Xarxa','feed'],['Capes','layers']]){
      panels.append(button(label,'',()=>{
        actions.cancel();
        if(kind==='layers')this.showLayers();else this.showCityPanel(kind,label);
      }));
    }
    this.tabs.setAttribute('aria-label','Menú de construcció');
    for(const [id,label] of CATEGORIES){
      const tab=button(label,'',()=>{actions.cancel();this.closePanels();this.category=this.category===id?null:id;this.renderPalette();});
      tab.dataset.category=id;this.tabs.append(tab);
    }
    const sheetHeader=element('header','game-sheet-header');
    sheetHeader.append(this.sheetTitle,button('×','game-close',()=>{actions.cancel();this.closePanels();}));
    sheetHeader.querySelector('button')!.setAttribute('aria-label','Tancar panell');
    this.sheet.setAttribute('aria-label','Detall de ciutat');this.sheet.append(sheetHeader,this.sheetBody,this.sheetFooter);
    this.undoButton.disabled=true;this.undoButton.title='No hi ha res per desfer';
    this.missionCard.hidden=true;this.missionCard.setAttribute('aria-live','polite');
    this.root.append(this.hud,utilities,panels,this.legend,this.missionCard,this.palette,this.tabs,this.toolHint,this.sheet,this.toast);
    container.append(this.root);
    window.addEventListener('keydown',event=>{if(event.key==='Escape'){actions.cancel();this.closePanels();this.category=null;this.renderPalette();}}, {signal:this.abort.signal});
    this.cleanups.push(bus.on('layerSelected',value=>{this.selectedLayer=value;}),bus.on('perspectiveSelected',value=>{this.selectedPerspective=value;}));
    this.cleanups.push(bus.on('toolSelected',({itemId})=>{this.toolId=itemId;this.closePanels();this.palette.hidden=Boolean(itemId);this.toolHint.hidden=!itemId;
      this.toolHint.textContent=itemId ? `${catalog.find(item=>item.id===itemId)?.name??(itemId==='bus_line'?'Línia de bus':itemId==='demolish'?'Enderrocar':'Treure zona')} · ${itemId==='demolish'?'Toca un element, un edifici o un carrer (arrossega per a diversos trams)':catalog.find(item=>item.id===itemId)?.placement==='sidewalk'?'Toca un carrer (o arrossega-hi per posar-ne una filera) o un parc':'Tria una casella'} · Esc per sortir` : '';this.renderPalette();}));
  }

  update(state:GameState, economy:{net:number}, needs:Record<string,NeedWeights>, gameSeconds:number, demand?:Record<ZoneType,number>):void {
    this.state=state;this.balance.textContent=money(state.money);
    if(demand)this.demand.update(demand);
    this.income.textContent=`${economy.net>=0?'+':''}${money(economy.net*60)}/min`;
    this.income.className=economy.net>=0?'cc-up':'cc-down';
    this.population.textContent=`♟ ${state.buildings.reduce((sum,b)=>sum+b.residents,0).toLocaleString('ca-ES')}`;
    this.milestone.textContent=MILESTONE_NAMES[MILESTONES.indexOf(state.milestone)];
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
    const festivalSignature=`${chip}|${(state.preparations??[]).join(',')}|${Math.floor(state.money/50)}`;
    if(this.panelKind==='festival'&&festivalSignature!==this.festivalSignature)this.showFestival();
    this.festivalSignature=festivalSignature;
    for(const [speed,node] of this.speedButtons)node.setAttribute('aria-pressed',String(speed===state.time.speed));
    this.skip.textContent=state.time.period==='nit'||state.time.period==='matinada'?'Avançar fins al matí':'Avançar fins a la nit';
    this.skip.title=this.skip.textContent;
    this.root.classList.toggle('is-night',state.time.period==='nit'||state.time.period==='matinada');
    if(this.panelKind==='indicators')this.indicators.update(state.indicators);
    if(this.panelKind==='protagonist'){
      const protagonist=state.protagonists.find(p=>p.id===this.protagonistId);
      if(protagonist&&needs[protagonist.id])this.person.update({protagonist,needs:needs[protagonist.id]});
    }
    const signature=state.milestone+state.activePolicies.map(p=>p.id).join(',')+state.busLines.map(line=>line.id).join(',');
    if(signature!==this.paletteSignature){this.paletteSignature=signature;this.renderPalette();}
  }
  setToolHint(text:string):void{this.toolHint.textContent=text;this.toolHint.hidden=!text;}
  setQuality(low:boolean):void{this.qualityButton.textContent=low?'◈ Baixa':'◈ Alta';this.qualityButton.setAttribute('aria-pressed',String(low));}
  notify(text:string):void{clearTimeout(this.toastTimer);this.toast.textContent=text;this.toast.classList.add('visible');this.toastTimer=setTimeout(()=>this.toast.classList.remove('visible'),3200);}
  private unlocked(milestone:string):boolean{return MILESTONES.indexOf(this.state.milestone)>=MILESTONES.indexOf(milestone);}
  private renderPalette():void{
    if(!this.state)return;
    for(const node of this.tabs.querySelectorAll<HTMLButtonElement>('button'))node.setAttribute('aria-pressed',String(node.dataset.category===this.category));
    this.palette.replaceChildren();
    this.palette.hidden=!this.category||!this.sheet.hidden||Boolean(this.toolId);
    if(!this.category)return;
    const entries=this.category==='policies'?this.policies:this.catalog.filter(item=>item.category===this.category);
    for(const entry of entries){
      const policy=this.category==='policies'?entry as Policy:null;
      const item=policy?null:entry as CatalogItem;
      const locked=!this.unlocked(entry.unlockMilestone);
      const active=Boolean(policy&&this.state.activePolicies.some(p=>p.id===policy.id));
      const cost=policy?`${money(policy.costPerMinute-policy.incomePerMinute)}/min`:money(item!.cost);
      const node=button('','game-catalog-item',()=>{
        if(locked){this.notify(`Es desbloqueja a ${MILESTONE_NAMES[MILESTONES.indexOf(entry.unlockMilestone)]}.`);return;}
        if(policy){this.actions.policy(policy.id);return;}
        if(item!.id==='bridge'){
          this.notify('Tria Carrer i traça una línia sobre el riu; cada casella de pont costa '+money(item!.cost)+'.');
          this.bus.emit('toolSelected',{itemId:'carrer'});return;
        }
        this.bus.emit('toolSelected',{itemId:entry.id});
      });
      node.setAttribute('aria-disabled',String(locked));
      if(policy){node.setAttribute('role','switch');node.setAttribute('aria-checked',String(active));}
      else node.setAttribute('aria-pressed',String(entry.id===this.toolId));
      node.append(element('span','game-catalog-icon',policy?(active?'●':'○'):ICONS[entry.id]??'◆'),element('span','game-catalog-name',entry.name),element('small','',(item&&(item.size.width>1||item.size.height>1)?`${item.size.width}×${item.size.height} · `:'')+(locked?`${cost} · 🔒 ${MILESTONE_NAMES[MILESTONES.indexOf(entry.unlockMilestone)]}`:cost)));
      if(item?.description)node.title=item.description;
      this.palette.append(node);
    }
    if(this.category==='zones')this.palette.append(button('Treure zona','game-catalog-item',()=>this.bus.emit('toolSelected',{itemId:'unpaint_zone'})));
    if(this.category==='transport'){
      const line=button('Línia de bus','game-catalog-item',()=>{
        if(!this.unlocked('vila')){this.notify('Es desbloqueja a Vila.');return;}
        this.bus.emit('toolSelected',{itemId:'bus_line'});
      });
      line.setAttribute('aria-disabled',String(!this.unlocked('vila')));
      line.append(element('small','',this.unlocked('vila')?'Tria parades en ordre':'🔒 Vila'));
      this.palette.prepend(line);
      if(this.state.busLines.length)this.palette.append(button(`Les línies (${this.state.busLines.length})`,'game-catalog-item',()=>this.bus.emit('toolSelected',{itemId:'bus_line'})));
    }
  }
  closePanel():void{if(this.panelKind==='decision')this.actions.decisionClosed?.();this.indicators.destroy();this.person.destroy();this.forecast.destroy();this.sheet.hidden=true;this.sheetBody.replaceChildren();this.sheetFooter.replaceChildren();this.panelKind='';this.protagonistId=null;}
  closePanels():void{this.happiness.setExpanded(false);this.closePanel();}
  private openSheet(title:string,kind:string):void{this.closePanels();this.sheetTitle.textContent=title;this.panelKind=kind;this.sheet.hidden=false;this.palette.hidden=true;}
  showDecision(preview:DecisionPreview):void{
    this.openSheet(preview.title,'decision');this.toolHint.hidden=true;
    this.sheetBody.append(element('p','game-decision-detail',preview.detail));
    this.forecast.mount(this.sheetBody);this.forecast.update(preview.forecast);
    if(preview.reason)this.sheetBody.append(element('p','game-error',preview.reason));
    const confirm=button('Confirmar','game-primary',preview.confirm);confirm.disabled=Boolean(preview.reason);
    this.sheetFooter.append(button('Cancel·lar','',()=>this.actions.cancel()),confirm);
  }
  showBusEditor(stops:readonly Cell[]):void{
    this.openSheet('Línia de bus','transport');this.toolHint.hidden=true;
    this.sheetBody.append(element('p','game-decision-detail','Toca carrers o parades de bus en ordre.'));
    const select=element('select');select.setAttribute('aria-label','Parada disponible');
    for(const road of [...this.state.roads].filter(road=>road.type!=='vianants').sort((a,b)=>a.cell.y-b.cell.y||a.cell.x-b.cell.x))
      select.append(new Option(`Carrer ${road.cell.x}, ${road.cell.y}`,`${road.cell.x},${road.cell.y}`));
    this.sheetBody.append(select,button('Afegir parada','',()=>{const [x,y]=select.value.split(',').map(Number);this.actions.addBusStop({x,y});}));
    const list=element('ol','game-bus-stops');
    for(const stop of stops)list.append(element('li','',`Parada ${list.children.length+1} · ${stop.x}, ${stop.y}`));
    this.sheetBody.append(list,element('h3','','Les línies de la ciutat'));
    for(const line of this.state.busLines){
      const row=element('div','game-bus-line');row.append(element('span','',`${line.name} · ${line.stops.length} parades`));
      const remove=button('Eliminar','',()=>this.actions.removeBus(line.id));remove.setAttribute('aria-label',`Eliminar ${line.name}`);row.append(remove);this.sheetBody.append(row);
    }
    if(!this.state.busLines.length)this.sheetBody.append(element('p','cc-note','Encara no hi ha cap línia.'));
    const create=button('Crear línia','game-primary',()=>this.actions.createBus());create.disabled=stops.length<2;
    this.sheetFooter.append(button('Cancel·lar','',()=>this.actions.cancel()),create);
  }
  showProtagonist(id:string):void{this.openSheet('El veïnat','protagonist');this.protagonistId=id;this.person.mount(this.sheetBody);}
  showBuilding(building:Building,info?:BuildingInfo):void{
    this.openSheet('Un lloc de la ciutat','building');
    const zone={residential:'Residencial',commercial:'Comercial',work:building.density===1?'Taller':'Oficines'}[building.zone];
    this.sheetBody.append(element('h3','',`${zone} · nivell ${building.density}`),element('p','',`${building.residents} habitants · ${building.jobs} llocs de treball`),meter('Satisfacció',building.satisfaction));
    if(!info)return;
    this.sheetBody.append(meter('Valor del sòl',info.landValue));
    const money=(value:number)=>`${value.toLocaleString('ca-ES')} €/mes`;
    if(building.zone==='residential'){
      const rows=element('dl','game-building-economy');
      for(const [label,value] of [['Lloguer',money(info.rentEuros)],['Ingressos de la llar',money(info.incomeEuros)],['Llars',info.wealth?WEALTH_NAMES[info.wealth]:'—']])rows.append(element('dt','',label),element('dd','',value));
      this.sheetBody.append(rows);
      if(!info.canPay)this.sheetBody.append(element('p','game-error','Moltes llars no poden pagar el lloguer: algunes hauran de marxar.'));
      if(info.causes?.length){
        const why=element('ul','game-building-needs');
        for(const cause of info.causes)why.append(element('li','',cause));
        this.sheetBody.append(element('h4','',building.satisfaction<60?'Per què no estan contents?':'El que més els preocupa'),why);
      }
      const title=element('h4','',info.needs.length?'Què li falta per pujar de nivell':'Pot pujar de nivell');
      const list=element('ul','game-building-needs');
      for(const need of info.needs)list.append(element('li','',need));
      this.sheetBody.append(title,list);
    } else this.sheetBody.append(element('p','',`Sou: ${money(info.incomeEuros)} per lloc de treball`));
  }
  /** Task 015: label of the decision that "Desfer" would undo (null = nothing to undo). */
  setUndo(label:string|null):void{this.undoButton.disabled=!label;this.undoButton.title=label?`Desfer: ${label}`:'No hi ha res per desfer';}
  /** Task 015: the current tutorial mission (null hides the card). */
  setMission(card:MissionCard|null):void{
    this.missionCard.hidden=!card;
    if(!card)return;
    const head=button(`${this.missionOpen?'▾':'▸'} Missió ${card.position}/${card.total} · ${card.mission.title}`,'game-mission-head',()=>{this.missionOpen=!this.missionOpen;this.setMission(card);});
    head.setAttribute('aria-expanded',String(this.missionOpen));
    this.missionCard.replaceChildren(head);
    if(!this.missionOpen)return;
    const bar=element('div','game-mission-bar');const fill=element('i');fill.style.width=`${Math.round(100*card.progress/card.count)}%`;bar.append(fill);
    this.missionCard.append(element('p','',card.mission.text),
      element('p','cc-note',card.locked?`🔒 Es desbloqueja més endavant (${card.mission.unlockMilestone.replace('_',' ')}).`:`💡 ${card.mission.hint}`),
      bar,element('small','',`${card.progress}/${card.count} · Recompensa ${money(card.mission.reward)}`));
  }
  /** Task 015: result of the exploratory walk, with a "Proposar" button for each suggestion. */
  showWalk(name:string,summary:string,points:readonly WalkPoint[],itemName:(id:string)=>string):void{
    this.openSheet(`Marxa exploratòria · ${name}`,'walk');this.toolHint.hidden=true;
    this.sheetBody.append(element('p','cc-note','Caminem de nit pel seu camí de tornada a casa. Són percepcions d’una persona, no un diagnòstic del barri.'),element('blockquote','game-walk-summary',summary));
    const list=element('ul','game-walk-points');
    for(const point of points){
      const row=element('li',point.feeling==='unsafe'?'is-unsafe':'is-safe');
      row.append(element('strong','',point.feeling==='unsafe'?'⚠️ Insegur':point.feeling==='safe'?'✅ Segur':'🙂 Còmode'),element('p','',point.reason));
      if(point.proposalItemId)row.append(button(`Proposar: ${itemName(point.proposalItemId)}`,'',()=>this.actions.propose?.(point.proposalItemId!,point.cell)));
      list.append(row);
    }
    this.sheetBody.append(points.length?list:element('p','cc-note','Cap punt destacat en aquest recorregut.'));
    this.sheetFooter.append(button('Tancar','game-primary',()=>this.actions.cancel()));
  }
  /** Task 019: the coming (or current) festival, its preparations with winners ▲ and losers ▼, and the jump button. */
  showFestival():void{
    const status=festivalStatus(this.state);
    const event:FestivalEvent|null=status.active??status.next;
    if(!event)return;
    this.openSheet(event.name,'festival');this.toolHint.hidden=true;
    const when=status.active?`Ara mateix · dia ${status.activeDay} de ${event.durationDays}`:`Comença ${status.daysUntil===1?'demà':`d’aquí a ${status.daysUntil} dies`} (${formatDate(this.state.time.day+status.daysUntil)})`;
    this.sheetBody.append(element('p','game-decision-detail',when),element('p','',event.description));
    const bought=new Set(boughtPreparations(this.state,event).map(entry=>entry.id));
    const open=status.preparing?.id===event.id;
    this.sheetBody.append(element('h4','','Preparatius'));
    if(!open)this.sheetBody.append(element('p','cc-note','Es podran contractar la setmana abans de la festa.'));
    for(const preparation of event.preparations){
      const card=element('div','game-preparation');
      const groups=element('p','game-preparation-groups');
      for(const [id,delta] of Object.entries(preparation.effects.groupDeltas).sort((a,b)=>(b[1]??0)-(a[1]??0)))
        groups.append(element('span',(delta??0)>0?'cc-up':'cc-down',`${GROUP_LABELS[id as keyof typeof GROUP_LABELS]} ${(delta??0)>0?'▲':'▼'}`));
      const action=bought.has(preparation.id)?element('strong','cc-up','✓ Contractat')
        :button(`Contractar · ${money(preparation.cost)}`,'',()=>this.actions.buyPreparation?.(preparation.id));
      if(action instanceof HTMLButtonElement)action.disabled=!open||this.state.money<preparation.cost;
      card.append(element('strong','',preparation.name),element('p','',preparation.description),groups,action);
      this.sheetBody.append(card);
    }
    if(!status.active&&this.actions.skipToFestival)this.sheetFooter.append(button('Avançar fins a la festa','game-primary',()=>{this.closePanels();this.actions.skipToFestival!();}));
  }
  /** Task 020: one slider per zone, with the forecast ▲▼ against the current rates before applying. */
  showTaxes():void{
    if(!this.actions.previewTaxes||!this.actions.setTaxes)return;
    this.openSheet('Impostos','taxes');this.toolHint.hidden=true;
    const current={residential:10,commercial:10,work:10,...(this.state.taxes??{})};
    const next={...current};
    const base=this.actions.previewTaxes(current);
    const forecast=element('div','game-tax-forecast');forecast.setAttribute('aria-live','polite');
    const arrow=(delta:number,good:boolean)=>Math.abs(delta)<0.5?'=':(delta>0)===good?'▲':'▼';
    const update=()=>{
      const preview=this.actions.previewTaxes!(next);
      const income=preview.incomePerMinute-base.incomePerMinute;
      forecast.replaceChildren(element('p','',`Ingressos: ${arrow(income,true)} ${income>=0?'+':''}${Math.round(income)} €/min`));
      for(const zone of ['residential','commercial','work'] as const){
        const delta=preview.demand[zone]-base.demand[zone];
        forecast.append(element('p','',`Demanda ${ZONE_TAX_NAMES[zone].toLowerCase()}: ${arrow(delta,true)} ${delta>=0?'+':''}${Math.round(delta)}`));
      }
      apply.disabled=JSON.stringify(next)===JSON.stringify(current);
    };
    for(const zone of ['residential','commercial','work'] as const){
      const label=element('label','game-select-label',ZONE_TAX_NAMES[zone]);
      const value=element('output','',`${next[zone]} %`);
      const slider=element('input');slider.type='range';slider.min='0';slider.max='25';slider.step='1';slider.value=String(next[zone]);
      slider.setAttribute('aria-label',`Impost ${ZONE_TAX_NAMES[zone].toLowerCase()}`);
      slider.addEventListener('input',()=>{next[zone]=Number(slider.value);value.textContent=`${next[zone]} %`;update();});
      label.append(slider,value);this.sheetBody.append(label);
    }
    this.sheetBody.append(forecast,element('p','cc-note','Més impostos donen més ingressos però menys ganes de venir a viure o obrir negocis. Les llars amb més renda paguen més.'));
    const apply=button('Aplicar','game-primary',()=>{this.actions.setTaxes!({...next});this.closePanels();});
    this.sheetFooter.append(button('Cancel·lar','',()=>this.closePanels()),apply);
    update();
  }
  private readonly panelProviders:Record<string,(body:HTMLElement)=>void>={};
  /** Let the game fill the Conflictes / La Xarxa tabs (convivencia, task 008). */
  setPanelProvider(kind:string,fill:(body:HTMLElement)=>void):void{this.panelProviders[kind]=fill;}
  /** Open the side sheet with custom content (conflict, incident and petition cards). */
  openCustomSheet(title:string,kind:string,fill:(body:HTMLElement)=>void):void{this.openSheet(title,kind);this.toolHint.hidden=true;fill(this.sheetBody);}
  private showCityPanel(kind:string,title:string):void{
    this.openSheet(title,kind);
    if(kind==='indicators'){this.indicators.mount(this.sheetBody);this.indicators.update(this.state.indicators);}
    else if(this.panelProviders[kind])this.panelProviders[kind](this.sheetBody);
    else this.sheetBody.append(element('p','game-empty',kind==='conflicts'?'No hi ha conflictes per mostrar. Aquí podràs escoltar les veus del veïnat.':'La Xarxa del Barri és a punt. Les primeres publicacions apareixeran aviat.'));
  }
  private showLayers():void{
    this.openSheet('Veure la ciutat','layers');
    const label=element('label','game-select-label','Capes de la ciutat');const layers=element('select');layers.setAttribute('aria-label','Capa de la ciutat');
    layers.append(new Option('Sense capa',''));
    for(const [id,name] of Object.entries(LAYER_NAMES))layers.append(new Option(name,id));
    const perspectiveLabel=element('label','game-select-label','Veure la ciutat com…');const perspectives=element('select');perspectives.setAttribute('aria-label','Veure la ciutat com…');
    perspectives.append(new Option('Tria una mirada',''));
    for(const [id,name] of Object.entries(GROUP_LABELS))perspectives.append(new Option(name,`colectivo:${id}`));
    for(const p of this.state.protagonists)perspectives.append(new Option(p.name,`protagonist:${p.id}`));
    layers.value=this.selectedLayer??'';
    perspectives.value=this.selectedPerspective?`${this.selectedPerspective.kind}:${this.selectedPerspective.id}`:'';
    layers.addEventListener('change',()=>{perspectives.value='';this.bus.emit('perspectiveSelected',null);this.bus.emit('layerSelected',(layers.value||null) as MapLayerId|null);});
    perspectives.addEventListener('change',()=>{layers.value='';this.bus.emit('layerSelected',null);const [kind,id]=perspectives.value.split(':');this.bus.emit('perspectiveSelected',id?{kind,id} as Perspective:null);});
    label.append(layers);perspectiveLabel.append(perspectives);this.sheetBody.append(label,perspectiveLabel,element('p','cc-note','Cada mirada pondera les necessitats de manera diferent.'));
  }
  setLegend(title:string|null,inverted=false):void{
    this.legend.hidden=!title;
    this.legend.replaceChildren(element('strong','',title??''),element('span','',inverted?'Menys':'Pitjor'),element('i',inverted?'inverted':''),element('span','',inverted?'Més':'Millor'));
  }
  private showReset():void{
    this.actions.cancel();this.openSheet('Començar una partida nova?','reset');
    this.sheetBody.append(element('p','','La partida desada se substituirà. Vols tornar al poble inicial?'));
    this.sheetFooter.append(button('Continuar jugant','',()=>this.closePanels()),button('Començar de nou','game-primary',()=>{this.closePanels();this.actions.reset();}));
  }
  destroy():void{this.abort.abort();clearTimeout(this.toastTimer);for(const off of this.cleanups)off();this.closePanels();this.happiness.destroy();this.demand.destroy();this.root.remove();}
}
