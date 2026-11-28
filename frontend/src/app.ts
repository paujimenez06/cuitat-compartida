import { balance, catalog, map, policies } from './config';
import type { BuildPreview, CatalogItem, Cell, LayerId, Perspective, ViewAdapter } from './core/contracts';
import { EventBus } from './core/events';
import { Engine, buyRoad, forecastBuild, perspectiveHeatmap, serialize, SAVE_KEY } from './engine';
import { straightLine } from './engine/grid';
import { ThreeView } from './render/ThreeView';
import { GameUI, LAYER_NAMES, money } from './ui/GameUI';
import { assessPlacement, cellKey, isUnlocked } from './app/build';
import { GROUP_LABELS } from './ui/labels';

export interface GameSession { engine:Engine; bus:EventBus; view:ViewAdapter; dispose():void }

/** Composition root: simulation changes use the public engine API and shared events. */
export function startGame():GameSession {
  const stage=document.querySelector<HTMLElement>('#stage')!;
  const overlay=document.querySelector<HTMLElement>('#ui')!;
  const baseMap=structuredClone(map);
  const bus=new EventBus();
  const engine=new Engine(baseMap,undefined,bus);
  const initialSave=serialize(engine.state);
  const storage={getItem:(key:string)=>window.localStorage.getItem(key),setItem:(key:string,value:string)=>window.localStorage.setItem(key,value)};
  let loadNotice='';
  try {
    const saved=storage.getItem(SAVE_KEY);
    if(saved!==null)loadNotice=engine.loadGame(storage)?'Continuem la partida desada.':'No s’ha pogut llegir la partida. Comencem de nou.';
  } catch {
    engine.loadGame({getItem:()=>initialSave,setItem:()=>{}});
    loadNotice='No s’ha pogut carregar la partida. Comencem de nou.';
  }
  const view:ViewAdapter=new ThreeView();
  view.initialize(stage,baseMap);
  let tool:CatalogItem|null=null;
  let pending:{item:CatalogItem;cells:Cell[]}|null=null;
  let pendingPreview:BuildPreview|null=null;
  let offDrag:(()=>void)|null=null;
  let layer:LayerId|null=null,perspective:Perspective|null=null;
  let qualityLow=false,frame=0,last=performance.now(),lastUI=0,lastSavedDay=engine.state.time.day;
  let dirty=true,allDirty=true,roadsDirty=true,itemsDirty=true,buildingsDirty=true,zonesDirty=true;
  const listeners:Array<()=>void>=[];
  const abort=new AbortController();
  const updateUI=():void=>ui.update(engine.state,engine.getEconomy(),engine.targets.needsByProtagonist,
    (engine.state.time.day+engine.state.time.dayProgress)*balance.time.daySeconds);
  const cancel=():void=>{bus.emit('toolSelected',{itemId:null});ui.closePanels();};
  const save=(silent=false):void=>{
    try {engine.saveGame(storage);lastSavedDay=engine.state.time.day;if(!silent)ui.notify('Partida desada.');}
    catch {ui.notify('No s’ha pogut desar la partida en aquest navegador.');}
  };
  const refreshHeat=():void=>{
    if(perspective){view.setHeatmap(perspectiveHeatmap(baseMap,engine.state,perspective));}
    else if(layer){const grid=engine.computeLayers();view.setHeatmap({layer,perspective:null,values:Array.from(grid[layer]),width:grid.width,height:grid.height});}
    else view.setHeatmap(null);
  };
  const forecast=(item:CatalogItem,cells:Cell[])=>forecastBuild(baseMap,engine.state,item.roadType
    ?{kind:'drawRoad',itemId:item.id,cells}:{kind:'placeItem',itemId:item.id,cell:cells[0]});
  const names=()=>Object.fromEntries(engine.state.protagonists.map(p=>[p.id,p.name]));
  const showPlacement=(item:CatalogItem,cells:Cell[],final:boolean):void=>{
    const assessment=assessPlacement(baseMap,engine.state,item,cells,catalog);
    view.showBuildPreview(assessment.preview);
    ui.setToolHint(`${item.name} · ${cells.length} ${cells.length===1?'casella':'caselles'} · ${money(assessment.preview.cost)}${assessment.reason?' · '+assessment.reason:''}`);
    if(!final){if(pending){pending=null;pendingPreview=null;ui.closePanels();}return;}
    pending={item,cells};pendingPreview=assessment.preview;
    ui.showDecision({title:item.name,detail:`${cells.length} ${cells.length===1?'casella':'caselles'} · ${money(assessment.preview.cost)}${assessment.bridgeCells.length?` · ${assessment.bridgeCells.length} de pont`:''}`,
      reason:assessment.reason,forecast:{...forecast(item,cells),valid:assessment.preview.valid,protagonistNames:names()},confirm:confirmBuild});
    if(assessment.reason)ui.notify(assessment.reason);
  };
  const confirmBuild=():void=>{
    if(!pending)return;
    const {item,cells}=pending;
    const assessment=assessPlacement(baseMap,engine.state,item,cells,catalog);
    if(assessment.reason){showPlacement(item,cells,true);return;}
    if(item.roadType){
      // The exported economy function accepts bridge cells; the Engine wrapper does not yet.
      const roads=assessment.bridgeCells.length
        ?buyRoad(engine.state,item.id,cells,engine.config,assessment.bridgeCells)
        :engine.buyRoad(item.id,cells);
      if(!roads){ui.notify('No hi ha prou diners.');return;}
      if(assessment.bridgeCells.length){engine.refreshHappiness();bus.emit('roadDrawn',{roads});}
      ui.notify(`Carrer construït · ${money(assessment.preview.cost)}`);
    } else {
      bus.emit('constructionRequested',{itemId:item.id,cell:cells[0]});
    }
    cancel();updateUI();
  };
  const ui=new GameUI(overlay,bus,catalog,policies,{
    speed:speed=>{engine.setSpeed(speed);updateUI();},save:()=>save(),cancel,
    quality:()=>{qualityLow=!qualityLow;view.setQuality(qualityLow?'low':'high');ui.setQuality(qualityLow);},
    reset:()=>{cancel();bus.emit('layerSelected',null);bus.emit('perspectiveSelected',null);
      engine.loadGame({getItem:()=>initialSave,setItem:()=>{}});lastSavedDay=engine.state.time.day;save(true);ui.notify('Una nova oportunitat per compartir la ciutat.');updateUI();},
    policy:id=>{
      const policy=policies.find(p=>p.id===id);if(!policy)return;
      if(!isUnlocked(policy.unlockMilestone,engine.state.milestone)){ui.notify('Aquesta política encara no està desbloquejada.');return;}
      if(engine.state.activePolicies.some(p=>p.id===id)){engine.deactivatePolicy(id);ui.notify('Política desactivada.');updateUI();return;}
      const prediction=forecastBuild(baseMap,engine.state,{kind:'activatePolicy',id});
      ui.showDecision({title:policy.name,detail:`A tota la ciutat · ${money(policy.costPerMinute-policy.incomePerMinute)}/min`,
        reason:prediction.valid?null:'No hi ha prou diners.',forecast:{...prediction,protagonistNames:names()},confirm:()=>{
          if(!engine.activatePolicy(id)){ui.notify('No es pot activar aquesta política.');return;}
          ui.closePanels();ui.notify('Política activada.');updateUI();
        }});
    },
  });
  updateUI();
  listeners.push(bus.on('toolSelected',({itemId})=>{
    offDrag?.();offDrag=null;tool=catalog.find(item=>item.id===itemId)??null;pending=null;pendingPreview=null;view.showBuildPreview(null);
    if(tool?.roadType)offDrag=view.onStraightDrag((start,end,done)=>{
      if(tool?.roadType)showPlacement(tool,straightLine(start,end),done);
    });
  }));
  listeners.push(bus.on('constructionRequested',({itemId,cell})=>{
    const item=catalog.find(item=>item.id===itemId);if(!item)return;
    const placement=assessPlacement(baseMap,engine.state,item,[cell],catalog);
    if(placement.reason){ui.notify(placement.reason);return;}
    if(engine.buyItem(itemId,cell))ui.notify(`${item.name} construït · ${money(item.cost)}`);
  }));
  listeners.push(view.onCellTap(cell=>{
    if(tool&&!tool.roadType){
      if(pending?.item.id===tool.id&&cellKey(pending.cells[0])===cellKey(cell))confirmBuild();
      else showPlacement(tool,[cell],true);
    } else if(!tool){
      const building=engine.state.buildings.find(b=>cellKey(b.cell)===cellKey(cell));
      if(building)ui.showBuilding(building);
    }
  }));
  listeners.push(view.onProtagonistTap(id=>{cancel();ui.showProtagonist(id);updateUI();}));
  const markChanged=():void=>{dirty=true;};
  listeners.push(bus.on('roadDrawn',()=>{roadsDirty=true;markChanged();}),
    bus.on('constructionCompleted',()=>{itemsDirty=true;markChanged();}),
    bus.on('constructionRemoved',()=>{itemsDirty=true;markChanged();}),
    bus.on('zonePainted',()=>{zonesDirty=true;markChanged();}),
    bus.on('buildingsChanged',()=>{buildingsDirty=true;markChanged();}),
    bus.on('policyActivated',markChanged),bus.on('policyDeactivated',markChanged),
    bus.on('reactionsReceived',markChanged),
    bus.on('gameLoaded',()=>{allDirty=true;markChanged();}),
    bus.on('periodChanged',({current})=>{view.setPeriod(current);markChanged();}),
    bus.on('timeTick',()=>{if(engine.state.time.day>lastSavedDay){lastSavedDay=engine.state.time.day;save(true);}}),
    bus.on('layerSelected',value=>{layer=value;if(value)perspective=null;
      ui.setLegend(value?LAYER_NAMES[value]:null,value==='noise'||value==='traffic');markChanged();}),
    bus.on('perspectiveSelected',value=>{perspective=value;if(value)layer=null;
      const label=value?.kind==='protagonist'?engine.state.protagonists.find(p=>p.id===value.id)?.name:value?.kind==='colectivo'?GROUP_LABELS[value.id]:null;
      ui.setLegend(value?`Mirada · ${label??''}`:null);markChanged();}));
  const repaint=():void=>{
    if(allDirty||roadsDirty)view.paintRoads(engine.state.roads);
    if(allDirty||itemsDirty)view.paintItems(engine.state.items);
    if(allDirty||buildingsDirty)view.paintBuildings(engine.state.buildings);
    if(allDirty||zonesDirty)view.paintZones(engine.state.zones);
    if(allDirty)view.setProtagonists(engine.state.protagonists.map(p=>({id:p.id,name:p.name,position:p.home})));
    allDirty=roadsDirty=itemsDirty=buildingsDirty=zonesDirty=false;
    if(dirty){refreshHeat();dirty=false;}
  };
  view.setPeriod(engine.state.time.period);
  // Engine day starts at matí; renderer phase zero is the middle of the night.
  const daylight=():void=>view.setDayProgress((engine.state.time.dayProgress+.3)%1);
  repaint();daylight();
  const animate=(now:number):void=>{
    engine.advance(Math.min(Math.max(0,(now-last)/1000),.25));last=now;
    daylight();repaint();
    if(now-lastUI>=150){updateUI();lastUI=now;}
    frame=requestAnimationFrame(animate);
  };
  frame=requestAnimationFrame(animate);
  // The renderer clears transient previews on lost capture; confirmed selection remains reviewable.
  stage.addEventListener('lostpointercapture',()=>{if(pending&&pendingPreview)view.showBuildPreview(pendingPreview);},{signal:abort.signal});
  const pointers=new Set<number>();
  stage.addEventListener('pointerdown',event=>{pointers.add(event.pointerId);if(pointers.size>1)cancel();},{signal:abort.signal});
  for(const event of ['pointerup','pointercancel'] as const)stage.addEventListener(event,e=>pointers.delete(e.pointerId),{signal:abort.signal});
  document.addEventListener('visibilitychange',()=>{last=performance.now();},{signal:abort.signal});
  window.addEventListener('pagehide',()=>save(true),{signal:abort.signal});
  if(loadNotice)ui.notify(loadNotice);
  return {engine,bus,view,dispose:()=>{
    cancelAnimationFrame(frame);abort.abort();offDrag?.();for(const off of listeners)off();ui.destroy();engine.dispose();view.dispose();
  }};
}
