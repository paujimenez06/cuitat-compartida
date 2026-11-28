// Short notices ("toasts"). Task 021 keeps today's behaviour (one at a time, 3.2 s);
// task 026 adds the priority queue — the `priority` option is accepted and ignored for now.
import { element } from '../common';
import type { NoticeOptions } from '../shared';
import './toasts.css';

export class Toasts {
  readonly root=element('div','game-toast');
  private timer:ReturnType<typeof setTimeout>|undefined;

  constructor(private readonly durationMs=3200) {
    this.root.setAttribute('role','status');this.root.setAttribute('aria-live','polite');
  }

  push(text:string, _options:NoticeOptions={}):void {
    clearTimeout(this.timer);
    this.root.textContent=text;this.root.classList.add('visible');
    this.timer=setTimeout(()=>this.root.classList.remove('visible'),this.durationMs);
  }

  destroy():void { clearTimeout(this.timer); }
}
