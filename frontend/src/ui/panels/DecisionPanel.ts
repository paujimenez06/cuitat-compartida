// Forecast before confirming a decision (build, paint, demolish, policy) — GDD §9.4.
import { element } from '../common';
import { ForecastBadge } from '../ForecastBadge';
import { button, type DecisionPreview } from '../shared';
import type { PanelContext } from './context';

export function showDecision(ctx:PanelContext, preview:DecisionPreview):void {
  const {body,footer}=ctx.open('decision',preview.title);ctx.hideToolHint();
  const forecast=new ForecastBadge();
  ctx.onClose(()=>ctx.actions.decisionClosed?.());
  ctx.onClose(()=>forecast.destroy());
  body.append(element('p','game-decision-detail',preview.detail));
  forecast.mount(body);forecast.update(preview.forecast);
  if(preview.reason)body.append(element('p','game-error',preview.reason));
  const confirm=button('Confirmar','game-primary',preview.confirm);confirm.disabled=Boolean(preview.reason);
  footer.append(button('Cancel·lar','',()=>ctx.actions.cancel()),confirm);
}
