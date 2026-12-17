import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PIN_TESTS, RATCHET_TESTS, planSteps } from '../../tools/ci/gate-fast';

describe('gate:fast always runs the fast whole-repo ratchets', () => {
  it('pins the argv and tmpdir ratchets that failed a PC gate:commit on 2026-12-17', () => {
    expect(RATCHET_TESTS).toContain('tests/repo/argv-unknown-flag-ratchet.test.ts');
    expect(RATCHET_TESTS).toContain('tests/repo/no-tmpdir-in-tests.test.ts');
  });
  it('lists every tests/repo *-ratchet.test.ts that exists', () => {
    const onDisk = readdirSync('tests/repo').filter((f) => /-ratchet\.test\.ts$/.test(f)).map((f) => `tests/repo/${f}`);
    expect(onDisk.filter((t) => !(RATCHET_TESTS as readonly string[]).includes(t))).toEqual([]);
  });
  it('a src-only change still runs them by name', () => {
    const step = planSteps(['src/core/x.ts'], 'HEAD~1', []).chain.find((s) => s.name === 'test:pins');
    for (const t of RATCHET_TESTS) expect(step?.args).toContain(t);
    expect(PIN_TESTS).toContain('tests/repo/no-tmpdir-in-tests.test.ts');
  });
});
