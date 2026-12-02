import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { submit, type Deps, type RunResult } from '../../tools/ci/nightly-e2e';

const TIP = 'a'.repeat(40);
const GREEN = 'c'.repeat(40);
const RED = 'd'.repeat(40);
let dir: string;
let calls: string[];
let outs: string[];

const ok = (stdout = '', stderr = ''): RunResult => ({ code: 0, stdout, stderr });
const deps = (): Deps => ({
  env: {},
  repo: join(dir, 'repo'),
  statusDir: join(dir, 'gate'),
  now: () => new Date('2026-11-20T06:00:00Z'),
  run: (cmd, args) => {
    calls.push(`${cmd} ${args.join(' ')}`);
    if (cmd === 'git' && args[0] === 'rev-parse') return ok(`${TIP}\n`);
    if (cmd === 'git' && args[0] === 'rev-list') return ok('5\n');
    if (cmd === 'corepack' && args.includes('tsx')) return ok('detached: pnpm e2e:remote -- --pc-attach raw-3 | --pc-cancel raw-3\n', 'queued raw-3\n');
    return ok();
  },
  out: (s) => { outs.push(s); },
  err: () => undefined,
});
const gate = (state: string, sha: string): void => {
  const g = join(dir, 'gate');
  mkdirSync(g, { recursive: true });
  writeFileSync(join(g, 'pc-gate-status.json'), JSON.stringify({ state, sha, lastGreenSha: GREEN, updatedAt: state === 'red' ? '2026-11-20T05:00:00Z' : '2026-11-19T21:00:00Z' }));
  writeFileSync(join(g, 'pc-gate-history.jsonl'), `${JSON.stringify({ sha: GREEN, state: 'pass', updatedAt: '2026-11-19T21:00:00Z' })}\n`);
};

beforeEach(() => {
  calls = [];
  outs = [];
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'nightly-wgr-'));
  mkdirSync(join(dir, 'repo', '.scratch', 'nightly-wt'), { recursive: true });
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('targetInput passes the red PC gate to chooseTarget (nightly-target-wire-gate-red)', () => {
  it('gate red + green 9 h old: that green, no gate:commit precheck', () => {
    gate('red', RED);
    submit(deps());
    expect(outs.join('')).toContain('last-green');
    expect(outs.join('')).toContain('because gate red at ddddddd');
    expect(calls.some((c) => c.includes('gate:commit'))).toBe(false);
  });
  it('gate not red: the 9 h old green is stale, tip with precheck', () => {
    gate('pass', GREEN);
    submit(deps());
    expect(outs.join('')).toContain('(tip:');
    expect(calls.some((c) => c.includes('gate:commit'))).toBe(true);
  });
});
