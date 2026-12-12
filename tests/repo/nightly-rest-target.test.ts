import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { submit, type Deps, type RunResult } from '../../tools/ci/nightly-e2e';

const TIP = 'a'.repeat(40);
const GREEN = 'c'.repeat(40);
let dir: string;
let outs: string[];

const ok = (stdout = ''): RunResult => ({ code: 0, stdout, stderr: '' });
const deps = (): Deps => ({
  env: {},
  repo: join(dir, 'repo'),
  statusDir: join(dir, 'gate'),
  now: () => new Date('2026-12-06T10:05:00Z'),
  run: (cmd, args) => {
    if (cmd === 'git' && args[0] === 'rev-parse') return ok(`${TIP}\n`);
    if (cmd === 'git' && args[0] === 'rev-list') return ok('5\n');
    return ok();
  },
  out: (s) => { outs.push(s); },
  err: () => undefined,
});

beforeEach(() => {
  outs = [];
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'nightly-rest-target-'));
  mkdirSync(join(dir, 'repo', '.scratch', 'nightly-wt'), { recursive: true });
  mkdirSync(join(dir, 'gate'), { recursive: true });
  writeFileSync(join(dir, 'gate', 'pc-gate-status.json'), JSON.stringify({ state: 'pass', sha: GREEN, lastGreenSha: GREEN, updatedAt: '2026-12-06T09:00:00Z' }));
  writeFileSync(join(dir, 'gate', 'pc-gate-history.jsonl'), `${JSON.stringify({ sha: GREEN, state: 'pass', updatedAt: '2026-12-06T09:00:00Z' })}\n`);
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('the rest tier finds the PC-gate green in tte-gate, not in its rest/ subdir (process-weekly-rest-stale-tip)', () => {
  it('rest tier targets the fresh PC green', () => {
    submit(deps(), 'rest');
    expect(outs.join('')).toContain(`target ${GREEN.slice(0, 7)} (last-green`);
  });
});
