import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { importantFiles, loadInputs } from '../../tools/ci/e2e-nightly-set';
import { main, readStatus, type Deps, type RunResult } from '../../tools/ci/nightly-e2e';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('d');
let dir: string;
let calls: { cmd: string; args: string[] }[];

function deps(): Deps {
  return {
    env: {},
    repo: join(dir, 'repo'),
    statusDir: join(dir, 'gate'),
    now: () => new Date('2026-12-13T21:00:00Z'),
    run: (cmd, args): RunResult => {
      calls.push({ cmd, args: [...args] });
      if (cmd === 'git' && args[0] === 'rev-parse') return { code: 0, stdout: `${SHA}\n`, stderr: '' };
      if (cmd === 'corepack') return { code: 0, stdout: 'detached: pnpm e2e:remote -- --pc-attach raw-9\n', stderr: 'queued raw-9\n' };
      return { code: 0, stdout: '', stderr: '' };
    },
    out: () => undefined,
    err: () => undefined,
  };
}
const specsAfterDetach = (): string[] => {
  const args = calls.find((c) => c.args.includes('--pc-detach'))?.args ?? [];
  return args.slice(args.indexOf('--pc-detach') + 1);
};

beforeEach(() => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'nightly-default-tier-'));
  mkdirSync(join(dir, 'repo', '.scratch', 'nightly-wt'), { recursive: true });
  calls = [];
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('nightly-e2e submit default tier', () => {
  it('no --tier submits the important spec list and records the important tier', () => {
    expect(main(['submit'], deps())).toBe(0);
    expect(specsAfterDetach()).toEqual(importantFiles(loadInputs()).map((f) => `tests/e2e/${f}`));
    expect(readStatus(join(dir, 'gate'))?.tier).toBe('important');
  });
  it('--tier full gives no spec list (the full suite)', () => {
    expect(main(['submit', '--tier', 'full'], deps())).toBe(0);
    expect(calls.some((c) => c.args.includes('--pc-detach'))).toBe(true);
    expect(specsAfterDetach()).toEqual([]);
    expect(readStatus(join(dir, 'gate'))?.tier).toBeUndefined();
  });
  it('unknown flags still exit 2 and run nothing', () => {
    expect(main(['submit', '--dry-run'], deps())).toBe(2);
    expect(calls).toEqual([]);
  });
});
