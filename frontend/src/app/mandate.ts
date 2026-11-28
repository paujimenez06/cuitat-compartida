import type { Engine } from '../engine';
import { buildMandateReview } from '../engine/mandate';

/** Manual review remains available; automatic reviews occur once per configured interval. */
export function createMandateController(engine: Engine, show: (data: ReturnType<typeof buildMandateReview>, close: () => void) => void) {
  let open = false;
  const lastDay = () => engine.state.decisions.filter(decision => decision.kind === 'mandateReview').at(-1)?.day ?? 0;
  const close = (): void => {
    if (!open) return;
    open = false;
    engine.state.decisions.push({ id: `mandate-${engine.state.time.day}-${engine.state.decisions.length}`, day: engine.state.time.day,
      kind: 'mandateReview', summary: 'Balanç del mandat compartit amb el veïnat', impacts: [] });
    engine.resume('mandate');
  };
  const launch = (): void => {
    if (open) return;
    open = true; engine.pause('mandate');
    show(buildMandateReview(engine.state, lastDay(), engine.state.time.day), close);
  };
  const check = (): void => {
    if (!open && engine.state.time.day - lastDay() >= engine.config.balance.chronicle.intervalDays) launch();
  };
  const off = [engine.bus.on('periodChanged', check), engine.bus.on('timeTick', check)];
  return { launch, check, get isOpen() { return open; }, dispose(): void { off.forEach(unsubscribe => unsubscribe()); if (open) { open = false; engine.resume('mandate'); } } };
}
