import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  diagnose, EXIT_MARKED, EXIT_NEEDS_FIX, exitFor, LOCK_MAX_AGE_MS, lockHeld, MISSED_PUSH_CHECK_HOUR, nightKey, reflogMovedAt, statusNight, type DiagInput, type StatusLite,
} from '../../tools/ci/nightly-diagnose';
import { LOCK_STALE_MS } from '../../tools/ci/nightly-fix-logic-schedule';
import type { FailureResult } from '../../tools/ci/nightly-fix-logic-types';

const at = (h: number, m = 0, day = 30): Date => new Date(2026, 10, day, h, m, 0);
const base: DiagInput = { now: at(8), mainAhead: true, logPath: 'LOG' };
const red = (h = 2, m = 30): StatusLite => ({ pushed: false, finishedAt: at(h, m).toISOString(), blockers: ['gate:commit red'] });
const ok = (h = 2, m = 30): StatusLite => ({ pushed: true, finishedAt: at(h, m).toISOString() });

describe('nightly:diagnose', () => {
  it('exit codes: 0 fine, 20 needs fix, 21 marked, --mark 21', () => {
    expect(EXIT_NEEDS_FIX).toBe(20);
    expect(EXIT_MARKED).toBe(21);
    expect(exitFor({ needsFix: false, alreadyMarked: false }, [])).toBe(0);
    expect(exitFor({ needsFix: false, alreadyMarked: false }, ['--mark'])).toBe(0);
    expect(exitFor({ needsFix: true, alreadyMarked: false }, [])).toBe(20);
    expect(exitFor({ needsFix: true, alreadyMarked: true }, [])).toBe(21);
    expect(exitFor({ needsFix: true, alreadyMarked: false }, ['--mark'])).toBe(21);
  });

  it('pushed:false with blockers yields a brief with reason, error tail, log path and slug', () => {
    const real: FailureResult[] = [
      { file: 'a.spec.ts', title: 't', outcome: 'unfixed', rounds: 1, reason: 'still red', errorTail: ['l1', 'l2', 'l3', 'l4'] },
      { file: 'b.spec.ts', title: 'ok', outcome: 'fixed', rounds: 1, reason: 'gone' },
    ];
    const d = diagnose({ ...base, fix: { ...red(), blockers: ['precheck red'], results: real } });
    expect(d.needsFix).toBe(true);
    expect(d.brief).toContain('precheck red');
    expect(d.brief).toContain('a.spec.ts t (unfixed): still red');
    expect(d.brief).toContain('l4');
    expect(d.brief).not.toContain('l1');
    expect(d.brief).not.toContain('b.spec.ts');
    expect(d.brief).toContain('LOG');
    expect(d.brief).toContain('never git push');
    expect(d.slug).toBe('nightly-not-pushed-2026-11-30');
    expect(d.brief).toContain('pool:check nightly-not-pushed-2026-11-30 --claim');
  });

  it('a blocked push status carrying pushedSha is NOT pushed (pushedSha is written on every push status)', () => {
    const push: StatusLite = { pushed: false, finishedAt: at(3).toISOString(), pushedSha: 'a'.repeat(40), blockers: ['gate:commit red'], untestedLocal: 3 };
    expect(diagnose({ ...base, push }).needsFix).toBe(true);
  });

  it('in the fix status pushedSha means pushed', () => {
    expect(diagnose({ ...base, fix: { pushed: false, finishedAt: at(3).toISOString(), pushedSha: 'a'.repeat(40), blockers: ['x'] } }).needsFix).toBe(false);
  });

  it('a pushed night is fine, even when the other status is a newer pushed:false', () => {
    expect(diagnose({ ...base, push: ok(2, 30), fix: red(3, 0) }).needsFix).toBe(false);
    expect(diagnose({ ...base, fix: ok(2, 30), push: red(3, 0) }).needsFix).toBe(false);
  });

  it('pushed:true, main ahead, origin moved at 01:50, now 06:00 is fine', () => {
    expect(diagnose({ ...base, now: at(6), push: ok(2, 30), originMovedAt: at(1, 50) }).needsFix).toBe(false);
  });

  it('pushed:false is judged by its own fields: no blockers and nothing untested is fine', () => {
    expect(diagnose({ ...base, push: { pushed: false, finishedAt: at(3).toISOString() } }).needsFix).toBe(false);
    expect(diagnose({ ...base, push: { pushed: false, finishedAt: at(3).toISOString(), untestedLocal: 2 } }).needsFix).toBe(true);
  });

  it('an interim pushed:false while the fix lock is held is ignored', () => {
    expect(diagnose({ ...base, lockHeld: true, fix: red() }).needsFix).toBe(false);
  });

  it('the fix lock counts as held until LOCK_STALE_MS, the same limit acquireLock uses (7 h held, 12 h stale)', () => {
    const now = at(6).getTime();
    expect(LOCK_MAX_AGE_MS).toBe(LOCK_STALE_MS);
    expect(lockHeld(now - 5 * 3600_000, now)).toBe(true);
    expect(lockHeld(now - 7 * 3600_000, now)).toBe(true);
    expect(lockHeld(now - 12 * 3600_000, now)).toBe(false);
    expect(lockHeld(now - 30 * 3600_000, now)).toBe(false);
    expect(lockHeld(undefined, now)).toBe(false);
  });

  it('missed push is only flagged from 05:00, with no status tonight', () => {
    expect(MISSED_PUSH_CHECK_HOUR).toBe(5);
    const stale = { originMovedAt: new Date(2026, 10, 29, 12, 0, 0) };
    expect(diagnose({ ...base, ...stale, now: at(4, 59) }).needsFix).toBe(false);
    expect(diagnose({ ...base, ...stale, now: at(MISSED_PUSH_CHECK_HOUR) }).needsFix).toBe(true);
    expect(diagnose({ ...base, originMovedAt: at(2, 40), now: at(6) }).needsFix).toBe(false);
    expect(diagnose({ ...base, ...stale, mainAhead: false, now: at(6) }).needsFix).toBe(false);
    expect(diagnose({ ...base, now: at(6) }).needsFix).toBe(false);
  });

  it('reflogMovedAt parses the unix time from %gd output', () => {
    expect(reflogMovedAt('refs/remotes/origin/main@{1764500000}')?.getTime()).toBe(1764500000_000);
    expect(reflogMovedAt('')).toBeUndefined();
    expect(reflogMovedAt(undefined)).toBeUndefined();
  });

  it('night keys: 00:00-01:59 and 22:00-23:59 statuses belong to the slot they precede', () => {
    expect(nightKey(at(1, 0))).toBe('2026-11-29');
    expect(nightKey(at(2, 0))).toBe('2026-11-30');
    expect(statusNight(at(23, 0, 29))).toBe('2026-11-30');
    expect(statusNight(at(1, 0))).toBe('2026-11-30');
    expect(statusNight(at(2, 0))).toBe('2026-11-30');
    expect(statusNight(at(21, 59))).toBe('2026-11-30');
    const d = diagnose({ ...base, push: { pushed: true, finishedAt: at(23, 30, 29).toISOString() }, fix: red(3) });
    expect(d.needsFix).toBe(false);
  });

  it('the marker suppresses a relaunch for the same night only', () => {
    const s = { ...base, fix: red() };
    expect(diagnose({ ...s, marker: '2026-11-30' }).alreadyMarked).toBe(true);
    expect(diagnose({ ...s, marker: '2026-11-29' }).alreadyMarked).toBe(false);
  });

  it('coordinator-loop rule 1 runs it and names exit 21; rule 8 names 05:00', () => {
    const rules = readFileSync('.claude/rules/coordinator-loop.md', 'utf8');
    expect(rules).toContain('pnpm nightly:diagnose');
    expect(rules).toContain('exit 21');
    expect(rules).toContain('by 05:00 local');
    expect(rules).not.toContain('6 h after');
  });
});
