import { readFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Fixture root under .scratch (repo rule: no OS temp dir). */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildCheckCommand, firstFailure, mqAddTests, parseBase, runCheckPc, type CheckDeps } from '../../tools/ci/check-pc';
import { TEARDOWN_HANG_EXIT } from '../../tools/ci/e2e-result';
import type { GateQueue } from '../../tools/ci/pc-gate';
import { renderJob } from '../../tools/ci/pc-job';
import { scratchDir } from './helpers/scratch-root';

let dir: string;
beforeEach(() => { dir = scratchDir('check-pc-'); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

function mk(o: { ready?: boolean; rc?: number; log?: string; submitErr?: string } = {}): { d: CheckDeps; lines: string[]; cmds: string[] } {
  const lines: string[] = [];
  const cmds: string[] = [];
  const queue: GateQueue = {
    ready: () => Promise.resolve(o.ready ?? true),
    submit: (id) => (o.submitErr ? Promise.reject(new Error(o.submitErr)) : Promise.resolve(`raw-${id}`)),
    poll: () => Promise.resolve(o.rc ?? 0),
    fetch: (_raw, dest) => {
      if (o.log !== undefined) { // stub PC result: the job's output.log
        mkdirSync(dest, { recursive: true });
        writeFileSync(join(dest, 'output.log'), o.log);
      }
      return Promise.resolve();
    },
    cancel: () => Promise.resolve(),
  };
  return { d: { queue, prepare: (_i, _j, c) => { cmds.push(c); }, changed: () => ['src/a.ts'], preflight: () => ({ ok: true }), guardRun: () => ({ status: 0, output: '' }), contamination: () => undefined, dir, newId: () => 'u1', out: (s) => { lines.push(s); } }, lines, cmds };
}

describe('check:pc', () => {
  it('runs test-tiers.test.ts when a new e2e spec or repo test changed, not otherwise', () => {
    const all = (): boolean => true;
    expect(buildCheckCommand(['tests/e2e/new-thing.spec.ts'], all)).toContain('tests/repo/test-tiers.test.ts');
    expect(buildCheckCommand(['tests/repo/new-thing.test.ts'], all)).toContain('tests/repo/test-tiers.test.ts');
    expect(buildCheckCommand(['src/a.ts', 'tests/e2e/helpers/x.ts'], all)).not.toContain('test-tiers');
  });

  it('checks the module rules when src changed, as merge:queue does: a merge was reverted for one check:pc never ran', () => {
    const all = (): boolean => true;
    expect(buildCheckCommand(['src/game/platform/a.test.ts'], all)).toContain('corepack pnpm depcruise || rc=1');
    expect(buildCheckCommand(['.dependency-cruiser.cjs'], all)).toContain('pnpm depcruise');
    expect(buildCheckCommand(['docs/X.md', 'tests/repo/x.test.ts'], all)).not.toContain('pnpm depcruise'); // a guard's file name may say depcruise
  });

  it('builds tsc, eslint and vitest related for live changed files only', () => {
    const c = buildCheckCommand(['src/a.ts', 'gone.ts', 'README.md'], (p) => p !== 'gone.ts');
    expect(c).toContain('pnpm typecheck');
    expect(c).toContain('eslint');
    expect(c).toContain('vitest related --run --passWithNoTests');
    expect(c).toContain('src/a.ts');
    expect(c).not.toContain('gone.ts');
    expect(c).not.toContain('README.md');
    expect(buildCheckCommand(['README.md'], () => true)).not.toContain('eslint');
  });
  it('renders into a unit-lane gate job without a gate command', () => {
    const { jobSh } = renderJob({ id: '20261130-010101-unit-abc123', lane: 'unit', kind: 'gate', checkCommand: buildCheckCommand(['src/it\'s.ts'], () => true), source: { sha: 'a'.repeat(40) }, command: [], env: {}, fetch: [], preflight: false });
    expect(jobSh).toContain('vitest related');
    expect(jobSh).not.toContain('gate:commit');
  });
  it('finds the first failing file:line in tsc, eslint and vitest output', () => {
    expect(firstFailure('x\nsrc/core/a.ts(12,5): error TS2322: bad\n')).toBe('src/core/a.ts:12');
    expect(firstFailure('/w/src/b.ts\n  7:3  error  no-undef  x\n')).toBe('/w/src/b.ts:7');
    expect(firstFailure(' FAIL  tests/repo/x.test.ts > a\n ❯ tests/repo/x.test.ts:30:9\n')).toBe('tests/repo/x.test.ts:30');
    expect(firstFailure(' FAIL  tests/repo/x.test.ts > a\n')).toBe('tests/repo/x.test.ts');
    expect(firstFailure('all fine')).toBeNull();
  });
  it('green: exit 0, red: exit 1 with the first failure, not run: 94 with no Mac fallback', async () => {
    const g = mk();
    expect(await runCheckPc(g.d)).toBe(0);
    expect(g.lines.join('')).toContain('check:pc ran on: PC');
    expect(g.cmds[0]).toContain('pnpm typecheck');
    const r = mk({ rc: 1, log: 'src/q.ts(3,1): error TS1005: x\n' });
    expect(await runCheckPc(r.d)).toBe(1);
    expect(r.lines.join('')).toContain('FIRST FAILURE: src/q.ts:3');
    for (const n of [mk({ ready: false }), mk({ rc: 94 }), mk({ rc: 95 }), mk({ rc: TEARDOWN_HANG_EXIT })]) {
      expect(await runCheckPc(n.d)).toBe(94);
      expect(n.lines.join('')).not.toContain('Mac (fallback');
      expect(n.lines.at(-1)).toMatch(/^check:pc ran on: nowhere .* -> exit 94\n$/);
    }
  });
  it('prints the job id, a waiting line with the queue position and a final exit line', async () => {
    const g = mk();
    let t = 0;
    let polls = 0;
    g.d.now = () => (t += 30_000);
    g.d.queue = { ...g.d.queue, poll: () => Promise.resolve(++polls < 4 ? undefined : 0), ahead: () => Promise.resolve(2) };
    expect(await runCheckPc(g.d)).toBe(0);
    const all = g.lines.join('');
    expect(all).toContain('check:pc: submitted raw-u1');
    expect(all).toContain('check:pc: waiting for raw-u1: queued behind 2');
    expect(g.lines.at(-1)).toMatch(/^check:pc ran on: PC \(job raw-u1, cpu-unit lane\) -> exit 0\n$/);
  });
  it('ends with a ran-on line for exit 94 from every not-usable path and for docs-only', async () => {
    for (const o of [{ ready: false }, { submitErr: 'boom' }, { rc: 95 }]) {
      const m = mk(o);
      expect(await runCheckPc(m.d)).toBe(94);
      expect(m.lines.at(-1)).toMatch(/^check:pc ran on: nowhere .* -> exit 94\n$/);
    }
    const dd = mk();
    dd.d.changed = () => ['ideas/x.md'];
    expect(await runCheckPc(dd.d)).toBe(0);
    expect(dd.lines.at(-1)).toContain('-> exit 0');
  });
  it('a diff touching tools/ci/mq-add* selects the mq-add tests', () => {
    const list = (): string[] => ['mq-add-guard.test.ts', 'mq-add.test.ts', 'check-pc.test.ts', 'mq-addendum.test.ts'];
    expect(mqAddTests(['tools/ci/mq-add.sh'], list)).toEqual(['tests/repo/mq-add-guard.test.ts', 'tests/repo/mq-add.test.ts']);
    expect(mqAddTests(['tools/ci/other.ts'], list)).toEqual([]);
    const c = buildCheckCommand(['tools/ci/mq-add.sh'], () => true, list);
    expect(c).toContain('tests/repo/mq-add-guard.test.ts');
    expect(c).toContain('vitest related');
  });
  it('parses --base', () => {
    expect(parseBase(['--base', 'abc'])).toBe('abc');
    expect(parseBase([])).toBe('main');
  });
  it('names an infrastructure cause on a red job and keeps exit 1', async () => {
    const r = mk({ rc: 1, log: 'src/q.ts(3,1): error TS1005: x\ntar: Write error\n' });
    expect(await runCheckPc(r.d)).toBe(1);
    expect(r.lines.join('')).toContain('gate infra failure: tar: Write error (not a test red)');
    const t = mk({ rc: 1, log: 'src/q.ts(3,1): error TS1005: x\n' });
    expect(await runCheckPc(t.d)).toBe(1);
    expect(t.lines.join('')).not.toContain('gate infra failure');
  });
  it('names a Mac-side tar write error during submit and keeps exit 94', async () => {
    const r = mk({ submitErr: 'tar: Write error' });
    expect(await runCheckPc(r.d)).toBe(94);
    expect(r.lines.join('')).toContain('gate infra failure: tar: Write error (not a test red)');
  });
  it('submits nothing for a docs-only diff', async () => {
    const { d, lines, cmds } = mk();
    let submits = 0;
    const q = d.queue;
    d.queue = { ...q, submit: (...a) => { submits++; return q.submit(...a); } };
    d.changed = () => ['ideas/done/x.md'];
    expect(await runCheckPc(d)).toBe(0);
    expect(submits).toBe(0);
    expect(cmds).toEqual([]);
    expect(lines.join('')).toContain('docs-only');
  });
  it('uses the cpu-unit lane', () => {
    expect(readFileSync('tools/ci/check-pc.ts', 'utf8')).toContain('realQueue(process.env, repo, UNIT_LANE)');
  });
});
