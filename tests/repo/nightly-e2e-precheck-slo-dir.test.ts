import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { precheck, type Deps, type RunResult } from '../../tools/ci/nightly-e2e';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('c');
const ok: RunResult = { code: 0, stdout: '', stderr: '' };
let dir: string;

beforeEach(() => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'precheck-slo-'));
  mkdirSync(join(dir, 'repo'), { recursive: true });
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('nightly-e2e precheck isolates TTE_SLO_DIR', () => {
  it('gives the gate:commit child a fresh empty dir that is removed afterwards', () => {
    let seen = '';
    let existedEmpty = false;
    const d: Deps = {
      env: { TTE_SLO_DIR: '/live/shared/slo' },
      repo: join(dir, 'repo'),
      statusDir: join(dir, 'gate'),
      now: () => new Date('2026-12-10T21:00:00Z'),
      run: (_cmd, args, _cwd, env) => {
        if (args.includes('gate:commit')) {
          seen = env.TTE_SLO_DIR ?? '';
          existedEmpty = seen !== '' && existsSync(seen) && readdirSync(seen).length === 0;
        }
        return ok;
      },
      out: () => undefined,
      err: () => undefined,
    };
    expect(precheck(d, join(dir, 'wt'), SHA)).toBe('pass');
    expect(seen).not.toBe('');
    expect(seen).not.toBe('/live/shared/slo');
    expect(existedEmpty).toBe(true);
    expect(existsSync(seen)).toBe(false);
  });
});
