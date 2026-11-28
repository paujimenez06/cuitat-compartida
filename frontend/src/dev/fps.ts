/**
 * Task 033: development fps counter, shown with `?fps`.
 * Mean fps over the last second, 5th-percentile fps over the last 10 s, draw calls
 * (renderer.info.render.calls), logic ms per frame and HUD-update ms per second.
 * Results are also exposed on `window.__perf` so measurements can be read from the console.
 */
export interface FrameSample { logicMs: number }
export interface DrawInfo { calls: number; triangles: number }
export interface PerfSnapshot {
  fps: number; p5: number; calls: number; triangles: number; logicMs: number; logicMaxMs: number;
  uiCallsPerSec: number; uiMsPerSec: number; agents: number; buildings: number;
}

/** 5th percentile of the instantaneous fps of the given frame durations (ms). Pure, tested. */
export function percentileFps(frameMs: number[], percentile = 5): number {
  if (!frameMs.length) return 0;
  const fps = frameMs.map(ms => 1000 / Math.max(ms, 0.001)).sort((a, b) => a - b);
  const index = Math.min(fps.length - 1, Math.floor((percentile / 100) * fps.length));
  return fps[index];
}

export class FpsMeter {
  private readonly el: HTMLElement | null;
  private frames: Array<{ t: number; ms: number }> = [];
  private logic: number[] = [];
  private lastFrame = 0;
  private lastReport = 0;
  snapshot: PerfSnapshot | null = null;

  constructor(
    private readonly drawInfo: () => DrawInfo | null,
    private readonly extra: () => { uiCalls: number; uiMs: number; agents: number; buildings: number },
    parent: HTMLElement | null = document.body,
  ) {
    this.el = parent ? document.createElement('pre') : null;
    if (this.el && parent) {
      this.el.className = 'dev-fps';
      Object.assign(this.el.style, {
        position: 'fixed', left: '4px', bottom: '4px', zIndex: '9999', margin: '0', padding: '4px 6px',
        font: '11px/1.3 ui-monospace, monospace', color: '#d8ffd8', background: 'rgba(0,0,0,.72)',
        borderRadius: '4px', pointerEvents: 'none', whiteSpace: 'pre',
      });
      parent.append(this.el);
    }
  }

  frame(now: number, sample: FrameSample): void {
    if (this.lastFrame) this.frames.push({ t: now, ms: now - this.lastFrame });
    this.lastFrame = now;
    this.logic.push(sample.logicMs);
    while (this.frames.length && now - this.frames[0].t > 10_000) this.frames.shift();
    if (!this.lastReport) this.lastReport = now;
    if (now - this.lastReport >= 1000) this.report(now);
  }

  private report(now: number): void {
    const window1s = this.frames.filter(frame => now - frame.t <= 1000);
    const elapsed = now - this.lastReport;
    const draw = this.drawInfo();
    const extra = this.extra();
    const logicMs = this.logic.reduce((a, b) => a + b, 0) / Math.max(1, this.logic.length);
    this.snapshot = {
      fps: window1s.length * 1000 / Math.max(1, elapsed),
      p5: percentileFps(this.frames.map(frame => frame.ms)),
      calls: draw?.calls ?? -1, triangles: draw?.triangles ?? -1,
      logicMs, logicMaxMs: Math.max(0, ...this.logic),
      uiCallsPerSec: extra.uiCalls * 1000 / elapsed, uiMsPerSec: extra.uiMs * 1000 / elapsed,
      agents: extra.agents, buildings: extra.buildings,
    };
    this.logic = [];
    this.lastReport = now;
    (window as unknown as { __perf?: PerfSnapshot }).__perf = this.snapshot;
    if (this.el) {
      const s = this.snapshot;
      this.el.textContent = `${s.fps.toFixed(0)} fps · p5 ${s.p5.toFixed(0)}\n`
        + `draw ${s.calls} · tri ${(s.triangles / 1000).toFixed(0)}k\n`
        + `logic ${s.logicMs.toFixed(2)} ms (max ${s.logicMaxMs.toFixed(1)})\n`
        + `ui ${s.uiCallsPerSec.toFixed(1)}/s · ${s.uiMsPerSec.toFixed(1)} ms/s\n`
        + `agents ${s.agents} · edif ${s.buildings}`;
    }
  }

  dispose(): void { this.el?.remove(); }
}
