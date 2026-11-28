// Result of the exploratory walk (task 015), with a "Proposar" button for each suggestion.
import type { WalkPoint } from '../../core/contracts';
import { element } from '../common';
import { button } from '../shared';
import type { PanelContext } from './context';

export function showWalk(ctx:PanelContext, name:string, summary:string, points:readonly WalkPoint[], itemName:(id:string)=>string):void {
  const {body,footer}=ctx.open('walk',`Marxa exploratòria · ${name}`);ctx.hideToolHint();
  body.append(element('p','cc-note','Caminem de nit pel seu camí de tornada a casa. Són percepcions d’una persona, no un diagnòstic del barri.'),element('blockquote','game-walk-summary',summary));
  const list=element('ul','game-walk-points');
  for(const point of points){
    const row=element('li',point.feeling==='unsafe'?'is-unsafe':'is-safe');
    row.append(element('strong','',point.feeling==='unsafe'?'⚠️ Insegur':point.feeling==='safe'?'✅ Segur':'🙂 Còmode'),element('p','',point.reason));
    if(point.proposalItemId)row.append(button(`Proposar: ${itemName(point.proposalItemId)}`,'',()=>ctx.actions.propose?.(point.proposalItemId!,point.cell)));
    list.append(row);
  }
  body.append(points.length?list:element('p','cc-note','Cap punt destacat en aquest recorregut.'));
  footer.append(button('Tancar','game-primary',()=>ctx.actions.cancel()));
}
