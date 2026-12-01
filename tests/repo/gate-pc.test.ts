import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { UNIT_LANE, PC_WAIT_MS, pcNotRunExit, runOnPc, wantPc, type PcDeps } from '../../tools/ci/gate-pc';
import type { GateQueue } from '../../tools/ci/pc-gate';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'gate-pc-')); });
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
  it('pcNotRunExit keeps 93/94/97 and maps anything else to 94', () => {
    expect([93, 94, 97, undefined, 1].map(pcNotRunExit)).toEqual([93, 94, 97, 94, 94]);
  });

  it('gate:fast uses its own cpu-unit lane, so it never waits behind e2e or pc-gate (cpu-short / cpu-full)', () => {
    expect(UNIT_LANE).toBe('cpu-unit');
    expect(readFileSync('tools/ci/gate-pc.ts', 'utf8')).toContain('realQueue(env, repo, UNIT_LANE)');
  });
});
