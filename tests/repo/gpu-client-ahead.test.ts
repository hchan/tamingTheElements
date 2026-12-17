import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { queueClient } from '../../tools/gpu-queue/client';

/** Fake transport: a stub `ssh` script that prints a canned `list` reply (no network). */
const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
const clientFor = (reply: object) => {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  const dir = mkdtempSync(join(process.cwd(), '.scratch', 'ahead-'));
  dirs.push(dir);
  const ssh = join(dir, 'ssh');
  writeFileSync(ssh, `#!/bin/sh\ncat >/dev/null\necho '${JSON.stringify({ proto: 1, ...reply })}'\n`);
  chmodSync(ssh, 0o755);
  const sink = { write: () => true } as unknown as NodeJS.WritableStream;
  const remote = { alias: 'pc-alias', distro: 'd', ssh };
  return queueClient(remote, { TTE_JOBS_OWNER: 'o1', TTE_JOBS_TOKEN: 'tok' }, dir, sink);
};

describe('queueClient.ahead', () => {
  it('is place - 1 for a queued job', async () => {
    const q = clientFor({ jobs: [{ id: 'raw-a', state: 'queued', place: 3 }, { id: 'raw-b', state: 'queued', place: 1 }] });
    expect(await q.ahead('raw-a')).toBe(2);
    expect(await q.ahead('raw-b')).toBe(0);
  });
  it('is 0 for running, finished or unknown jobs', async () => {
    const q = clientFor({ jobs: [{ id: 'raw-r', state: 'running', place: null }] });
    expect(await q.ahead('raw-r')).toBe(0);
    expect(await q.ahead('raw-x')).toBe(0);
  });
});

/** The server's reaper (ctl.py reap_queued) cancels a queued deduped job when no follower polled for 15 min; only `log` refreshes
 *  that timestamp, and the router's waitTurn (up to 1200 s on the short lane) only calls `ahead`. So `ahead` must also poll `log`. */
describe('queueClient.ahead keeps the follower alive', () => {
  it('sends a log poll with the owner for a queued job', async () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const dir = mkdtempSync(join(process.cwd(), '.scratch', 'ahead-'));
    dirs.push(dir);
    const calls = join(dir, 'calls.txt');
    const ssh = join(dir, 'ssh');
    const reply = JSON.stringify({ proto: 1, caps: ['raw-dedupe'], jobs: [{ id: 'raw-a', state: 'queued', place: 3 }] });
    writeFileSync(ssh, `#!/bin/sh\necho "$@" >> '${calls}'\ncat >/dev/null\necho '${reply}'\n`);
    chmodSync(ssh, 0o755);
    const sink = { write: () => true } as unknown as NodeJS.WritableStream;
    const q = queueClient({ alias: 'pc-alias', distro: 'd', ssh }, { TTE_JOBS_OWNER: 'o1', TTE_JOBS_TOKEN: 'tok' }, dir, sink);
    expect(await q.ahead('raw-a')).toBe(2);
    expect(readFileSync(calls, 'utf8')).toMatch(/log raw-a .*--owner o1/);
  });
});
