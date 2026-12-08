import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { pendingBlocker, pushRoute, pushStatusPath, recordEarlyExit } from '../../tools/ci/nightly-push';
import { pendingStatus, type NightlyStatus } from '../../tools/ci/nightly-status';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('a');
const STILL = 'still running at 02:30: not collected yet (job r1 is not cancelled; collect again later)';
const pending = pendingStatus(SHA, 'r1', '2026-12-02T00:00:00Z', STILL);
const pass: NightlyStatus = { ...pending, state: 'pass', exit: 0, finishedAt: 'f', reason: '' };

describe('nightly push with a still-running full run', () => {
  it('pending routes to no push, even when usable', () => {
    expect(pushRoute({ st: pending, usable: true })).toBe('none');
    expect(pushRoute({ st: pending, usable: false })).toBe('none');
  });

  it('a pass status still routes to push', () => {
    expect(pushRoute({ st: pass, usable: true })).toBe('clean');
    expect(pushRoute({ st: pass, usable: false })).toBe('second-chance');
  });

  it('pendingBlocker names the run and its reason; other states have none', () => {
    expect(pendingBlocker(pending)).toBe(`full run r1 still executing: ${STILL}`);
    expect(pendingBlocker(pass)).toBeUndefined();
    expect(pendingBlocker(undefined)).toBeUndefined();
  });

  it('the early-exit push status carries that reason as the blocker', () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const dir = mkdtempSync(join(process.cwd(), '.scratch', 'pending-blocker-'));
    recordEarlyExit({ statusDir: dir, now: () => new Date('2026-12-02T03:00:00Z'), out: () => undefined }, SHA, pendingBlocker(pending) ?? 'generic', '2026-12-02T00:00:00Z');
    const s = JSON.parse(readFileSync(pushStatusPath(dir), 'utf8')) as { pushed: boolean; blockers: string[] };
    expect(s.pushed).toBe(false);
    expect(s.blockers[0]).toContain('full run r1 still executing');
  });
});
