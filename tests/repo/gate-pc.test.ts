import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runOnPc, wantPc, type PcDeps } from '../../tools/ci/gate-pc';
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
  return { d: { queue, prepare: () => undefined, sha: 'abc1234def', dir, newId: () => 'u1', out: (s) => { lines.push(s); } }, lines };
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
  it('falls back to the Mac when the PC is unusable, unreachable or not run', async () => {
    for (const g of [mk({ ready: false }), mk({ submitErr: new Error('boom') }), mk({ rc: 94 })]) {
      expect(await runOnPc(g.d)).toBeUndefined();
      expect(g.lines.join('')).toContain('gate ran on: Mac (fallback:');
    }
  });
});
