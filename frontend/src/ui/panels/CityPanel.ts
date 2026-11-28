// City panels: indicators (GDD §9.2), conflicts and "La Xarxa del Barri" (filled by the app, task 008).
import type { GameState } from '../../core/contracts';
import { element } from '../common';
import { IndicatorsPanel } from '../IndicatorsPanel';
import type { PanelContext } from './context';

export class CityPanel {
  private readonly indicators=new IndicatorsPanel();
  private readonly providers:Record<string,(body:HTMLElement)=>void>={};

  setProvider(kind:string, fill:(body:HTMLElement)=>void):void { this.providers[kind]=fill; }

  show(ctx:PanelContext, kind:string, title:string):void {
    const {body}=ctx.open(kind,title);
    if(kind==='indicators'){
      ctx.onClose(()=>this.indicators.destroy());
      this.indicators.mount(body);this.indicators.update(ctx.state().indicators);
    }
    else if(this.providers[kind])this.providers[kind](body);
    else body.append(element('p','game-empty',kind==='conflicts'?'No hi ha conflictes per mostrar. Aquí podràs escoltar les veus del veïnat.':'La Xarxa del Barri és a punt. Les primeres publicacions apareixeran aviat.'));
  }

  update(state:GameState):void { this.indicators.update(state.indicators); }
}
