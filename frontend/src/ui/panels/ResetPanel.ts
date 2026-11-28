// "Start a new game?" confirmation.
import { element } from '../common';
import { button } from '../shared';
import type { PanelContext } from './context';

export function showReset(ctx:PanelContext):void {
  ctx.actions.cancel();
  const {body,footer}=ctx.open('reset','Començar una partida nova?');
  body.append(element('p','','La partida desada se substituirà. Vols tornar al poble inicial?'));
  footer.append(button('Continuar jugant','',()=>ctx.closePanels()),button('Començar de nou','game-primary',()=>{ctx.closePanels();ctx.actions.reset();}));
}
