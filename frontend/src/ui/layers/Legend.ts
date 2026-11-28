// Sequential layers express magnitude; differences and perspectives express suitability.
import { element } from '../common';
import './legend.css';

export class Legend {
  readonly root=element('div','game-legend');

  constructor() { this.root.hidden=true; this.root.setAttribute('role','status'); this.root.setAttribute('aria-label','Llegenda de la capa'); }

  set(title:string|null,_inverted=false):void {
    const diverging=Boolean(title?.startsWith('Canvi'));
    const perspective=Boolean(title?.startsWith('Mirada'));
    this.root.hidden=!title;
    this.root.closest('.game-shell')?.classList.toggle('has-layer-legend',Boolean(title));
    this.root.dataset.scale=diverging?'difference':perspective?'perspective':'sequential';
    const labels=element('div','layer-legend-labels');
    const ramp=element('i','layer-legend-ramp'); ramp.setAttribute('aria-hidden','true');
    if(diverging||perspective)labels.append(element('span','','▼ Pitjor'),element('span','','Igual'),element('span','','▲ Millor'));
    else labels.append(element('span','','Menys'),element('span','','→'),element('span','','Més'));
    this.root.replaceChildren(element('strong','',title??''),ramp,labels);
  }
}
