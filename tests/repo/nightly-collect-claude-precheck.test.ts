import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { main } from '../../tools/ci/nightly-fix';
import { pendingStatus } from '../../tools/ci/nightly-status';
import { calls, deps, dir, out, SHA, setClock, status, useHarness, writeRed } from './nightly-fix-harness';
import type { FixDeps } from '../../tools/ci/nightly-fix';

useHarness();

const night = (): Date => new Date(2026, 10, 20, 2, 0, 0);
const submitted = (): void => {
  mkdirSync(join(dir, 'gate'), { recursive: true });
  writeFileSync(join(dir, 'gate', 'nightly-status.json'), JSON.stringify(pendingStatus(SHA, 'raw-1', new Date(2026, 10, 19, 23, 0, 0).toISOString())));
};
/** The harness answers every non-claude command with success; make the named pre-step fail with a one-line reason. */
const failing = (d: FixDeps, needle: string, stdout: string): FixDeps => ({
  ...d,
  run: (cmd, args, cwd, env, t) => ([cmd, ...args].join(' ').includes(needle) ? { code: 1, stdout, stderr: '' } : d.run(cmd, args, cwd, env, t)),
});

describe('02:00 collect-and-fix runs the claude pre-steps first', () => {
  it('runs nightly-claude-check before collect and fix --dry-run before the fix loop', () => {
    submitted();
    setClock(night());
    expect(main(['collect-and-fix'], deps({ clock: night(), collectCodes: [1] }))).toBe(0);
    const at = (needle: string): number => calls.findIndex((c) => c.includes(needle));
    expect(at('nightly-claude-check.ts')).toBeGreaterThanOrEqual(0);
    expect(at('nightly-claude-check.ts')).toBeLessThan(at('--pc-attach raw-1'));
    expect(at('nightly:fix --dry-run')).toBeGreaterThan(at('--pc-attach raw-1'));
    expect(status().blockers.join(' ')).not.toContain('precheck:');
  });
  it('a failing claude-check lands in the status blockers and the log, and the job still runs', () => {
    submitted();
    setClock(night());
    const d = failing(deps({ clock: night(), collectCodes: [1] }), 'nightly-claude-check.ts', 'FAIL claude is not logged in (re-authenticate)');
    expect(main(['collect-and-fix'], d)).toBe(0);
    expect(status().blockers).toContain('precheck: claude-check failed: FAIL claude is not logged in (re-authenticate)');
    expect(out).toContain('nightly:precheck claude-check: FAILED FAIL claude is not logged in');
    expect(status().state).toBe('fixed-pushed'); // the fix loop still ran
  });
  it('a failing fix --dry-run lands in the blockers too', () => {
    submitted();
    setClock(night());
    const d = failing(deps({ clock: night(), collectCodes: [1] }), 'nightly:fix --dry-run', 'nightly:fix: dry run could not prepare the worktree');
    main(['collect-and-fix'], d);
    expect(status().blockers.join(' ')).toContain('precheck: fix-dry-run failed: nightly:fix: dry run could not prepare the worktree');
  });
  it('a failing pre-step never leaks a secret into the blockers', () => {
    submitted();
    setClock(night());
    const d = failing(deps({ clock: night(), collectCodes: [1] }), 'nightly-claude-check.ts', 'FAIL ANTHROPIC_API_KEY=sk-secretvalue12345 rejected');
    main(['collect-and-fix'], d);
    expect(status().blockers.join(' ')).not.toContain('secretvalue');
  });
  it('writeRed helper stays available for the plain fix command (no pre-steps there)', () => {
    writeRed();
    main(['run'], deps());
    expect(calls.some((c) => c.includes('nightly-claude-check.ts'))).toBe(false);
  });
});
