// pc:probe / cpu-slot: a wait ticket whose pid was reused after a reboot (process started after the ticket) is stale.
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readMacSide } from '../../tools/ci/pc-probe-waiters';
import { sweepStaleTickets } from '../../tools/ci/pid-reuse';

const NOW = 1_800_000_000_000;
const HOUR = 3600_000;
let root: string;
beforeEach(() => { mkdirSync('.scratch', { recursive: true }); root = resolve(mkdtempSync(join('.scratch', 'stale-'))); });
afterEach(() => { rmSync(root, { recursive: true, force: true }); });

const ticket = (name: string, pid: number, startedAt: number): void => {
  const d = join(root, `${name}.lock`);
  mkdirSync(d, { recursive: true });
  writeFileSync(join(d, 'owner.json'), JSON.stringify({ pid, startedAt, cwd: '/x/wt', cmd: 'check:pc' }));
};
const alive = (): boolean => true;
// The (reused) pid started 1 h before NOW: a ticket written 551 h ago predates it, one written a minute ago does not.
const startOf = (): number | undefined => NOW - HOUR;

describe('stale waiter tickets (pid reuse)', () => {
  it('reports a ticket older than its pid start as stale', () => {
    ticket('cpu-wait-111', process.pid, NOW - 551 * HOUR);
    expect(readMacSide(root, NOW, () => 'w', startOf)?.waiters).toEqual([]);
  });
  it('still counts a fresh ticket with a live pid', () => {
    ticket('cpu-wait-222', process.pid, NOW - 60_000);
    expect(readMacSide(root, NOW, () => 'w', startOf)?.waiters.map((w) => w.pid)).toEqual([process.pid]);
  });
  it('sweep removes only stale tickets', () => {
    ticket('cpu-wait-111', process.pid, NOW - 551 * HOUR);
    ticket('cpu-wait-222', process.pid, NOW - 60_000);
    expect(sweepStaleTickets(root, alive, startOf)).toEqual(['cpu-wait-111']);
    expect(existsSync(join(root, 'cpu-wait-111.lock'))).toBe(false);
    expect(existsSync(join(root, 'cpu-wait-222.lock'))).toBe(true);
  });
});
