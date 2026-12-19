import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { pushThroughPusher, type PushDeps } from '../../tools/ci/nightly-push';

// Opt-in evidence binding for the 02:00 pusher, as in push-main.ts and nightly-fix-land.ts: TTE_BIND_EVIDENCE=1 only; default off.
const SHA = 'a'.repeat(40);
const START = new Date(2026, 10, 20, 2, 0, 0).getTime();

let dir = '';
beforeEach(() => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'bind-wire-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

function deps(env: Record<string, string | undefined>, calls: string[][]): PushDeps {
  return {
    env, repo: dir, statusDir: dir, now: () => new Date(START), out: () => undefined, sleepSync: () => undefined,
    run: (cmd, args) => {
      calls.push([cmd, ...args]);
      const code = cmd === 'git' && args[0] === 'merge-base' && args[2] === SHA ? 1 : 0;
      return { code, stdout: '', stderr: '' };
    },
  };
}

describe('pushThroughPusher evidence binding', () => {
  it('TTE_BIND_EVIDENCE=1: the pusher refuses without ledger evidence and does not push', () => {
    const calls: string[][] = [];
    const out = pushThroughPusher(deps({ TTE_BIND_EVIDENCE: '1' }, calls), SHA, START, 'test');
    expect(out.kind).toBe('blocked');
    expect(out.reason).toContain('evidence refuses this push');
    expect(calls.some((c) => c[0] === 'git' && c[1] === 'push')).toBe(false);
  });

  it('default off: the same call pushes', () => {
    expect(pushThroughPusher(deps({}, []), SHA, START, 'test').kind).toBe('pushed');
    expect(pushThroughPusher(deps({ TTE_BIND_EVIDENCE: '0' }, []), SHA, START, 'test').kind).toBe('pushed');
  });
});
