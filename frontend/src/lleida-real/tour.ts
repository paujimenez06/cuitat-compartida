import * as THREE from "three";
import type { MapControls } from "three/examples/jsm/controls/MapControls.js";

/** A camera framing: look at (x, y, n) from distance d, elevation and compass heading (degrees). */
export interface Shot {
  title: string;
  sub: string;
  x: number;
  n: number;
  y: number;
  d: number;
  elev: number;
  az: number;
  spin: number; // degrees of slow orbit while dwelling
}

interface View { x: number; y: number; n: number; d: number; elev: number; az: number }

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export class Tour {
  playing = false;
  private idx = 0;
  private phase: "idle" | "fly" | "dwell" = "idle";
  private t = 0;
  private dur = 1;
  private from!: View;
  private to!: View;
  private bump = 0;
  private dwellView!: View;

  constructor(
    private camera: THREE.PerspectiveCamera,
    private controls: MapControls,
    private caption: HTMLElement,
    readonly shots: Shot[],
  ) {}

  private viewOf(s: Shot): View {
    return { x: s.x, y: s.y, n: s.n, d: s.d, elev: s.elev, az: s.az };
  }

  private current(): View {
    const c = this.camera.position, t = this.controls.target;
    const d = c.distanceTo(t);
    const elev = (Math.asin(THREE.MathUtils.clamp((c.y - t.y) / d, -1, 1)) * 180) / Math.PI;
    const az = (Math.atan2(t.x - c.x, c.z - t.z) * 180) / Math.PI;
    return { x: t.x, y: t.y, n: -t.z, d, elev, az };
  }

  private apply(v: View) {
    const el = (v.elev * Math.PI) / 180, az = (v.az * Math.PI) / 180;
    const h = v.d * Math.cos(el);
    this.controls.target.set(v.x, v.y, -v.n);
    this.camera.position.set(v.x - Math.sin(az) * h, v.y + v.d * Math.sin(el), -(v.n - Math.cos(az) * h));
    this.camera.lookAt(this.controls.target);
  }

  private flyTo(s: Shot) {
    this.from = this.current();
    this.to = this.viewOf(s);
    let daz = ((this.to.az - this.from.az) % 360 + 540) % 360 - 180;
    this.to.az = this.from.az + daz;
    const travel = Math.hypot(this.to.x - this.from.x, this.to.n - this.from.n);
    const scale = Math.max(this.from.d, this.to.d);
    this.bump = Math.min(travel / scale, 3) * 0.45;
    this.dur = THREE.MathUtils.clamp(2.5 + travel / 900 + Math.abs(Math.log(this.to.d / this.from.d)) * 0.8, 3, 9);
    this.t = 0;
    this.phase = "fly";
    this.controls.enabled = false;
    this.caption.classList.remove("on");
  }

  jump(s: Shot, animate = true) {
    this.playing = false;
    this.idx = this.shots.indexOf(s);
    if (!animate) {
      this.apply(this.viewOf(s));
      this.controls.update();
      return;
    }
    this.flyTo(s);
    this.showCaption(s);
  }

  play() {
    this.playing = true;
    this.idx = 0;
    document.body.classList.add("touring");
    this.flyTo(this.shots[0]);
  }

  stop() {
    if (this.phase === "idle" && !this.playing) return;
    this.playing = false;
    this.phase = "idle";
    this.controls.enabled = true;
    document.body.classList.remove("touring");
    this.caption.classList.remove("on");
  }

  private showCaption(s: Shot) {
    this.caption.innerHTML = `<strong></strong><span></span>`;
    this.caption.querySelector("strong")!.textContent = s.title;
    this.caption.querySelector("span")!.textContent = s.sub;
    this.caption.classList.add("on");
  }

  update(dt: number) {
    if (this.phase === "fly") {
      this.t += dt / this.dur;
      const k = ease(Math.min(this.t, 1));
      const f = this.from, to = this.to;
      const lerp = (a: number, b: number) => a + (b - a) * k;
      const d = Math.exp(lerp(Math.log(f.d), Math.log(to.d))) * (1 + this.bump * Math.sin(Math.PI * k));
      this.apply({ x: lerp(f.x, to.x), y: lerp(f.y, to.y), n: lerp(f.n, to.n), d, elev: lerp(f.elev, to.elev), az: lerp(f.az, to.az) });
      if (this.t >= 1) {
        if (this.playing) {
          this.phase = "dwell";
          this.t = 0;
          this.dwellView = { ...to };
          this.showCaption(this.shots[this.idx]);
        } else {
          this.phase = "idle";
          this.controls.enabled = true;
          setTimeout(() => this.caption.classList.remove("on"), 2500);
        }
      }
    } else if (this.phase === "dwell") {
      const s = this.shots[this.idx];
      const DWELL = 6.5;
      this.t += dt / DWELL;
      this.apply({ ...this.dwellView, az: this.dwellView.az + s.spin * this.t });
      if (this.t >= 1) {
        this.idx++;
        if (this.idx >= this.shots.length) this.stop();
        else this.flyTo(this.shots[this.idx]);
      }
    }
  }
}
