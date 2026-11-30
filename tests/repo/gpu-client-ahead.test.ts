import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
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
