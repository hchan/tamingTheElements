import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { queueClient } from '../../tools/gpu-queue/client';
import { formatQueue, readQueue } from '../../tools/ci/pc-probe-queue';

describe('pc:probe router queue clause', () => {
  it('reports busy with queued count and holder', () => {
    const s = { 'cpu-short': { running: [], queued: [] }, 'cpu-full': { running: [{ owner: 'wt-abc' }], queued: [{}, {}] } };
    expect(formatQueue(s)).toBe('router queue busy (2 queued, holder wt-abc)');
  });
  it('reports idle when nothing runs or waits', () => {
    expect(formatQueue({ 'cpu-full': { running: [], queued: [] } })).toBe('router queue idle');
  });
  it('is empty when the queue is unreadable or has no cpu lanes', async () => {
    expect(formatQueue(undefined)).toBe('');
    expect(formatQueue({ gpu: { running: [{ owner: 'x' }] } })).toBe('');
    expect(await readQueue({ laneStatus: () => Promise.reject(new Error('ssh')) })).toBeUndefined();
  });

  it('gives up on a queue read that never answers (pc:probe must not hang)', async () => {
    const never = new Promise<never>(() => undefined);
    expect(await readQueue({ laneStatus: () => never }, 30)).toBeUndefined();
  });

  it('kills the ssh child when the queue read times out (no orphan)', async () => {
    const dir = join(process.cwd(), '.scratch', 'pc-probe-queue-test');
    mkdirSync(dir, { recursive: true });
    const pidFile = join(dir, 'pid');
    const fake = join(dir, 'fake-ssh.sh');
    writeFileSync(fake, `#!/bin/sh\necho $$ > '${pidFile}'\nexec sleep 30\n`);
    chmodSync(fake, 0o755);
    const sink = { write: () => true } as unknown as NodeJS.WritableStream;
    const client = queueClient({ alias: 'fakealias', distro: 'Ubuntu', ssh: fake }, { TTE_JOBS_TOKEN: 'tok', TTE_JOBS_OWNER: 'probe-test' }, process.cwd(), sink);
    expect(await readQueue(client, 600)).toBeUndefined();
    const pid = Number(readFileSync(pidFile, 'utf8').trim());
    expect(pid).toBeGreaterThan(1);
    let alive = true;
    for (let i = 0; i < 20 && alive; i++) {
      try {
        process.kill(pid, 0);
        await new Promise((r) => setTimeout(r, 50));
      } catch {
        alive = false;
      }
    }
    expect(alive).toBe(false);
  });
});
