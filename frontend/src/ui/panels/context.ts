// What a panel needs from the game UI. Panels are plain functions (or small classes) that fill the PanelHost.
import type { GameState } from '../../core/contracts';
import type { UIActions } from '../shared';
import type { PanelOptions, PanelSlots } from './PanelHost';

export interface PanelContext {
  readonly actions:UIActions;
  state():GameState;
  /** Close every other panel or drawer and open the side panel. */
  open(kind:string, title:string, options?:PanelOptions):PanelSlots;
  /** Run when the panel that is open now closes. */
  onClose(cleanup:()=>void):void;
  /** Close the side panel and the happiness breakdown. */
  closePanels():void;
  hideToolHint():void;
}
