// Composition root of the game UI (task 021): builds the screen regions and wires the components.
// Its public API is what app.ts uses; each part lives in its own folder (hud/, toolbar/, layers/, panels/, notify/, missions/).
import type { Building, CatalogCategory, CatalogItem, Cell, GameState, NeedWeights, Policy, WalkPoint, ZoneType } from '../core/contracts';
import type { EventBus } from '../core/events';
// CSS order matters (same cascade as the old game.css): shared components, then the shell, then each part.
import './common';
import './layout/shell.css';
import { StatusBar } from './hud/StatusBar';
import { MenuPanel } from './panels/MenuPanel';
import { NoticesPanel } from './panels/NoticesPanel';
import { MilestonePanel } from './panels/MilestonePanel';
import { Shell } from './layout/Shell';
import { Legend } from './layers/Legend';
import { LayerRail } from './layers/LayerRail';
import { MissionCard as MissionCardView } from './missions/MissionCard';
import { Toasts } from './notify/Toasts';
import { PanelHost, type PanelOptions } from './panels/PanelHost';
import type { PanelContext } from './panels/context';
import { showDecision } from './panels/DecisionPanel';
import { showBusEditor } from './panels/BusPanel';
import { showBuilding } from './panels/BuildingPanel';
import { ProtagonistPanel } from './panels/ProtagonistPanel';
import { showWalk } from './panels/WalkPanel';
import { FestivalPanel } from './panels/FestivalPanel';
import { showTaxes } from './panels/TaxesPanel';
import { AI_HELP_EVENT } from './ai/AiBadge';
import { fillAiHelp } from './ai/AiHelp';
import { showReset } from './panels/ResetPanel';
import { CityPanel } from './panels/CityPanel';
import { AssetDrawer } from './toolbar/AssetDrawer';
import { Toolbar } from './toolbar/Toolbar';
import type { BuildingInfo, DecisionPreview, MissionCard, NoticeOptions, UIActions } from './shared';
import './styles/tokens.css';
import './styles/game-skin.css';
import './styles/a11y.css';
import { applyA11y, loadA11y } from './settings/a11y';

export { LAYER_NAMES, money } from './shared';
export type { BuildingInfo, DecisionPreview, MissionCard, NoticeOptions, NoticePriority, TaxPreview, UIActions } from './shared';

export class GameUI {
  private readonly shell=new Shell();
  readonly root=this.shell.root;
  private readonly abort=new AbortController();
  private readonly cleanups:Array<()=>void>=[];
  private readonly status:StatusBar;
  private readonly menu:MenuPanel;
  private readonly notices=new NoticesPanel();
  private readonly milestones:MilestonePanel;
  private readonly toolbar:Toolbar;
  private readonly drawer:AssetDrawer;
  private readonly panels:PanelHost;
  private readonly legend=new Legend();
  private readonly layers:LayerRail;
  private readonly mission=new MissionCardView();
  private readonly toasts=new Toasts(4000,()=>this.showNotices());
  private readonly protagonist=new ProtagonistPanel();
  private readonly festival=new FestivalPanel();
  private readonly city=new CityPanel();
  private readonly ctx:PanelContext;
  private state!:GameState;
  /** Opens on Carrers for the first mission; the jury demo (?demo) starts with a clean screen. */
  private category:CatalogCategory|null=typeof location!=='undefined'&&new URLSearchParams(location.search).has('demo')?null:'roads';
  private toolId:string|null=null;
  private paletteSignature='';

  constructor(container:HTMLElement, bus:EventBus,
    private readonly catalog:readonly CatalogItem[], policies:readonly Policy[],
    readonly actions:UIActions) {
    const signal=this.abort.signal;
    applyA11y(loadA11y()); // Task 029: saved accessibility settings
    this.ctx={actions,state:()=>this.state,open:(kind,title,options)=>this.openPanel(kind,title,options),
      onClose:cleanup=>this.panels.onClose(cleanup),closePanels:()=>this.closePanels(),hideToolHint:()=>this.toolbar.hideHint()};
    this.milestones=new MilestonePanel(catalog,policies);
    this.menu=new MenuPanel(bus,{indicators:()=>this.city.show(this.ctx,'indicators','Indicadors de la ciutat'),milestones:()=>this.milestones.show(this.ctx),reset:()=>showReset(this.ctx),aiHelp:()=>this.showAiHelp()});
    this.status=new StatusBar(bus,{speed:speed=>actions.speed(speed),showTaxes:()=>this.showTaxes(),showFestival:()=>this.showFestival(),
      happinessOpened:()=>{this.closePanel();this.drawer.hide();},showMenu:()=>this.menu.show(this.ctx),showNotices:()=>this.showNotices(),showMilestones:()=>this.milestones.show(this.ctx)},signal);
    this.toolbar=new Toolbar({
      category:id=>{actions.cancel();this.closePanels();this.category=this.category===id?null:id;this.renderPalette();},
      move:()=>actions.cancel(),undo:()=>actions.undo?.(),walk:()=>actions.walk?.(),
      demolish:()=>{actions.cancel();bus.emit('toolSelected',{itemId:'demolish'});},
      quality:()=>actions.quality(),mandate:()=>actions.mandate(),save:()=>actions.save(),reset:()=>showReset(this.ctx)});
    this.drawer=new AssetDrawer(bus,catalog,policies,{policy:id=>actions.policy(id),notify:text=>this.notify(text),warn:text=>this.warn(text),dismiss:()=>{this.category=null;this.toolbar.setCategory(null);}});
    this.panels=new PanelHost(()=>{actions.cancel();this.closePanels();});
    this.layers=new LayerRail(bus,()=>this.toggleLayers());
    // Same DOM (and stacking) order as before the split.
    // Task 023: the utility row is gone (its options live in the ☰ menu, task 022; Desfer and Enderrocar in the toolbar).
    this.shell.mount('top',this.status.root);
    this.shell.mount('left',this.layers.root,this.legend.root);
    this.shell.mount('overlay',this.mission.root);
    this.shell.mount('bottom',this.drawer.root,this.toolbar.tabs,this.toolbar.hint);
    this.shell.mount('right',this.panels.root);
    this.shell.mount('toasts',this.toasts.root);
    container.append(this.root);
    // Keyboard shortcuts (Esc included) live in app/shortcuts.ts (task 027).
    // Task 031: any "Com funciona la IA →" link (cards, feed, assembly) opens the explanation page.
    window.addEventListener(AI_HELP_EVENT,()=>this.showAiHelp(),{signal});
    this.cleanups.push(()=>this.layers.destroy());
    this.cleanups.push(bus.on('feedPosted',()=>this.notices.invalidate()));
    this.cleanups.push(bus.on('toolSelected',({itemId})=>{this.toolId=itemId;this.closePanels();this.drawer.root.hidden=Boolean(itemId);this.toolbar.hint.hidden=!itemId;
      this.toolbar.hint.textContent=itemId?this.toolHintFor(itemId):'';this.renderPalette();}));
  }

  update(state:GameState, economy:{net:number}, needs:Record<string,NeedWeights>, gameSeconds:number, demand?:Record<ZoneType,number>):void {
    this.state=state;
    this.layers.update(state);
    this.status.update(state,economy,gameSeconds,demand);
    this.menu.refresh(this.ctx,this.panels.current()==='menu');
    this.milestones.refresh(this.ctx,this.panels.current()==='milestones');
    this.notices.refresh(this.ctx,this.panels.current()==='notices');
    if(demand)this.drawer.updateDemand(demand);
    this.festival.refresh(this.ctx,state,this.panels.current()==='festival');
    this.root.classList.toggle('is-night',state.time.period==='nit'||state.time.period==='matinada');
    if(this.panels.current()==='indicators')this.city.update(state);
    if(this.panels.current()==='protagonist')this.protagonist.update(state,needs);
    const signature=state.milestone+state.activePolicies.map(p=>p.id).join(',')+state.busLines.map(line=>line.id).join(',');
    if(signature!==this.paletteSignature){this.paletteSignature=signature;this.renderPalette();}
  }
  /** Open the notices hub (also used by conflict toasts, task 026). */
  showNotices():void{this.actions.cancel();this.notices.show(this.ctx);}
  setToolHint(text:string):void{this.toolbar.setHint(text);}
  setQuality(low:boolean):void{this.toolbar.setQuality(low);this.menu.setQuality(low);}
  notify(text:string, options?:NoticeOptions):void{this.toasts.push(text,options);}
  /** Drop a notice that no longer holds (its conflict was resolved before it was read). */
  forgetNotice(text:string):void{this.toasts.dismissText(text);}
  /** Task 037: the player tried something that is not allowed — ⛔ notice at once and a short buzz on phones. */
  warn(text:string):void{this.toasts.push(text,{priority:'warning'});try{navigator.vibrate?.(35);}catch{/* not supported */}}
  closePanel():void{this.panels.close();}
  closePanels():void{this.status.collapse();this.closePanel();}
  /** Task 021: close the side panel, the category drawer and the layers (Esc). */
  closeAll():void{this.closePanels();this.layers.close();this.category=null;this.renderPalette();}
  /** Task 021: open or close the layers (key L, task 027; the left rail, task 024). */
  toggleLayers():void{if(this.layers.isOpen())this.layers.close();else this.showLayers();}
  showDecision(preview:DecisionPreview):void{showDecision(this.ctx,preview,this.catalog);}
  showBusEditor(stops:readonly Cell[]):void{showBusEditor(this.ctx,stops);}
  showProtagonist(id:string):void{this.protagonist.show(this.ctx,id);}
  showBuilding(building:Building,info?:BuildingInfo):void{showBuilding(this.ctx,building,info);}
  /** Task 015: label of the decision that "Desfer" would undo (null = nothing to undo). */
  setUndo(label:string|null):void{this.toolbar.setUndo(label);}
  /** Task 015: the current tutorial mission (null hides the card). */
  setMission(card:MissionCard|null):void{this.mission.set(card);}
  showWalk(name:string,summary:string,points:readonly WalkPoint[],itemName:(id:string)=>string):void{showWalk(this.ctx,name,summary,points,itemName);}
  showFestival():void{this.festival.show(this.ctx);}
  showTaxes():void{showTaxes(this.ctx);}
  /** Task 031 (JURAT E1): "Com funciona la IA" (Ajuda in the ☰ menu, and every "Per què?"). */
  showAiHelp():void{const {body}=this.openPanel('ai-help','Com funciona la IA',{icon:'✦',subtitle:'Transparència'});this.toolbar.hideHint();fillAiHelp(body);}
  /** Let the game fill the Conflictes / La Xarxa panels (convivencia, task 008). */
  setPanelProvider(kind:string,fill:(body:HTMLElement)=>void):void{this.city.setProvider(kind,fill);this.notices.setProvider(kind,fill);}
  /** Open the side panel with custom content (conflict, incident and petition cards). */
  openCustomSheet(title:string,kind:string,fill:(body:HTMLElement)=>void):void{const {body}=this.openPanel(kind,title);this.toolbar.hideHint();fill(body);}
  setLegend(title:string|null,inverted=false):void{this.legend.set(title,inverted);}
  destroy():void{this.abort.abort();this.toasts.destroy();for(const off of this.cleanups)off();this.closePanels();this.status.destroy();this.drawer.destroy();this.toolbar.destroy();this.root.remove();}

  // Opening replaces the current panel at once (no exit animation between two panels).
  private openPanel(kind:string,title:string,options?:PanelOptions){this.status.collapse();const slots=this.panels.open(kind,title,options);this.drawer.hide();return slots;}
  private showLayers():void{this.actions.cancel();this.closePanels();this.drawer.hide();this.layers.update(this.state);this.layers.open();}
  private renderPalette():void{
    if(!this.state)return;
    this.toolbar.setCategory(this.category);
    this.drawer.render({state:this.state,category:this.category,toolId:this.toolId,panelOpen:this.panels.isOpen()});
  }
  private toolHintFor(itemId:string):string{
    const item=this.catalog.find(entry=>entry.id===itemId);
    const name=item?.name??(itemId==='bus_line'?'Línia de bus':itemId==='demolish'?'Enderrocar':'Treure zona');
    const how=itemId==='demolish'?'Toca un element, un edifici o un carrer (arrossega per a diversos trams)'
      :item?.placement==='sidewalk'?'Toca un carrer (o arrossega-hi per posar-ne una filera) o un parc':'Tria una casella';
    return `${name} · ${how} · Esc per sortir`;
  }
}
