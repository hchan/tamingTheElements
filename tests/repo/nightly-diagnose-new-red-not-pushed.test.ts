import { describe, expect, it } from 'vitest';
import { diagnose, exitFor, type DiagInput, type StatusLite } from '../../tools/ci/nightly-diagnose';

// 2026-12-21 05:00 local: the 05:00 push slot refused ("no fresh target": new reds, last green run already in origin/main), main 211 ahead,
// origin/main last moved 2026-12-21 02:23 (the 02:00 slot pushed an older green sha;
// the real cause: that move made diagnose treat the night as pushed).
const now = new Date(2026, 11, 21, 5, 0, 12);
const push: StatusLite = {
  pushed: false,
  untestedLocal: 0,
  finishedAt: new Date(2026, 11, 21, 5, 0, 11).toISOString(),
  blockers: ["no fresh target: tonight's full run at e7d792b had new reds and the last green full run 902d0c7 is already contained in origin/main (nothing to push); a fresh green full run of current main is needed"],
};
const base: DiagInput = { now, push, mainAhead: true, originMovedAt: new Date(2026, 11, 21, 2, 23, 35), logPath: 'log' };

describe('nightly:diagnose with a new-red night that refused to push while main is ahead', () => {
  it('is exit 20 (the blocker text says "nothing to push", but main is 211 ahead)', () => {
    const d = diagnose(base);
    expect(d.needsFix).toBe(true);
    expect(exitFor(d, [])).toBe(20);
  });
  it('stays fine when origin/main moved after the refusal (a later push)', () => {
    expect(exitFor(diagnose({ ...base, originMovedAt: new Date(2026, 11, 21, 5, 30, 0) }), [])).toBe(0);
  });
  it('stays fine when main is not ahead of origin/main', () => {
    const d = diagnose({ ...base, mainAhead: false, nothingToPush: true });
    expect(exitFor(d, [])).toBe(0);
  });
});
