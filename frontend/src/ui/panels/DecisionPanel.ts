// Forecast before confirming a decision (build, paint, demolish, policy) — GDD §9.4, UI-SPEC §1.3, task 025.
// Header (icon, name, category · size · radius), chips (price, income/upkeep), "Afecta N cases · X ▲ · Y ▼",
// one row per neighbour or group with a diverging bar (blue better / orange worse) and Cancel·lar / Confirmar.
import type { CatalogCategory, CatalogItem } from '../../core/contracts';
import { element } from '../common';
import type { ForecastBadgeData } from '../ForecastBadge';
import { GROUP_LABELS } from '../labels';
import { CATEGORIES, ICONS, button, money, type DecisionPreview } from '../shared';
import type { PanelContext } from './context';

const CATEGORY_NAMES = Object.fromEntries(CATEGORIES) as Record<CatalogCategory,string>;
/** Rows shown in the forecast list (the rest are summarised). */
export const FORECAST_ROWS = 8;

export interface ForecastRow { name:string; delta:number }

/** Groups and neighbours whose satisfaction moves at least a quarter point, biggest change first. */
export function forecastRows(data:ForecastBadgeData):ForecastRow[] {
  return [
    ...Object.entries(data.byGroup).map(([id,delta])=>({name:GROUP_LABELS[id as keyof typeof GROUP_LABELS]??id,delta:delta??0})),
    ...Object.entries(data.byProtagonist).map(([id,delta])=>({name:data.protagonistNames?.[id]??id,delta})),
  ].filter(row=>Math.abs(row.delta)>=0.25).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta));
}

/** Split the app's detail line into chips and the "Afecta N cases…" scope sentence. */
export function splitDetail(detail:string):{chips:string[];scope:string|null} {
  const parts=detail.split(' · ').map(part=>part.trim().replace(/^1 caselles$/,'1 casella')).filter(Boolean);
  const at=parts.findIndex(part=>/^(Afecta |No canvia)/.test(part));
  return at<0?{chips:parts,scope:null}:{chips:parts.slice(0,at),scope:parts.slice(at).join(' · ')};
}

function itemChips(item:CatalogItem):string[] {
  const chips:string[]=[];
  if(item.incomePerSecond>0)chips.push(`+${money(item.incomePerSecond*60)}/min${item.incomeDuringEventsOnly?' en festes':''}`);
  if(item.maintenancePerSecond>0)chips.push(`Manteniment ${money(item.maintenancePerSecond*60)}/min`);
  return chips;
}

function forecastList(data:ForecastBadgeData):HTMLElement {
  if(data.valid===false)return element('p','cc-note','Aquesta acció no es pot fer.');
  const rows=forecastRows(data);
  if(!rows.length)return element('p','cc-note','Sense canvis destacats per a ningú.');
  const max=Math.max(1,...rows.map(row=>Math.abs(row.delta)));
  const list=element('ul','game-forecast-list');
  for(const row of rows.slice(0,FORECAST_ROWS)){
    const better=row.delta>0;
    const item=element('li',better?'is-better':'is-worse');
    const track=element('span','game-forecast-track');track.setAttribute('aria-hidden','true');
    const fill=element('i');fill.style.width=`${Math.round(50*Math.abs(row.delta)/max)}%`;track.append(fill);
    const value=element('strong','',`${better?'▲ +':'▼ '}${row.delta.toFixed(1)}`);
    item.setAttribute('aria-label',`${row.name}: ${better?'millora':'empitjora'} ${Math.abs(row.delta).toFixed(1)}`);
    item.append(element('span','game-forecast-name',row.name),track,value);
    list.append(item);
  }
  if(rows.length>FORECAST_ROWS)list.append(element('li','game-forecast-more',`i ${rows.length-FORECAST_ROWS} més`));
  return list;
}

export function showDecision(ctx:PanelContext, preview:DecisionPreview, catalog:readonly CatalogItem[]=[]):void {
  const item=catalog.find(entry=>entry.name===preview.title);
  const subtitle=item?[CATEGORY_NAMES[item.category],
    item.size.width>1||item.size.height>1?`${item.size.width}×${item.size.height}`:'1 casella',
    item.radius>0?`radi ${item.radius}`:null].filter(Boolean).join(' · '):undefined;
  const {body,footer}=ctx.open('decision',preview.title,{icon:item?ICONS[item.id]??'◆':undefined,subtitle});ctx.hideToolHint();
  ctx.onClose(()=>ctx.actions.decisionClosed?.());
  const {chips,scope}=splitDetail(preview.detail);
  const chipRow=element('div','game-chips');
  for(const chip of [...chips,...(item?itemChips(item):[])])chipRow.append(element('span','game-chip',chip));
  body.append(chipRow);
  if(scope)body.append(element('p','game-scope',scope));
  body.append(element('h3','game-forecast-heading','Abans de decidir'),forecastList(preview.forecast));
  if(preview.reason)body.append(element('p','game-error',preview.reason));
  const confirm=button('Confirmar','game-primary',preview.confirm);confirm.disabled=Boolean(preview.reason);
  footer.append(button('Cancel·lar','',()=>ctx.actions.cancel()),confirm);
}
