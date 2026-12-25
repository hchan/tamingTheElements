// idea e2e-help-flag-submits-full-run-1224: `pnpm e2e --help` submitted a full PC run. Every way out to the PC is stubbed here.
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** Every call that would lock, probe, count, snapshot or submit is counted. */
const h = vi.hoisted(() => ({ reached: [] as string[] }));
vi.mock('../../tools/ci/pc-probe', async (orig) => ({
  ...(await orig<typeof import('../../tools/ci/pc-probe')>()),
  probe: () => {
    h.reached.push('probe');
    return Promise.reject(new Error('probe reached (stub, no ssh)'));
  },
}));
vi.mock('../../tools/ci/e2e-route-remote', async (orig) => ({
  ...(await orig<typeof import('../../tools/ci/e2e-route-remote')>()),
  defaultRemote: () => {
    h.reached.push('remote');
    return {};
  },
  queueEnabled: () => false,
  viaQueue: () => false,
  runPc: () => {
    h.reached.push('runPc');
    return Promise.resolve(0);
  },
}));
vi.mock('../../tools/ci/e2e-route-lanes', async (orig) => ({
  ...(await orig<typeof import('../../tools/ci/e2e-route-lanes')>()),
  realCount: () => {
    h.reached.push('count');
    return undefined;
  },
}));

import { main } from '../../tools/ci/e2e-route';
import { gitInit } from './helpers/git-fixture';

// TTE_REMOTE set and no CI: the route can never be a local browser run.
const env = { TTE_REMOTE: 'fake-alias-for-test', TTE_E2E_RETRY_89_SEC: '0' };
let repo = '';
let out = '';
let err = '';

beforeEach(() => {
  h.reached.length = 0;
  out = '';
  err = '';
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  repo = mkdtempSync(join(process.cwd(), '.scratch', 'route-help-'));
  gitInit(repo);
  vi.spyOn(process.stdout, 'write').mockImplementation((c) => ((out += String(c)), true));
  vi.spyOn(process.stderr, 'write').mockImplementation((c) => ((err += String(c)), true));
});
afterEach(() => {
  vi.restoreAllMocks();
  rmSync(repo, { recursive: true, force: true });
});

const resultFile = (): boolean => existsSync(join(repo, '.scratch', 'e2e-result.json'));

describe('--help never submits', () => {
  it.each([
    ['run', '--help'],
    ['run', '-h'],
    ['run', '--', '--help'],
    ['run', 'tests/e2e/a.spec.ts', '--', '-h'],
    ['smoke', '--help'],
    ['pages', '--help'],
    ['flake', '--', '-h'],
    ['run', '--pc', '--help'],
    ['run', '--full', '--pc-detach', '--help'],
    ['run', '--local', '--help'],
    ['run', '--nope', '--help'],
  ].map((argv) => ({ line: argv.join(' '), argv })))('$line: exits 0 with the usage and touches nothing', async ({ argv }) => {
    expect(await main(argv, env, repo)).toBe(0);
    expect(h.reached).toEqual([]);
    expect(resultFile()).toBe(false);
    for (const want of ['specs', '--repeat-each', 'TTE_E2E_SHORT_BUSY_WAIT_SEC', 'docs/TESTING.md', '93', '94', '95', '98', '99']) expect(out).toContain(want);
  });
});

describe('an unknown flag is refused with exit 98, not submitted', () => {
  it.each([
    ['run', '--halp'],
    ['run', '--', '--dry-run'],
    ['run', '-z'],
    ['run', '--pc-lanes=short'],
    ['run', '--repeat', '3'],
    ['smoke', '--version'],
    ['pages', '--nope=1'],
    ['flake', '--repeat-times', '3', 'a.spec.ts'],
    ['run', '--pc-detach', '--fulll'],
  ].map((argv) => ({ line: argv.join(' '), argv })))('$line', async ({ argv }) => {
    expect(await main(argv, env, repo)).toBe(98);
    expect(h.reached).toEqual([]);
    expect(err).toContain('unknown flag');
    expect(err).toContain('--help');
  });

  it('a known invocation still goes on to the PC', async () => {
    expect(await main(['run', '--repeat-each', '2', '-g', 'x', 'a.spec.ts'], env, repo)).not.toBe(98);
    expect(h.reached).toContain('probe');
  });
});
