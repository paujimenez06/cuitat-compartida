// Legend of the active map layer (task 024 moves it next to the layer rail).
import { element } from '../common';
import './legend.css';

export class Legend {
  readonly root=element('div','game-legend');

  constructor() { this.root.hidden=true; }

  set(title:string|null, inverted=false):void {
    this.root.hidden=!title;
    this.root.replaceChildren(element('strong','',title??''),element('span','',inverted?'Menys':'Pitjor'),element('i',inverted?'inverted':''),element('span','',inverted?'Més':'Millor'));
  }
}
