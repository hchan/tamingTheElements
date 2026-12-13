import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { status, type Deps } from '../../tools/ci/nightly-e2e';
import { fakeSha } from './helpers/fake-sha';

let dir: string;
let out: string;

const deps = (): Deps => ({
  env: {},
  repo: join(dir, 'repo'),
  statusDir: join(dir, 'gate'),
  now: () => new Date('2026-11-20T06:00:00Z'),
  run: () => ({ code: 1, stdout: '', stderr: 'fake' }),
  out: (s) => { out += s; },
  err: () => undefined,
});
const writePre = (failing: string[]): void => {
  writeFileSync(join(dir, 'gate', 'nightly-precheck.json'), JSON.stringify({ schema: 1, sha: fakeSha('c'), pass: false, finishedAt: '2026-11-20T05:00:00Z', failing, tail: ['boom'] }));
};

beforeEach(() => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'nightly-stale-'));
  mkdirSync(join(dir, 'repo', 'tests', 'repo'), { recursive: true });
  mkdirSync(join(dir, 'gate'), { recursive: true });
  out = '';
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('status flags a precheck whose failing test files are gone', () => {
  it('prints the stale line and no FAIL blocker when every named file is deleted', () => {
    writePre(['tests/repo/gone.test.ts > a case']);
    expect(status(deps())).toBe(0);
    expect(out).toContain('stale: failing test file deleted');
    expect(out).not.toContain(': FAIL');
  });
  it('keeps the FAIL blocker when a named file still exists', () => {
    writeFileSync(join(dir, 'repo', 'tests', 'repo', 'here.test.ts'), '');
    writePre(['tests/repo/gone.test.ts > a', 'tests/repo/here.test.ts > b']);
    status(deps());
    expect(out).toContain(': FAIL');
    expect(out).not.toContain('stale: failing test file deleted');
  });
  it('keeps the FAIL blocker when no test file is named', () => {
    writePre(['tsc: error TS1']);
    status(deps());
    expect(out).toContain(': FAIL');
    expect(out).not.toContain('stale: failing test file deleted');
  });
});
