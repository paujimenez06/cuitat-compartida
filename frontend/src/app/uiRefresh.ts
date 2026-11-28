/**
 * Task 033: the HUD (money, population, happiness, indicators) refreshes once per real second,
 * not every frame. Player actions call `now()` for an immediate refresh.
 * The clock is injectable so tests can drive it without a browser.
 */
export class UiRefresh {
  private last = Number.NEGATIVE_INFINITY;
  /** Total `run` calls and time spent in them since the last `takeStats()`. */
  private calls = 0;
  private spent = 0;

  constructor(
    private readonly run: () => void,
    private readonly intervalMs = 1000,
    private readonly clock: () => number = () => performance.now(),
  ) {}

  /** Refresh right away (after a player action). */
  now(): void {
    const start = this.clock();
    this.run();
    const end = this.clock();
    this.calls++; this.spent += end - start; this.last = start;
  }

  /** Called every frame: refreshes only when the interval has passed since the last refresh. */
  tick(now = this.clock()): boolean {
    if (now - this.last < this.intervalMs) return false;
    this.now();
    return true;
  }

  /** Calls and ms spent since the previous call (for the dev fps counter). */
  takeStats(): { calls: number; ms: number } {
    const stats = { calls: this.calls, ms: this.spent };
    this.calls = 0; this.spent = 0;
    return stats;
  }
}
