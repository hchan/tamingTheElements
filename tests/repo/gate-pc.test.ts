import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

/** Fixture root under .scratch (repo rule: no OS temp dir). */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { UNIT_LANE, PC_WAIT_MS, pcNotRunExit, runOnPc, wantPc, type PcDeps } from '../../tools/ci/gate-pc';
import { TEARDOWN_HANG_EXIT } from '../../tools/ci/e2e-result';
import { EXIT_GATE_DIRTY_TREE, dirtyWatched } from '../../tools/ci/gate-dirty-tree';
import { runPcRetryOnBusy } from '../../tools/ci/check-builder';
import { parseCheckLine } from '../../tools/ci/pc-checks-status';
import type { GateQueue } from '../../tools/ci/pc-gate';
import { scratchRoot } from './helpers/scratch-root';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(scratchRoot(), 'gate-pc-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

function mk(o: { ready?: boolean; rc?: number | undefined; polls?: (number | undefined)[]; submitErr?: Error } = {}): { d: PcDeps; lines: string[] } {
  const lines: string[] = [];
  const polls = [...(o.polls ?? [o.rc ?? 0])];
  const queue: GateQueue = {
    ready: () => Promise.resolve(o.ready ?? true),
    submit: (id) => (o.submitErr ? Promise.reject(o.submitErr) : Promise.resolve(`raw-${id}`)),
    poll: () => Promise.resolve(polls.length > 1 ? polls.shift() : polls[0]),
    fetch: () => Promise.resolve(), cancel: () => Promise.resolve(),
  };
  return { d: { queue, prepare: () => undefined, sha: 'abc1234def', dir, newId: () => 'u1', out: (s) => { lines.push(s); }, sleep: () => Promise.resolve() }, lines };
}

describe('gate:fast PC offload', () => {
  it('is off by default and opt-in by flag or env', () => {
    expect(wantPc([], {}, 99, 14)).toBe(false);
    expect(wantPc(['--pc'], {}, 0, 14)).toBe(true);
    expect(wantPc([], { TTE_GATE_FAST_PC: '1' }, 0, 14)).toBe(true);
    expect(wantPc([], { TTE_GATE_FAST_PC: 'auto' }, 5, 14)).toBe(false);
    expect(wantPc([], { TTE_GATE_FAST_PC: 'auto' }, 20, 14)).toBe(true);
    // PC first when a remote is configured (inherited by every worktree); --mac and =0 opt out.
    expect(wantPc([], {}, 0, 14, true)).toBe(true);
    expect(wantPc(['--mac'], {}, 0, 14, true)).toBe(false);
    expect(wantPc([], { TTE_GATE_FAST_PC: '0' }, 0, 14, true)).toBe(false);
    // builders send no unit work to the PC: docs-only diffs and linked worktrees stay off it
    expect(wantPc(['--pc'], { TTE_GATE_FAST_DOCS_ONLY: '1' }, 0, 12, true)).toBe(false);
    expect(wantPc([], {}, 0, 12, true, { linked: true })).toBe(false);
    expect(wantPc(['--pc'], {}, 0, 12, true, { linked: true })).toBe(false);
    expect(wantPc([], {}, 0, 12, true, { linked: false })).toBe(true);
  });
  it('prints the ran-on line and returns the PC verdict', async () => {
    const g = mk({ polls: [undefined, 0] });
    expect(await runOnPc(g.d)).toBe(0);
    expect(g.lines.join('')).toContain('gate ran on: PC (job raw-u1, cpu-short lane) -> exit 0');
  });
  it('a red PC result is final, not a fallback', async () => {
    const g = mk({ rc: 1 });
    expect(await runOnPc(g.d)).toBe(1);
    expect(g.lines.join('')).not.toContain('fallback');
  });
  it('falls back to the Mac only when the PC is unusable up front', async () => {
    const g = mk({ ready: false });
    expect(await runOnPc(g.d)).toBeUndefined();
    expect(g.lines.join('')).toContain('gate ran on: Mac (fallback:');
  });
  it('a submitted job that was not run, timed out or errored stops with a not-run code, no Mac run', async () => {
    for (const rc of [93, 94, 97]) {
      const g = mk({ rc });
      expect(await runOnPc(g.d)).toBe(rc);
      expect(g.lines.join('')).not.toContain('gate ran on: Mac');
    }
    const e = mk({ submitErr: new Error('boom') });
    expect(await runOnPc(e.d)).toBe(94);
    const t = mk({ polls: [undefined] });
    let n = 0;
    t.d.now = () => (n++ === 0 ? 0 : PC_WAIT_MS + 1);
    expect(await runOnPc(t.d)).toBe(94);
    expect(t.lines.join('')).not.toContain('gate ran on: Mac');
  });
  it('a PC lane timeout (95) is its own result, not a red: exit 95, a plain sentence and no PC verdict line', async () => {
    const g = mk({ rc: 95 });
    expect(await runOnPc(g.d)).toBe(95);
    const out = g.lines.join('');
    expect(out).toContain('PC busy, nothing was tested');
    expect(out).not.toContain('gate ran on:');
    expect(parseCheckLine(out.trim().split('\n').at(-1) ?? '')).toMatchObject({ state: 'exit95', exitCode: 95 });
  });
  it('a lane timeout reaches the one busy retry of check:builder --pc-only', async () => {
    const g = mk({ polls: [95, 0] });
    let pauses = 0;
    expect(await runPcRetryOnBusy(() => runOnPc(g.d), () => { pauses++; })).toBe(0);
    expect(pauses).toBe(1);
  });
  it('a vitest teardown hang (exit 125) is not-run, not red: job not run, no "-> exit 125"', async () => {
    const g = mk({ rc: TEARDOWN_HANG_EXIT });
    expect(await runOnPc(g.d)).toBe(TEARDOWN_HANG_EXIT);
    const out = g.lines.join('');
    expect(out).toContain('job not run');
    expect(out).not.toContain('-> exit 125');
  });
  it('pcNotRunExit keeps 93/94/97 and maps anything else to 94', () => {
    expect([93, 94, 97, undefined, 1].map(pcNotRunExit)).toEqual([93, 94, 97, 94, 94]);
  });

  it('gate:fast uses its own cpu-unit lane, so it never waits behind e2e or pc-gate (cpu-short / cpu-full)', () => {
    expect(UNIT_LANE).toBe('cpu-unit');
    expect(readFileSync('tools/ci/gate-pc.ts', 'utf8')).toContain('realQueue(env, repo, UNIT_LANE)');
  });

  it('a dirty watched tree exits 90 with the commit-first line and never submits; a clean tree submits as before', async () => {
    let submits = 0;
    const g = mk();
    g.d.queue = { ...g.d.queue, submit: (id) => { submits++; return Promise.resolve(`raw-${id}`); } };
    g.d.tree = () => ({ dirty: ['src/core/x.ts'], sameAsMain: false });
    expect(await runOnPc(g.d)).toBe(EXIT_GATE_DIRTY_TREE);
    expect(submits).toBe(0);
    expect(g.lines.join('')).toContain('gate:fast: commit first — the PC tests HEAD abc1234, uncommitted changes would be ignored');
    const c = mk();
    c.d.tree = () => ({ dirty: [], sameAsMain: true });
    expect(await runOnPc(c.d)).toBe(0);
    expect(c.lines.join('')).toContain('WARNING HEAD abc1234 equals main');
    expect(c.lines.join('')).toContain('submitted raw-u1');
  });
  it('dirtyWatched flags tracked and untracked edits under watched folders, ignores .scratch/ and other paths', () => {
    expect(dirtyWatched([' M src/a.ts', '?? tools/ci/n.ts', 'R  docs/a.md -> docs/b.md', '?? .claude/x.md', ' M tests/t.ts'])).toEqual(['src/a.ts', 'tools/ci/n.ts', 'docs/b.md', '.claude/x.md', 'tests/t.ts']);
    expect(dirtyWatched(['?? .scratch/a.txt', ' M package.json', '?? ideas/brainstorm/x.md'])).toEqual([]);
  });
  it('a red PC result names why the log tail is unavailable (fetch failed, or output.log missing)', async () => {
    const bad = mk({ rc: 1 });
    bad.d.queue.fetch = () => Promise.reject(new Error('scp: connection refused'));
    expect(await runOnPc(bad.d)).toBe(1);
    expect(bad.lines.join('')).toContain('PC job log tail unavailable: fetch failed: scp: connection refused');
    const none = mk({ rc: 1 });
    expect(await runOnPc(none.d)).toBe(1);
    expect(none.lines.join('')).toContain('PC job log tail unavailable: output.log missing');
  });
});
