import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { queueClient } from '../../tools/gpu-queue/client';
import { formatQueue, readQueue, recordLaneState, updateLaneState, LANE_STATE_FILE } from '../../tools/ci/pc-probe-queue';

describe('pc:probe router queue clause', () => {
  it('reports busy with queued count and holder', () => {
    const s = { 'cpu-short': { running: [], queued: [] }, 'cpu-full': { running: [{ owner: 'wt-abc' }], queued: [{}, {}] } };
    expect(formatQueue(s)).toBe('router queue busy (2 queued, holder wt-abc)');
  });
  it('reports idle when nothing runs or waits', () => {
    expect(formatQueue({ 'cpu-full': { running: [], queued: [] } })).toBe('router queue idle');
  });
  it('names a lane paused with no recorded reason, the gpu lane included', () => {
    const gpu = { running: [], queued: [{}], paused_unrecorded: true };
    expect(formatQueue({ gpu, 'cpu-full': { running: [], queued: [] } })).toBe('router queue idle; gpu lane paused, no recorded reason');
    expect(formatQueue({ gpu })).toBe('gpu lane paused, no recorded reason');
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
    const deadline = Date.now() + 10_000;
    while (alive && Date.now() < deadline) {
      try {
        process.kill(pid, 0);
        await new Promise((r) => setTimeout(r, 50));
      } catch {
        alive = false;
      }
    }
    expect(alive).toBe(false);
  });

  it('probes cpu-unit and records when a lane first got stuck, keeping it across snapshots', () => {
    const dir = join(process.cwd(), '.scratch', 'pc-probe-queue-test', 'state');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, LANE_STATE_FILE), '');
    const stuck = { 'cpu-unit': { running: [], queued: [{}, {}, {}] } };
    expect(formatQueue(stuck)).toBe('router queue busy (3 queued, holder none)');
    recordLaneState(dir, stuck, 1000);
    recordLaneState(dir, stuck, 5000);
    const st = JSON.parse(readFileSync(join(dir, LANE_STATE_FILE), 'utf8')) as ReturnType<typeof updateLaneState>;
    expect(st.lanes['cpu-unit']?.sinceMs).toBe(1000);
    recordLaneState(dir, { 'cpu-unit': { running: [{ owner: 'a' }], queued: [{}] } }, 9000);
    expect((JSON.parse(readFileSync(join(dir, LANE_STATE_FILE), 'utf8')) as { lanes: object }).lanes).toEqual({});
  });
  it('a RAM-floor hold counts as stuck', () => {
    expect(updateLaneState(undefined, { 'cpu-full': { hold: 'ram', running: [{}], queued: [] } }, 7).lanes['cpu-full']?.reason).toBe('RAM-floor hold');
  });
});
