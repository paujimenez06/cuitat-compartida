// Bus line editor: stops in order, the city's lines and "Crear línia".
import type { Cell } from '../../core/contracts';
import { element } from '../common';
import { button } from '../shared';
import type { PanelContext } from './context';

export function showBusEditor(ctx:PanelContext, stops:readonly Cell[]):void {
  const state=ctx.state();
  const {body,footer}=ctx.open('transport','Línia de bus');ctx.hideToolHint();
  body.append(element('p','game-decision-detail','Toca carrers o parades de bus en ordre.'));
  const select=element('select');select.setAttribute('aria-label','Parada disponible');
  for(const road of [...state.roads].filter(road=>road.type!=='vianants').sort((a,b)=>a.cell.y-b.cell.y||a.cell.x-b.cell.x))
    select.append(new Option(`Carrer ${road.cell.x}, ${road.cell.y}`,`${road.cell.x},${road.cell.y}`));
  body.append(select,button('Afegir parada','',()=>{const [x,y]=select.value.split(',').map(Number);ctx.actions.addBusStop({x,y});}));
  const list=element('ol','game-bus-stops');
  for(const stop of stops)list.append(element('li','',`Parada ${list.children.length+1} · ${stop.x}, ${stop.y}`));
  body.append(list,element('h3','','Les línies de la ciutat'));
  for(const line of state.busLines){
    const row=element('div','game-bus-line');row.append(element('span','',`${line.name} · ${line.stops.length} parades`));
    const remove=button('Eliminar','',()=>ctx.actions.removeBus(line.id));remove.setAttribute('aria-label',`Eliminar ${line.name}`);row.append(remove);body.append(row);
  }
  if(!state.busLines.length)body.append(element('p','cc-note','Encara no hi ha cap línia.'));
  const create=button('Crear línia','game-primary',()=>ctx.actions.createBus());create.disabled=stops.length<2;
  footer.append(button('Cancel·lar','',()=>ctx.actions.cancel()),create);
}
