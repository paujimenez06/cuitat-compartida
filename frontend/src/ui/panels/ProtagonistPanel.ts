// Neighbour card (GDD §9.5): kept alive while open so it follows the game.
import type { GameState, NeedWeights } from '../../core/contracts';
import { ProtagonistCard } from '../ProtagonistCard';
import type { PanelContext } from './context';

export class ProtagonistPanel {
  private readonly card=new ProtagonistCard();
  private id:string|null=null;

  show(ctx:PanelContext, id:string):void {
    const {body}=ctx.open('protagonist','El veïnat');
    this.id=id;this.card.mount(body);
    ctx.onClose(()=>{this.card.destroy();this.id=null;});
  }

  update(state:GameState, needs:Record<string,NeedWeights>):void {
    const protagonist=state.protagonists.find(p=>p.id===this.id);
    if(protagonist&&needs[protagonist.id])this.card.update({protagonist,needs:needs[protagonist.id]});
  }
}
