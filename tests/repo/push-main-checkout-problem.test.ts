import { describe, expect, it } from 'vitest';
import { checkoutProblem } from '../../tools/ci/push-main';

type R = { code: number; stdout: string; stderr: string };
const r = (code: number, stdout: string): R => ({ code, stdout, stderr: '' });

function problem(branch: R, status: R): { out: string | undefined; calls: string[] } {
  const calls: string[] = [];
  const out = checkoutProblem(
    (_c, args) => {
      calls.push(args[0] ?? '');
      return args[0] === 'symbolic-ref' ? branch : status;
    },
    '.',
    {},
  );
  return { out, calls };
}

describe('checkoutProblem', () => {
  it('returns undefined for a clean main', () => {
    expect(problem(r(0, 'main\n'), r(0, '')).out).toBeUndefined();
  });
  it('treats whitespace-only porcelain output as clean', () => {
    expect(problem(r(0, 'main\n'), r(0, '\n')).out).toBeUndefined();
  });
  it('refuses another branch by name and skips git status', () => {
    const p = problem(r(0, 'feature\n'), r(0, ''));
    expect(p.out).toBe('not on main (on "feature")');
    expect(p.calls).toEqual(['symbolic-ref']);
  });
  it('refuses a detached HEAD (symbolic-ref fails)', () => {
    expect(problem(r(128, ''), r(0, '')).out).toBe('not on main (on "detached HEAD")');
  });
  it('refuses when symbolic-ref fails even if it printed main', () => {
    expect(problem(r(1, 'main\n'), r(0, '')).out).toBe('not on main (on "main")');
  });
  it('refuses when git status fails', () => {
    expect(problem(r(0, 'main\n'), r(128, '')).out).toBe('git status failed');
  });
  it('refuses a dirty working tree', () => {
    expect(problem(r(0, 'main\n'), r(0, ' M x.ts\n')).out).toBe('working tree is dirty');
  });
});
