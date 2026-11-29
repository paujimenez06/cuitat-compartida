// Shared constants, small DOM helpers and public types of the game UI (task 021: split out of GameUI.ts).
import type { CatalogCategory, Cell, MapLayerId, Mission, Speed, Wealth, ZoneType } from '../core/contracts';
import type { ForecastBadgeData } from './ForecastBadge';
import { element } from './common';

export const CATEGORIES: Array<[CatalogCategory, string]> = [['roads','Carrers'],['zones','Zones'],['services','Serveis'],['furniture','Mobiliari'],['transport','Transport'],['monuments','Monuments'],['policies','Polítiques']];
export const MILESTONES = ['poble','vila','ciutat_petita','ciutat','capital'];
export const MILESTONE_NAMES = ['Poble','Vila','Ciutat petita','Ciutat','Capital'];
export const milestoneName = (id:string):string => MILESTONE_NAMES[MILESTONES.indexOf(id)];
export const LAYER_NAMES: Record<MapLayerId,string> = {noise:'Soroll',light:'Llum',activity:'Activitat',cleanliness:'Neteja',accessibility:'Accessibilitat',traffic:'Trànsit',landValue:'Valor del sòl',wealth:'Riquesa'};
export const WEALTH_NAMES: Record<Wealth,string> = {baixa:'Renda baixa',mitjana:'Renda mitjana',alta:'Renda alta'};
export const ZONE_TAX_NAMES: Record<ZoneType,string> = {residential:'Residencial',commercial:'Comercial',work:'Treball'};
export const PERIOD_NAMES = {mati:'Matí',tarda:'Tarda',nit:'Nit',matinada:'Matinada'};
export const ICONS: Record<string,string> = {carrer:'━',avinguda:'═',vianants:'♟',bike_lane:'♧',residential:'⌂',commercial:'▥',work:'▤',bench:'▰',backrest_bench:'▰',streetlight:'☼',bin:'♜',tree:'♠',small_park:'♣',park:'♣',big_park:'♣',pont_vell:'⌒',paeria:'⌂',mercat_del_pla:'▥',auditori:'♫',bus_stop:'▣',ramp:'◩',public_toilet:'WC',terrace:'☕',playground:'⚑',fountain:'♒',school:'⌂',market:'▥',dog_park:'♧',scooter_parking:'▥',bridge:'⌒',purple_point:'●',civic_center:'⌂',skatepark:'⌁',event_stage:'♫',semafor:'🚦',semafor_sonor:'🔊',rotonda:'⭕',centre_medic:'✚',sala_esdeveniments:'🎭'};
export const money = (value:number):string => `${value.toLocaleString('ca-ES',{maximumFractionDigits:0})} €`;

export function button(label:string, className = '', action?:()=>void):HTMLButtonElement {
  const node=element('button',className,label); node.type='button';
  if (action) node.addEventListener('click',action);
  return node;
}
/** Utility button: icon + label; on narrow screens only the icon shows (the label stays as tooltip and accessible name). */
export function utilityButton(icon:string, label:string, action:()=>void):HTMLButtonElement {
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
/** Task 021: priority of a notice (task 026 orders the queue with it). */
/** Task 037: "warning" = something the player tried that is not allowed (shown at once, with ⛔). */
export type NoticePriority = 'conflict'|'warning'|'reward'|'info';
export interface NoticeOptions { priority?:NoticePriority }
