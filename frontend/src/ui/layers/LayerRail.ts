// Map layers and "Veure la ciutat com…" (perspectives). Today it fills the side panel;
// task 024 turns it into the left rail. It remembers the selection so it can re-open with it.
import type { GameState, MapLayerId, Perspective } from '../../core/contracts';
import type { EventBus } from '../../core/events';
import { element } from '../common';
import { GROUP_LABELS } from '../labels';
import { LAYER_NAMES } from '../shared';

export class LayerRail {
  private layer:MapLayerId|null=null;
  private perspective:Perspective|null=null;
  private readonly offs:Array<()=>void>;

  constructor(private readonly bus:EventBus) {
    this.offs=[bus.on('layerSelected',value=>{this.layer=value;}),bus.on('perspectiveSelected',value=>{this.perspective=value;})];
  }

  /** Fill a panel body with the layer and perspective pickers. */
  fill(body:HTMLElement, state:GameState):void {
    const label=element('label','game-select-label','Capes de la ciutat');const layers=element('select');layers.setAttribute('aria-label','Capa de la ciutat');
    layers.append(new Option('Sense capa',''));
    for(const [id,name] of Object.entries(LAYER_NAMES))layers.append(new Option(name,id));
    const perspectiveLabel=element('label','game-select-label','Veure la ciutat com…');const perspectives=element('select');perspectives.setAttribute('aria-label','Veure la ciutat com…');
    perspectives.append(new Option('Tria una mirada',''));
    for(const [id,name] of Object.entries(GROUP_LABELS))perspectives.append(new Option(name,`colectivo:${id}`));
    for(const p of state.protagonists)perspectives.append(new Option(p.name,`protagonist:${p.id}`));
    layers.value=this.layer??'';
    perspectives.value=this.perspective?`${this.perspective.kind}:${this.perspective.id}`:'';
    layers.addEventListener('change',()=>{perspectives.value='';this.bus.emit('perspectiveSelected',null);this.bus.emit('layerSelected',(layers.value||null) as MapLayerId|null);});
    perspectives.addEventListener('change',()=>{layers.value='';this.bus.emit('layerSelected',null);const [kind,id]=perspectives.value.split(':');this.bus.emit('perspectiveSelected',id?{kind,id} as Perspective:null);});
    label.append(layers);perspectiveLabel.append(perspectives);body.append(label,perspectiveLabel,element('p','cc-note','Cada mirada pondera les necessitats de manera diferent.'));
  }

  destroy():void { for(const off of this.offs)off(); }
}
