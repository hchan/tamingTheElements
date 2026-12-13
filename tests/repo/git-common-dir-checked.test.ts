import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EXIT_UNKNOWN, gitCommonDir, gitCommonDirOrExit } from '../../tools/ci/git-common-dir';
import { nightlyLockHeld } from '../../tools/ci/redmain-fix';

const ok = { status: 0, stdout: '/x/.git\n' };
describe('git common dir is checked', () => {
  it('returns the path on success', () => {
    expect(gitCommonDir('/r', () => ok)).toBe('/x/.git');
  });
  it('failing git is unknown (22), never an empty or relative dir', () => {
    for (const bad of [{ status: 128, stdout: '' }, { status: 0, stdout: '' }, { status: null, stdout: '', error: new Error('ENOENT') }, { status: 0, stdout: '.git\n' }]) {
      expect(gitCommonDir('/r', () => bad)).toBeUndefined();
      let code = 0;
      const exit = ((c: number) => { code = c; throw new Error('exit'); }) as (c: number) => never;
      expect(() => gitCommonDirOrExit('/r', () => bad, exit)).toThrow('exit');
      expect(code).toBe(EXIT_UNKNOWN);
    }
  });
  it('no rev-parse stdout.trim() is left unchecked in the four runs', () => {
    for (const f of ['push-slot', 'nightly-diagnose-slot', 'nightly-fix', 'redmain-fix']) {
      const src = readFileSync(`tools/ci/${f}.ts`, 'utf8');
      expect(src, f).not.toMatch(/--git-common-dir[^\n]*\.stdout\.trim\(\)/);
      expect(src, f).toContain('gitCommonDirOrExit');
    }
  });
  it('a lock read that throws EACCES means held; ENOENT means free', () => {
    const now = new Date();
    const fail = (code: string) => () => { throw Object.assign(new Error(code), { code }); };
    expect(nightlyLockHeld('/d', now, 0, { stat: fail('EACCES'), read: () => '' })).toBe(true);
    expect(nightlyLockHeld('/d', now, 0, { stat: fail('ENOENT'), read: () => '' })).toBe(false);
  });
});
