import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { PushDeps } from '../../tools/ci/nightly-push';
import { finishStatus, pendingStatus, type NightlyStatus } from '../../tools/ci/nightly-status';
import { pickReverify } from '../../tools/ci/push-slot-reverify';
import { pushSlot, type SlotDeps } from '../../tools/ci/push-slot';

// New-red nightly, but the evidence ledger accepts S (red-spec re-verify passed): the slots push S. Everything injected.
const OLD = 'a'.repeat(40);
const SHA = 'c'.repeat(40);
const at = (h: number, m = 0, day = 11): string => new Date(2026, 11, day, h, m, 0).toISOString();
const NOW: Record<'23' | '02' | '05', number> = { '23': new Date(2026, 11, 11, 23, 5).getTime(), '02': new Date(2026, 11, 12, 2, 0).getTime(), '05': new Date(2026, 11, 12, 5, 0).getTime() };

let dir = '';
let savedPlatform: string | undefined;
beforeEach(() => {
  savedPlatform = process.env['TTE_PLATFORM'];
  process.env['TTE_PLATFORM'] = 'darwin';
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'push-slot-rv-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
  if (savedPlatform === undefined) delete process.env['TTE_PLATFORM']; else process.env['TTE_PLATFORM'] = savedPlatform;
});

const writeJson = (name: string, v: unknown): void => { writeFileSync(join(dir, name), `${JSON.stringify(v)}\n`); };
// PC gate green at SHA; no precheck row, so the candidate is the PC green (commit time = just before the slot).
const pc = (): void => { writeJson('pc-gate-status.json', { sha: SHA, state: 'pass', lastGreenSha: SHA, updatedAt: at(23, 4) }); };
const redNightly = (): NightlyStatus => finishStatus(pendingStatus(OLD, 'raw-1', 's'), 1, { passed: 1, failed: [{ file: 'x.spec.ts', title: 't' }], flaky: [] }, [], 'f', 'PC');

interface Call { cmd: string[] }
function mk(calls: Call[], slot: '23' | '02' | '05', explain: ((s: string) => string[]) | undefined, onOrigin = false, pushCode = 0): SlotDeps {
  const push: PushDeps = {
    env: {}, repo: dir, statusDir: dir, now: () => new Date(NOW[slot]), out: () => undefined, sleepSync: () => undefined,
    run: (cmd, args) => {
      calls.push({ cmd: [cmd, ...args] });
      const a = [...args];
      const ok = (stdout = '', code = 0) => ({ code, stdout, stderr: code ? 'rejected' : '' });
      if (cmd === 'git' && a[0] === 'show') return ok(`${at(22, 0, slot === '23' ? 11 : 11)}\n`);
      if (cmd === 'git' && a[0] === 'merge-base') return ok('', (a[2] === SHA || a[2] === OLD) && a[3] === 'origin/main' && !onOrigin ? 1 : 0);
      if (cmd === 'git' && a[0] === 'rev-parse') return ok('', 1);
      if (cmd === 'git' && a[0] === 'push') return ok('', pushCode);
      if (cmd === 'git' && a[0] === 'rev-list') return ok('2\n');
      return ok();
    },
  };
  return { push, lockLive: () => false, readNightly: () => redNightly(), waitForPrecheck: () => false, ...(explain ? { explain } : {}) };
}
const pushes = (c: Call[]): number => c.filter((x) => x.cmd[0] === 'git' && x.cmd[1] === 'push').length;
const forced = (c: Call[]): boolean => c.some((x) => x.cmd.some((a) => /^(--force|-f|--force-with-lease.*)$/.test(a)));
const lastRow = (): { slot?: string; pushed?: boolean; blockers?: string[] } => {
  const lines = readFileSync(join(dir, 'runs.jsonl'), 'utf8').split('\n').filter(Boolean);
  return JSON.parse(lines[lines.length - 1] ?? '{}') as { slot?: string; pushed?: boolean; blockers?: string[] };
};

describe('pickReverify (pure)', () => {
  const base = { explain: () => [] as string[], isAncestor: () => true, originSha: 'origin/main' };
  it('pushes the candidate when explain is empty and S is strictly ahead', () => {
    expect(pickReverify({ ...base, pick: { sha: SHA, source: 'pc-green' }, isAncestor: (a, b) => !(a === SHA && b === 'origin/main') })).toEqual({ push: true, sha: SHA });
  });
  it('keeps the blocker when explain is non-empty, the pick is a blocker, or S is not ahead', () => {
    const ahead = (a: string, b: string): boolean => !(a === SHA && b === 'origin/main');
    expect(pickReverify({ ...base, pick: { sha: SHA, source: 'pc-green' }, isAncestor: ahead, explain: () => ['e2e-full: verdict red'] })).toMatchObject({ push: false, why: 'e2e-full: verdict red' });
    expect(pickReverify({ ...base, pick: { blocker: 'nope' } })).toEqual({ push: false, why: 'nope' });
    expect(pickReverify({ ...base, pick: { sha: SHA, source: 'pc-green' } })).toMatchObject({ push: false });
  });
});

describe.each(['23', '02', '05'] as const)('slot %s with a new-red nightly', (slot) => {
  it('pushes S when explain(S) is empty, plain fast-forward, Pages dispatched, source reverify', () => {
    pc();
    const calls: Call[] = [];
    const seen: string[] = [];
    pushSlot(mk(calls, slot, (s) => { seen.push(s); return []; }), slot, NOW[slot]);
    expect(seen).toContain(SHA);
    expect(pushes(calls)).toBe(1);
    expect(calls.find((c) => c.cmd[1] === 'push')?.cmd.join(' ')).toContain(`${SHA}:`);
    expect(forced(calls)).toBe(false);
    expect(calls.filter((c) => c.cmd[0] === 'gh')).toHaveLength(1);
    expect(lastRow()).toMatchObject({ slot, pushed: true });
  });
  it('keeps today\'s blocker when explain(S) is non-empty', () => {
    pc();
    const calls: Call[] = [];
    pushSlot(mk(calls, slot, () => ['e2e-full: verdict red'], false), slot, NOW[slot]);
    expect(pushes(calls)).toBe(0);
    expect(lastRow()).toMatchObject({ slot, pushed: false });
  });
  it('no push when S is not ahead of origin', () => {
    pc();
    const calls: Call[] = [];
    pushSlot(mk(calls, slot, () => [], true), slot, NOW[slot]);
    expect(pushes(calls)).toBe(0);
    expect(lastRow()).toMatchObject({ slot, pushed: false });
  });
  it('a held lease is recorded, not retried', () => {
    pc();
    const calls: Call[] = [];
    const d = mk(calls, slot, () => [], false, 1);
    pushSlot(d, slot, NOW[slot]);
    expect(lastRow()).toMatchObject({ slot, pushed: false });
    expect(forced(calls)).toBe(false);
  });
});
