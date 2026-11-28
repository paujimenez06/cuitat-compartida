# Prioritized notices (task 026)

`Toasts.push(text, { priority })` accepts `conflict`, `reward`, or `info` (default).
`GameUI.notify` forwards the same API. The existing constructor duration argument
is retained for compatibility; the game uses the default **4000 ms**.

- `ToastQueue.ts`: DOM-independent scheduler with an injectable real-time clock,
  immutable snapshots, subscriptions, dismissal and a responsive visible limit.
- `Toasts.ts`: keyed DOM view, viewport listener and conflict callback. Each notice
  is a keyboard-operable button in a `role=status` live region: polite for ordinary
  notices/rewards, assertive for conflicts. Conflict notices include ⚠ and invoke
  the constructor's second argument callback after being dismissed.
- `toasts.css`: dark translucent cards centered below the status bar, at most two
  on desktop and one at widths **≤900 px**. Only cards capture pointer input;
  the surrounding wrapper lets map gestures pass through. Touch targets are at
  least 44 px. Reduced-motion preferences disable entry animation.
- `ToastQueue.test.ts`: fake-clock tests of priority/FIFO, capacity, deadlines,
  duplicate merging, overflow, mobile resizing and cleanup.
- `Toasts.test.ts`: happy-dom tests of limits, live regions, callback, dismissal,
  duplicate DOM identity, text safety, reward persistence and lifecycle.

## Scheduling decisions

Visible notices are never preempted: each gets four full seconds of visible time.
Priority affects only which pending notice enters a free slot; equal priority is
FIFO. The six-entry cap applies to the **waiting queue**, in addition to the one
or two visible notices. On overflow the oldest pending info is dropped first.
If all pending notices are important, the oldest lowest-priority pending entry is
dropped to keep the queue bounded; an incoming info cannot evict a reward/conflict.

Exact duplicate text merges across visible and waiting notices as `×2`, `×3`, etc.
A higher-priority duplicate promotes its existing entry, never downgrades it, and
never restarts a visible deadline. After expiry, the same text is a new notice.
Switching to mobile suspends the extra visible notice with its remaining time
and returns it to the priority queue, so time spent waiting does not count as read.
Timers use real milliseconds independently of simulation speed, pause or day skips.

In `app.ts`, only existing notify calls receive priority options: mission/milestone
rewards, open-conflict interruptions, conflict/protest notifications from the
convivencia callback, household displacement and demolition that removes access.
Other calls and ordinary convivencia validation errors retain info priority.

## Verification

From `frontend/`:

```sh
npm run build
npm test
```

The reward regression runs at both limits: a reward followed by three info notices
remains visible at 3999 ms and expires at 4000 ms. No API key/network is needed.

The compositor callback is wired in `GameUI.ts` with the integrator's explicit
coordination approval (21:44): it cancels the active tool and opens the existing
Conflictes provider until task 022 is integrated. The adjacent
`TODO(022): this.showNotices()` marks the single replacement the integrator
requested for the new 🔔 hub. No NoticesPanel/PanelHost changes belong to this task.
