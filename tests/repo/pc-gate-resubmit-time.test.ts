import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { tick, type Deps, type GateQueue } from '../../tools/ci/pc-gate';
import { resubmitNote, windowEndMs } from '../../tools/ci/pc-gate-resubmit';
import { scratchRoot } from './helpers/scratch-root';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(scratchRoot(), 'pc-gate-resubmit-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

const nope = (): Promise<never> => Promise.reject(new Error('unexpected queue call'));
function mk(now: Date, lines: string[]): Deps {
  const q: GateQueue = { ready: () => Promise.resolve(true), submit: nope, poll: nope, fetch: nope, cancel: nope };
  return { env: {}, repo: dir, dir, now: () => now, mainSha: () => 'a'.repeat(40), prepare: () => undefined, queue: q, optIn: () => true, newId: () => 'id1', out: (s) => lines.push(s) };
}

describe('pc-gate tick prints the resubmit time of a nightly-window skip', () => {
  it('computes the next 07:00 from before and after midnight', () => {
    expect(windowEndMs(new Date(2026, 10, 27, 23, 0))).toBe(new Date(2026, 10, 28, 7, 0).getTime());
    expect(windowEndMs(new Date(2026, 10, 28, 3, 0))).toBe(new Date(2026, 10, 28, 7, 0).getTime());
    expect(resubmitNote(new Date(2026, 10, 27, 12, 0), null)).toBeNull();
  });
  it('prints "resubmits at 07:00" on the first window skip, records it, and stays quiet on the next tick', async () => {
    writeFileSync(join(dir, 'pc-gate-status.json'), JSON.stringify({ sha: 'b'.repeat(40), state: 'pass' }));
    const first: string[] = [];
    await tick(mk(new Date(2026, 10, 27, 23, 0), first));
    expect(first.join('')).toContain('skip (nightly window 22:30-07:00)');
    expect(first.join('')).toContain('resubmits at 07:00');
    expect((JSON.parse(readFileSync(join(dir, 'pc-gate-status.json'), 'utf8')) as { resubmitDueAt: number }).resubmitDueAt).toBe(new Date(2026, 10, 28, 7, 0).getTime());
    const second: string[] = [];
    await tick(mk(new Date(2026, 10, 27, 23, 5), second));
    expect(second.join('')).toContain('skip (nightly window');
    expect(second.join('')).not.toContain('resubmits at');
  });
});
