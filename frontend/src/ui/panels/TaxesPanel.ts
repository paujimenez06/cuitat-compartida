// Taxes per zone: one slider each, with the forecast ▲▼ against the current rates before applying (task 020).
import { element } from '../common';
import { ZONE_TAX_NAMES, button } from '../shared';
import type { PanelContext } from './context';

export function showTaxes(ctx:PanelContext):void {
  const {actions}=ctx;
  if(!actions.previewTaxes||!actions.setTaxes)return;
  const state=ctx.state();
  const {body,footer}=ctx.open('taxes','Impostos');ctx.hideToolHint();
  const current={residential:10,commercial:10,work:10,...(state.taxes??{})};
  const next={...current};
  const base=actions.previewTaxes(current);
  const forecast=element('div','game-tax-forecast');forecast.setAttribute('aria-live','polite');
  const arrow=(delta:number,good:boolean)=>Math.abs(delta)<0.5?'=':(delta>0)===good?'▲':'▼';
  const update=()=>{
    const preview=actions.previewTaxes!(next);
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
    label.append(slider,value);body.append(label);
  }
  body.append(forecast,element('p','cc-note','Més impostos donen més ingressos però menys ganes de venir a viure o obrir negocis. Les llars amb més renda paguen més.'));
  const apply=button('Aplicar','game-primary',()=>{actions.setTaxes!({...next});ctx.closePanels();});
  footer.append(button('Cancel·lar','',()=>ctx.closePanels()),apply);
  update();
}
