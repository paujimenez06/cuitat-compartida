// Category drawer: one card per catalog item or policy of the open category (UI-SPEC §1.2).
import type { CatalogCategory, CatalogItem, GameState, Policy } from '../../core/contracts';
import type { EventBus } from '../../core/events';
import { element } from '../common';
import { ICONS, MILESTONES, button, milestoneName, money } from '../shared';
import './asset-drawer.css';

export interface DrawerView {
  state:GameState;
  category:CatalogCategory|null;
  toolId:string|null;
  /** A side panel is open: the drawer stays hidden. */
  panelOpen:boolean;
}

export class AssetDrawer {
  readonly root=element('div','game-palette');

  constructor(private readonly bus:EventBus, private readonly catalog:readonly CatalogItem[], private readonly policies:readonly Policy[],
    private readonly handlers:{ policy(id:string):void; notify(text:string):void }) {}

  hide():void { this.root.hidden=true; }

  render({state,category,toolId,panelOpen}:DrawerView):void {
    const unlocked=(milestone:string)=>MILESTONES.indexOf(state.milestone)>=MILESTONES.indexOf(milestone);
    this.root.replaceChildren();
    this.root.hidden=!category||panelOpen||Boolean(toolId);
    if(!category)return;
    const entries=category==='policies'?this.policies:this.catalog.filter(item=>item.category===category);
    for(const entry of entries){
      const policy=category==='policies'?entry as Policy:null;
      const item=policy?null:entry as CatalogItem;
      const locked=!unlocked(entry.unlockMilestone);
      const active=Boolean(policy&&state.activePolicies.some(p=>p.id===policy.id));
      const cost=policy?`${money(policy.costPerMinute-policy.incomePerMinute)}/min`:money(item!.cost);
      const node=button('','game-catalog-item',()=>{
        if(locked){this.handlers.notify(`Es desbloqueja a ${milestoneName(entry.unlockMilestone)}.`);return;}
        if(policy){this.handlers.policy(policy.id);return;}
        if(item!.id==='bridge'){
          this.handlers.notify('Tria Carrer i traça una línia sobre el riu; cada casella de pont costa '+money(item!.cost)+'.');
          this.bus.emit('toolSelected',{itemId:'carrer'});return;
        }
        this.bus.emit('toolSelected',{itemId:entry.id});
      });
      node.setAttribute('aria-disabled',String(locked));
      if(policy){node.setAttribute('role','switch');node.setAttribute('aria-checked',String(active));}
      else node.setAttribute('aria-pressed',String(entry.id===toolId));
      node.append(element('span','game-catalog-icon',policy?(active?'●':'○'):ICONS[entry.id]??'◆'),element('span','game-catalog-name',entry.name),element('small','',(item&&(item.size.width>1||item.size.height>1)?`${item.size.width}×${item.size.height} · `:'')+(locked?`${cost} · 🔒 ${milestoneName(entry.unlockMilestone)}`:cost)));
      if(item?.description)node.title=item.description;
      this.root.append(node);
    }
    if(category==='zones')this.root.append(button('Treure zona','game-catalog-item',()=>this.bus.emit('toolSelected',{itemId:'unpaint_zone'})));
    if(category==='transport'){
      const line=button('Línia de bus','game-catalog-item',()=>{
        if(!unlocked('vila')){this.handlers.notify('Es desbloqueja a Vila.');return;}
        this.bus.emit('toolSelected',{itemId:'bus_line'});
      });
      line.setAttribute('aria-disabled',String(!unlocked('vila')));
      line.append(element('small','',unlocked('vila')?'Tria parades en ordre':'🔒 Vila'));
      this.root.prepend(line);
      if(state.busLines.length)this.root.append(button(`Les línies (${state.busLines.length})`,'game-catalog-item',()=>this.bus.emit('toolSelected',{itemId:'bus_line'})));
    }
  }
}
