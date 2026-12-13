import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { main, type Deps } from '../../tools/ci/nightly-e2e';

let dir: string;
let calls: string[];
let err: string;

const deps = (): Deps => ({
  env: {},
  repo: join(dir, 'repo'),
  statusDir: join(dir, 'gate'),
  now: () => new Date('2026-11-20T06:00:00Z'),
  run: (cmd, args) => {
    calls.push(`${cmd} ${args.join(' ')}`);
    return { code: 1, stdout: '', stderr: 'fake' };
  },
  out: () => undefined,
  err: (s) => { err += s; },
});

beforeEach(() => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'nightly-args-'));
  mkdirSync(join(dir, 'repo'), { recursive: true });
  mkdirSync(join(dir, 'gate'), { recursive: true });
  calls = [];
  err = '';
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('nightly-e2e rejects unknown flags and extra arguments', () => {
  for (const cmd of ['submit', 'submit-retry', 'collect', 'status']) {
    it(`${cmd} --dry-run exits 2 with a usage line and runs nothing`, () => {
      expect(main([cmd, '--dry-run'], deps())).toBe(2);
      expect(calls).toEqual([]);
      expect(err.trim().split('\n')).toHaveLength(1);
      expect(err).toContain('usage');
    });
    it(`${cmd} --help and an extra positional exit 2`, () => {
      expect(main([cmd, '--help'], deps())).toBe(2);
      expect(main([cmd, 'extra'], deps())).toBe(2);
      expect(calls).toEqual([]);
    });
  }
  it('a bad flag next to --tier still exits 2', () => {
    expect(main(['submit', '--tier=rest', '--dry-run'], deps())).toBe(2);
    expect(calls).toEqual([]);
  });
  it('--tier forms and a leading -- still pass the check (status runs)', () => {
    expect(main(['--', 'status', '--tier=full'], deps())).toBe(0);
    expect(main(['status', '--tier', 'full'], deps())).toBe(0);
  });
});
