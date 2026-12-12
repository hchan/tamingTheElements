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

describe('submit upload retry that finds the job already stored', () => {
  // Fake ctl.py: the first call "stores" the job (marker) then the link drops (exit 255, no stderr); later calls see it and exit 2 like cmd_submit_raw.
  // `preStored` simulates a job that existed before this submit (first-attempt exit 2).
  const ctl = (home: string, preStored: boolean): void => {
    const bin = join(home, 'tte-jobs', 'bin');
    mkdirSync(bin, { recursive: true });
    const marker = join(home, 'stored');
    if (preStored) writeFileSync(marker, '');
    writeFileSync(join(bin, 'ctl.py'), `import os, sys\nm = ${JSON.stringify(marker)}\nif os.path.exists(m):\n    sys.stderr.write('job ' + sys.argv[-1] + ' already exists\\n')\n    sys.exit(2)\nopen(m, 'w').close()\nsys.exit(255)\n`);
  };
  it('a retry that gets "already exists" for the same id succeeds and returns the id', async () => {
    const t = mk(0);
    ctl(join(t.dir, 'home'), false);
    await expect(t.q.submitRaw('cpu-full', 'job4', join(t.dir, 'job'))).resolves.toBe('job4');
    expect(t.count()).toBe(2);
  });
  it('"already exists" on the first attempt is still a failed submit (exit 2)', async () => {
    const t = mk(0);
    ctl(join(t.dir, 'home'), true);
    await expect(t.q.submitRaw('cpu-full', 'job5', join(t.dir, 'job'))).rejects.toMatchObject({ code: 2 });
    expect(t.count()).toBe(1);
  });
});
