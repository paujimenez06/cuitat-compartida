// Building card: who lives or works there, satisfaction, rent and "what it needs to level up" (tasks 014, 020).
import type { Building } from '../../core/contracts';
import { element, meter } from '../common';
import { WEALTH_NAMES, type BuildingInfo } from '../shared';
import type { PanelContext } from './context';

export function showBuilding(ctx:PanelContext, building:Building, info?:BuildingInfo):void {
  const {body}=ctx.open('building','Un lloc de la ciutat');
  const zone={residential:'Residencial',commercial:'Comercial',work:building.density===1?'Taller':'Oficines'}[building.zone];
  body.append(element('h3','',`${zone} · nivell ${building.density}`),element('p','',`${building.residents} habitants · ${building.jobs} llocs de treball`),meter('Satisfacció',building.satisfaction));
  if(!info)return;
  body.append(meter('Valor del sòl',info.landValue));
  const money=(value:number)=>`${value.toLocaleString('ca-ES')} €/mes`;
  if(building.zone==='residential'){
    const rows=element('dl','game-building-economy');
    for(const [label,value] of [['Lloguer',money(info.rentEuros)],['Ingressos de la llar',money(info.incomeEuros)],['Llars',info.wealth?WEALTH_NAMES[info.wealth]:'—']])rows.append(element('dt','',label),element('dd','',value));
    body.append(rows);
    if(!info.canPay)body.append(element('p','game-error','Moltes llars no poden pagar el lloguer: algunes hauran de marxar.'));
    if(info.causes?.length){
      const why=element('ul','game-building-needs');
      for(const cause of info.causes)why.append(element('li','',cause));
      body.append(element('h4','',building.satisfaction<60?'Per què no estan contents?':'El que més els preocupa'),why);
    }
    const title=element('h4','',info.needs.length?'Què li falta per pujar de nivell':'Pot pujar de nivell');
    const list=element('ul','game-building-needs');
    for(const need of info.needs)list.append(element('li','',need));
    body.append(title,list);
  } else body.append(element('p','',`Sou: ${money(info.incomeEuros)} per lloc de treball`));
}
