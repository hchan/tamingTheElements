import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { fix } from '../../tools/ci/nightly-fix';
import { notRunStatus } from '../../tools/ci/nightly-status';
import { calls, deps, dir, SHA, status, useHarness } from './nightly-fix-harness';

const REASON = 'precheck failed at ccccccc; not submitted';

describe('nightly-fix writes a status even when the nightly gave it nothing to fix', () => {
  useHarness();
  it('a not-run nightly: fresh nothing-to-fix status whose blocker is the precheck reason', () => {
    const t = new Date(2026, 10, 20, 6, 0, 0).toISOString();
    mkdirSync(join(dir, 'gate'), { recursive: true });
    writeFileSync(join(dir, 'gate', 'nightly-status.json'), JSON.stringify(notRunStatus(SHA, t, t, null, REASON)));
    expect(fix(deps(), false, {})).toBe(0);
    const s = status();
    expect(s.state).toBe('nothing-to-fix');
    expect(s.pushed).toBe(false);
    expect(s.blockers).toEqual([`nightly not-run: ${REASON}`]);
    expect(calls).toEqual([]);
  });
  it('no nightly status at all: still a status, with a reason', () => {
    fix(deps(), false, {});
    expect(status().blockers).toEqual(['nightly: no status recorded']);
  });
});
