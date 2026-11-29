// Eight main entries plus progress; layers live in the left-hand rail.
import type { EventBus } from '../../core/events';
import { element } from '../common';
import { fillAccessibility } from '../settings/AccessibilitySettings';
import { button } from '../shared';
/** Same name as app/shortcuts.ts SHOW_KEY_HELP_EVENT: shows the keyboard controls panel again. */
const SHOW_KEY_HELP_EVENT='cc:show-key-help';
import type { PanelContext } from './context';
import './menu-panel.css';

export interface MenuHandlers {
  indicators():void;
  milestones():void;
  reset():void;
  aiHelp?():void;
}

export class MenuPanel {
  private skip:HTMLButtonElement|null=null;
  private quality:HTMLButtonElement|null=null;
  private lowQuality=false;

  constructor(private readonly bus:EventBus,private readonly handlers:MenuHandlers) {}
  setQuality(low:boolean):void { this.lowQuality=low;this.paintQuality(); }
  private paintQuality():void {
    if(this.quality){this.quality.textContent=`Qualitat gràfica: ${this.lowQuality?'Baixa':'Alta'}`;this.quality.setAttribute('aria-pressed',String(this.lowQuality));}
  }
  refresh(ctx:PanelContext,isOpen:boolean):void {
    if(!isOpen||!this.skip)return;
    const period=ctx.state().time.period;
    this.skip.textContent=period==='nit'||period==='matinada'?'⏭ Avançar fins al matí':'⏭ Avançar fins a la nit';
  }

  show(ctx:PanelContext):void {
    const {body,footer}=ctx.open('menu','Menú de partida',{icon:'☰',subtitle:'La ciutat, al teu ritme'});
    const list=element('nav','game-menu-list');list.setAttribute('aria-label','Opcions de partida');
    const closeThen=(run:()=>void)=>()=>{ctx.closePanels();run();};
    const entry=(label:string,run:()=>void):HTMLButtonElement=>{
      const node=button(label,'game-menu-entry',run);list.append(node);return node;
    };
    entry('⚖ Balanç del mandat',closeThen(()=>ctx.actions.mandate()));
    entry('📊 Indicadors de la ciutat',()=>this.handlers.indicators());
    const walk=entry('🚶 Marxa exploratòria',closeThen(()=>ctx.actions.walk?.()));walk.disabled=!ctx.actions.walk;
    this.skip=entry('',closeThen(()=>{const period=ctx.state().time.period;this.bus.emit('skipToPeriod',period==='nit'||period==='matinada'?'mati':'nit');}));
    entry('↓ Desar',closeThen(()=>ctx.actions.save()));
    entry('↻ Partida nova',()=>this.handlers.reset());
    const settings=entry('⚙ Ajustos',()=>toggle(settings,settingsBody));
    const settingsBody=element('div','game-menu-detail');settingsBody.hidden=true;
    this.quality=button('','',()=>ctx.actions.quality());settingsBody.append(this.quality);fillAccessibility(settingsBody);list.append(settingsBody);
    const help=entry('? Ajuda',()=>toggle(help,helpBody));
    const helpBody=element('div','game-menu-detail');helpBody.hidden=true;
    const keyboard=element('section','game-help-keyboard');keyboard.setAttribute('aria-label','Tecles i ratolí');
    keyboard.append(element('h3','','Tecles i ratolí'));
    for(const [keys,action] of [['W A S D / fletxes','Moure la càmera'],['Q / E','Girar'],['R / F / roda','Zoom'],['T / G','Pujar o baixar la càmera'],['Majús','Moure més ràpid'],['Espai · 1 / 2 / 3','Pausa · velocitats'],['Esc','Cancel·lar eina o tancar panell'],['Ctrl/Cmd + Z','Desfer'],['L','Obrir o tancar capes'],['H','Mostrar o tancar els controls']])
      keyboard.append(element('p','',`${keys} · ${action}`));
    keyboard.append(element('p','','Arrossega amb el botó esquerre per moure; amb el dret, per girar. Les tecles no actuen en camps de text.'));
    keyboard.append(button('⌨ Mostrar els controls a la pantalla','',closeThen(()=>window.dispatchEvent(new Event(SHOW_KEY_HELP_EVENT)))));
    const touch=element('section','game-help-touch');touch.setAttribute('aria-label','Gestos tàctils');
    touch.append(element('h3','','Gestos tàctils'),element('p','','Un dit: moure sense eina o traçar amb una eina. Pessic: zoom. Dos dits girant: girar. Toc: seleccionar. Pulsació llarga: informació de l’element.'));
    helpBody.append(keyboard,touch);
    if(this.handlers.aiHelp)helpBody.append(button('Com funciona la IA','',()=>this.handlers.aiHelp?.()));
    list.append(helpBody);
    function toggle(control:HTMLButtonElement,detail:HTMLElement):void { detail.hidden=!detail.hidden;control.setAttribute('aria-expanded',String(!detail.hidden)); }
    settings.setAttribute('aria-expanded','false');help.setAttribute('aria-expanded','false');
    body.append(list);
    footer.append(button('🏘 Progrés i desbloquejos','game-menu-progress',()=>this.handlers.milestones()));
    ctx.onClose(()=>{this.skip=null;this.quality=null;});
    this.refresh(ctx,true);this.paintQuality();
  }
}
