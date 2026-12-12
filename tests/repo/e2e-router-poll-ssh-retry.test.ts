import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { queueClient } from '../../tools/gpu-queue/client';
import { CONNECT_BACKOFF_MS } from '../../tools/ci/ssh-retry';

// Fake ssh that fails the first FAKE_SSH_FAIL_FIRST calls (exit 255); the injected clock records backoff sleeps, so nothing waits.
const FAKE_SSH = resolve('tests/repo/fixtures/fake-ssh.sh');
const root = resolve('.scratch', 'poll-ssh-retry-test');
let n = 0;
const saved: Record<string, string | undefined> = {};
const setEnv = (k: string, v: string | undefined): void => {
  if (!(k in saved)) saved[k] = process.env[k];
  if (v === undefined) Reflect.deleteProperty(process.env, k);
  else process.env[k] = v;
};
afterEach(() => {
  for (const [k, v] of Object.entries(saved)) {
    if (v === undefined) Reflect.deleteProperty(process.env, k);
    else process.env[k] = v;
  }
  rmSync(root, { recursive: true, force: true });
});

function mk(failFirst: number, stderr?: string, down = false) {
  const dir = join(root, String(n++));
  mkdirSync(join(dir, 'home'), { recursive: true });
  mkdirSync(join(dir, 'job'), { recursive: true });
  writeFileSync(join(dir, 'job', 'run.sh'), 'exit 0\n');
  const calls = join(dir, 'calls');
  writeFileSync(calls, '');
  setEnv('HOME', join(dir, 'home'));
  setEnv('FAKE_SSH_CALLS', calls);
  setEnv('FAKE_SSH_FAIL_FIRST', String(failFirst));
  setEnv('FAKE_SSH_STDERR', stderr);
  setEnv('FAKE_SSH_DOWN', down ? '1' : undefined);
  const slept: number[] = [];
  const clock = { now: () => Date.now(), sleep: (ms: number) => { slept.push(ms); return Promise.resolve(); } };
  const q = queueClient({ alias: 'pcalias', distro: 'Ubuntu', ssh: FAKE_SSH }, { TTE_JOBS_OWNER: 'o', TTE_JOBS_TOKEN: 't', TTE_JOBS_GRACE: '0' }, process.cwd(), { write: () => true } as never, clock);
  return { q, slept, dir, count: () => readFileSync(calls, 'utf8').split('\n').filter(Boolean).length };
}

describe('queueClient tolerates a transient ssh connect failure after submit', () => {
  it('a poll call that loses ssh twice is retried and reaches the PC (not exit 94)', async () => {
    const t = mk(2);
    // The fake PC has no ctl.py, so a call that got through ends "ctl exited 2", never "unreachable".
    await expect(t.q.ahead('raw-x')).rejects.toMatchObject({ code: 2 });
    expect(t.count()).toBe(3);
    expect(t.slept).toEqual([CONNECT_BACKOFF_MS[1], CONNECT_BACKOFF_MS[2]]);
  });
  it('the submit upload that loses ssh twice is retried too', async () => {
    const t = mk(2);
    await expect(t.q.submitRaw('cpu-full', 'job1', join(t.dir, 'job'))).rejects.toMatchObject({ code: 2 });
    expect(t.count()).toBe(3);
  });
  it('a PC that stays unreachable still ends in 94 after 3 tries', async () => {
    const t = mk(99);
    await expect(t.q.submitRaw('cpu-full', 'job2', join(t.dir, 'job'))).rejects.toMatchObject({ code: 94 });
    expect(t.count()).toBe(3);
  });
  it('a refusal is final on the first try, for submit and for the poll call', async () => {
    const t = mk(0, 'ssh: connect to host x port 22: Connection refused', true);
    await expect(t.q.submitRaw('cpu-full', 'job3', join(t.dir, 'job'))).rejects.toMatchObject({ code: 94 });
    expect(t.count()).toBe(1);
    await expect(t.q.ahead('raw-job3')).rejects.toMatchObject({ code: 94 });
    expect(t.count()).toBe(2);
    expect(t.slept).toEqual([]);
  });
});
