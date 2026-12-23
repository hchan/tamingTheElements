import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { formatWaiters, readMacSide } from '../../tools/ci/pc-probe-waiters';
import { cacheFile, main, writeCache } from '../../tools/ci/pc-probe';
import { gitInit } from './helpers/git-fixture';

const FAKE = resolve('tests/repo/fixtures/fake-ssh.sh');
const NOW = 1_800_000_000_000;
let root: string;
beforeEach(() => { mkdirSync('.scratch', { recursive: true }); root = resolve(mkdtempSync(join('.scratch', 'pcw-'))); });
afterEach(() => { rmSync(root, { recursive: true, force: true }); });

const lock = (name: string, pid: number, ageSec: number, cwd = '/x/wt-one', base = NOW): void => {
  const d = join(root, 'locks', `${name}.lock`);
  mkdirSync(d, { recursive: true });
  writeFileSync(join(d, 'owner.json'), JSON.stringify({ pid, startedAt: base - ageSec * 1000, cwd, cmd: 'check:pc' }));
};

describe('pc:probe Mac waiters line', () => {
  it('splits PC jobs from Mac waiters and names the holder with its age', () => {
    lock('cpu-slot-1', process.pid, 2700);
    lock('cpu-wait-' + String(process.pid), process.pid, 240);
    lock('cpu-wait-999999999', 999999999, 60); // dead pid: ignored
    const mac = readMacSide(join(root, 'locks'), NOW, (c) => c.split('/').pop() ?? '?');
    const line = formatWaiters({ 'cpu-short': { running: [{ owner: 'a' }], queued: [{}, {}] } }, mac ?? { waiters: [] });
    expect(line).toContain('PC jobs 1 running, 2 queued');
    expect(line).toContain(`Mac waiters 1 (pid ${String(process.pid)} wt-one 4m)`);
    expect(line).toContain(`holder cpu-slot-1 pid ${String(process.pid)} up 45m`);
  });
  it('tolerates a missing lock dir', () => {
    expect(readMacSide(join(root, 'none'), NOW)).toBeUndefined();
  });
  it('main prints the extra line only when the lock dir exists', async () => {
    const repo = join(root, 'repo');
    mkdirSync(repo);
    gitInit(repo);
    // A fresh cached probe: main answers from it, so no ssh and no detail script run (this test is about the waiters line, not the probe).
    writeCache(cacheFile(repo), { state: 'up', lanes: { short: 'idle', full: 'idle', unit: 'idle' }, gpuJobs: 0, young: false, at: Date.now() });
    const env = { ...process.env, TTE_REMOTE: 'a', TTE_SSH: FAKE, TTE_PC_PROBE_NO_QUEUE: '1', TTE_CPU_LOCK_ROOT: join(root, 'locks') };
    lock('cpu-slot-2', process.pid, 0, '/x/wt-one', Date.now());
    let text = '';
    await main([], env, repo, { write: (s: string) => (text += s) });
    const lines = text.trim().split('\n');
    expect(lines).toHaveLength(2);
    expect(lines[1]).toMatch(/^PC jobs unknown; Mac waiters 0 .*; holder cpu-slot-2 pid \d+ up \d+[ms]$/);
  });
});
