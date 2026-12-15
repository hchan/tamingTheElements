import { describe, expect, it } from 'vitest';
import { diagnose, exitFor, nightlySig, type DiagInput, type NightlyLite } from '../../tools/ci/nightly-diagnose';

// 2026-12-15 16:00 local: collected red full e2e, three unrecorded specs, no fix/push status after it.
const now = new Date(2026, 11, 15, 16, 0, 0);
const at = (h: number): string => new Date(2026, 11, 15, h, 0, 0).toISOString();
const nightly: NightlyLite = {
  state: 'red',
  sha: 'd8d6dd8aaaaaaa',
  finishedAt: at(15),
  unrecorded: [
    { file: 'tests/e2e/a.spec.ts', title: 'a' },
    { file: 'tests/e2e/b.spec.ts', title: 'b' },
    { file: 'tests/e2e/c.spec.ts', title: 'c' },
  ],
};
const base: DiagInput = { now, nightly, mainAhead: true, logPath: 'log' };

describe('nightly:diagnose with a red collected night', () => {
  it('is exit 20 with no fix/push status, even though origin/main moved after the 02:00 slot (older sha)', () => {
    const d = diagnose({ ...base, originMovedAt: new Date(2026, 11, 15, 5, 0, 0) });
    expect(d.needsFix).toBe(true);
    expect(exitFor(d, [])).toBe(20);
  });
  it('is exit 20 before 05:00 too (no missed-push hour wait)', () => {
    const d = diagnose({ ...base, now: new Date(2026, 11, 15, 3, 0, 0), nightly: { ...nightly, finishedAt: at(2) } });
    expect(exitFor(d, [])).toBe(20);
  });
  it('is exit 21 when the marker carries this night and signature', () => {
    const first = diagnose(base);
    const d = diagnose({ ...base, marker: first.night, markerSig: nightlySig(nightly) });
    expect(exitFor(d, [])).toBe(21);
  });
  it('re-briefs when the failures changed after the marker (marker does not suppress forever)', () => {
    const first = diagnose(base);
    const changed = { ...nightly, unrecorded: nightly.unrecorded.slice(1) };
    const d = diagnose({ ...base, nightly: changed, marker: first.night, markerSig: nightlySig(nightly) });
    expect(d.alreadyMarked).toBe(false);
    expect(exitFor(d, [])).toBe(20);
  });
  it('re-briefs when the marker predates signatures', () => {
    expect(exitFor(diagnose({ ...base, marker: diagnose(base).night }), [])).toBe(20);
  });
  it('stays fine when a push or fix status finished after the nightly', () => {
    const st = { pushed: true, finishedAt: at(16) };
    expect(diagnose({ ...base, push: st }).needsFix).toBe(false);
    expect(diagnose({ ...base, originMovedAt: new Date(2026, 11, 15, 15, 30, 0) }).needsFix).toBe(false);
  });
  it('stays fine when nothing is ahead, the fix loop holds its lock, or the night is green', () => {
    expect(diagnose({ ...base, mainAhead: false, nothingToPush: true }).needsFix).toBe(false);
    expect(diagnose({ ...base, lockHeld: true }).needsFix).toBe(false);
    expect(diagnose({ ...base, nightly: { ...nightly, state: 'pass', unrecorded: [] } }).needsFix).toBe(false);
  });
  it('defers to the classified status when one finished after the nightly', () => {
    const d = diagnose({ ...base, fix: { pushed: false, finishedAt: at(16), blockers: ['x'], untestedLocal: 1 } });
    expect(d.needsFix).toBe(true);
    expect(d.sig).toBe('');
  });
});
