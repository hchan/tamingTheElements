import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { queueClient, type Env, type QueueClient } from '../../tools/gpu-queue/client';
import { CtlError, run } from '../../tools/gpu-queue/jobs';
import { HAS_WAITID, NO_WAITID } from './python-features';

// Raw-job queue client against the real ctl.py: fake ssh runs the remote command locally in a temp HOME, fake pueue/nvidia-smi stand in for the PC.
const FAKE_SSH = resolve('tests/repo/fixtures/fake-ssh.sh');
const TD = resolve('tools/gpu-queue/testdata');
const FAKE_GQ = 'import sys\nif "--dry-run" in sys.argv:\n    print("eta 1h")\nsys.exit(0)\n';
if (!HAS_WAITID) console.warn(`SKIPPED: the two tests that execute a raw job, because ${NO_WAITID}.`);
let root: string;
let home: string;
let saved: NodeJS.ProcessEnv;
let n = 0;

const sink = (): { write(c: Buffer | string): boolean; text(): string } => {
  const chunks: Buffer[] = [];
  return { write: (c) => (chunks.push(Buffer.from(c)), true), text: () => Buffer.concat(chunks).toString('utf8') };
};
const gpu = async (args: string[]): Promise<{ code: number; out: string; err: string }> => {
  const out = sink();
  const err = sink();
  try {
    const code = await run(args, process.env, process.cwd(), out as never, err as never);
    return { code, out: out.text(), err: err.text() };
  } catch (e) {
    return { code: e instanceof CtlError ? e.code : 2, out: out.text(), err: `${err.text()}${(e as Error).message}` };
  }
};
const jobsDir = (): string => join(home, 'tte-jobs', 'jobs');

beforeEach(() => {
  mkdirSync('.scratch', { recursive: true });
  root = resolve(mkdtempSync(join('.scratch', 'gqr-')));
  home = join(root, 'home');
  const bin = join(root, 'bin');
  mkdirSync(home);
  mkdirSync(bin);
  for (const [from, to] of [['fake_pueue.py', 'pueue'], ['fake_pueued.py', 'pueued']] as const) {
    copyFileSync(join(TD, from), join(bin, to));
    chmodSync(join(bin, to), 0o755);
  }
  saved = { ...process.env };
  Object.assign(process.env, {
    HOME: home,
    TTE_SSH: FAKE_SSH,
    TTE_REMOTE: `fake-gqr-${String(n++)}`,
    TTE_JOBS_OWNER: 'agent-a',
    TTE_JOBS_CONFIG_DIR: join(root, 'cfg'),
    TTE_JOBS_PUEUE: join(bin, 'pueue'),
    TTE_JOBS_PUEUED: join(bin, 'pueued'),
    FAKE_PUEUE_STATE: join(root, 'pueue-state.json'),
    TTE_JOBS_NVSMI: join(TD, 'fake_nvidia_smi.sh'),
    TTE_JOBS_NO_WATCHDOG: '1',
    TTE_JOBS_FAKE_FREE_GB: '100',
    TTE_JOBS_PY: 'python3',
    TTE_JOBS_NOW: '2026-11-18T12:00:00',
    TTE_JOBS_POLL_MS: '20',
    FAKE_SSH_LOG: join(root, 'ssh.log'),
  });
  delete process.env['TTE_JOBS_TOKEN'];
  delete process.env['TTE_JOBS_ADMIN_TOKEN'];
  delete process.env['FAKE_SSH_DOWN'];
});
afterEach(() => {
  process.env = saved;
  rmSync(root, { recursive: true, force: true });
});

// A real `setup` costs several python+ssh spawns, so run it once into a template and copy that tree per test.
let template: { home: string; cfg: string; pueue: string | null } | null = null;
const setup = async (): Promise<void> => {
  if (!template) {
    const r = await gpu(['setup']);
    expect(r.code, r.err + r.out).toBe(0);
    // The real gpu-queue.py needs a GPU venv; swap in a fake that only answers --dry-run.
    writeFileSync(join(home, 'tte-jobs', 'bin', 'gpu-queue.py'), FAKE_GQ);
    const keep = resolve(mkdtempSync(join('.scratch', 'gqr-tpl-')));
    cpSync(home, join(keep, 'home'), { recursive: true });
    cpSync(join(root, 'cfg'), join(keep, 'cfg'), { recursive: true });
    const ps = join(root, 'pueue-state.json');
    if (existsSync(ps)) copyFileSync(ps, join(keep, 'pueue-state.json'));
    template = { home: join(keep, 'home'), cfg: join(keep, 'cfg'), pueue: existsSync(ps) ? join(keep, 'pueue-state.json') : null };
    return;
  }
  cpSync(template.home, home, { recursive: true });
  cpSync(template.cfg, join(root, 'cfg'), { recursive: true });
  if (template.pueue) copyFileSync(template.pueue, join(root, 'pueue-state.json'));
};
afterAll(() => {
  if (template) rmSync(resolve(template.home, '..'), { recursive: true, force: true });
});

describe('raw-job queue client', () => {
  const mkClient = (): { q: QueueClient; err: ReturnType<typeof sink> } => {
    const err = sink();
    const env: Env = { ...process.env };
    return { q: queueClient({ alias: process.env['TTE_REMOTE'] as string, distro: 'Ubuntu', ssh: FAKE_SSH }, env, process.cwd(), err as never, { now: () => Date.now(), sleep: () => Promise.resolve() }), err };
  };
  const jobDir = (script: string): string => {
    const d = join(root, `jobsrc-${String(n++)}`);
    mkdirSync(d);
    writeFileSync(join(d, 'job.sh'), script);
    return d;
  };
  const rawMetaPath = (id: string): string => join(jobsDir(), `raw-${id}`, 'meta.json');
  const runRaw = (id: string): void => {
    const r = spawnSync('python3', [join(home, 'tte-jobs', 'bin', 'ctl.py'), 'run-raw', id], { env: { ...process.env, TTE_JOBS_GRACE: '0' }, encoding: 'utf8', timeout: 60_000 });
    expect(r.error).toBeUndefined();
  };

  it('submitRaw streams the dir, keeps the token off the command line, and returns raw-<id>', async () => {
    await setup();
    const { q } = mkClient();
    expect(await q.caps()).toBe(true);
    const id = 'r1';
    expect(await q.submitRaw('cpu-full', id, jobDir('echo hi\n'))).toBe(`raw-${id}`);
    expect(existsSync(join(home, 'tte-offload', 'jobs', id, 'job.sh'))).toBe(true);
    const tok = readFileSync(join(root, 'cfg', 'token'), 'utf8').trim();
    expect(readFileSync(join(root, 'ssh.log'), 'utf8')).not.toContain(tok);
    await expect(q.submitRaw('cpu-full', id, jobDir('x\n'))).rejects.toMatchObject({ code: 2 });
  });

  it.skipIf(!HAS_WAITID)('waitRaw returns the job rc, 93 for lost, 130 for cancelled, and redacts output', async () => {
    await setup();
    const { q, err } = mkClient();
    const alias = process.env['TTE_REMOTE'] as string;
    await q.submitRaw('cpu-full', 'r2', jobDir(`echo "at /home/someone/p/x ${alias} 10.1.2.3"; exit 95\n`));
    runRaw('r2');
    expect(await q.waitRaw('raw-r2')).toBe(95);
    expect(err.text()).toContain('~/p/x');
    expect(err.text()).not.toMatch(/home\/someone|10\.1\.2\.3/);
    expect(err.text()).not.toContain(alias);

    await q.submitRaw('cpu-full', 'r3', jobDir('exit 0\n'));
    runRaw('r3');
    expect(await q.waitRaw('raw-r3')).toBe(0);

    await q.submitRaw('cpu-full', 'r4', jobDir('exit 0\n'));
    const meta = JSON.parse(readFileSync(rawMetaPath('r4'), 'utf8')) as Record<string, unknown>;
    writeFileSync(rawMetaPath('r4'), JSON.stringify({ ...meta, state: 'lost' }));
    expect(await q.waitRaw('raw-r4')).toBe(93);

    await q.submitRaw('cpu-full', 'r5', jobDir('exit 0\n'));
    await q.cancelRaw('raw-r5');
    expect(await q.waitRaw('raw-r5')).toBe(130);
  });

  it.skipIf(!HAS_WAITID)('fetchRaw unpacks results and status', async () => {
    await setup();
    const { q } = mkClient();
    await q.submitRaw('cpu-full', 'r6', jobDir('echo {} > out/results.json\necho \'{"rc":0}\' > status.json\n'));
    runRaw('r6');
    expect(await q.waitRaw('raw-r6')).toBe(0);
    const dest = join(root, 'fetched');
    await q.fetchRaw('raw-r6', dest);
    expect(existsSync(join(dest, 'results.json'))).toBe(true);
    expect(readFileSync(join(dest, 'status.json'), 'utf8')).toContain('"rc"');
  });

  it('caps is false without raw-e2e; an unreachable PC gives 94 and hides the alias', async () => {
    await setup();
    const { q, err } = mkClient();
    writeFileSync(join(home, 'tte-jobs', 'bin', 'ctl.py'), 'print(\'{"proto": 1}\')\n');
    expect(await q.caps()).toBe(false);
    process.env['FAKE_SSH_DOWN'] = '1';
    process.env['FAKE_SSH_STDERR'] = 'ssh: connect to host pc port 22: Connection refused'; // a refused connect is final: no 3 s + 8 s real backoff per call
    await expect(q.submitRaw('cpu-full', 'r7', jobDir('exit 0\n'))).rejects.toMatchObject({ code: 94 });
    await expect(q.caps()).rejects.toMatchObject({ code: 94 }); // ssh down: unreachable, never 'lacks raw-e2e'
    expect(err.text()).not.toContain(process.env['TTE_REMOTE'] as string);
  });

  it('waitRaw is single-flight per job id: 5 calls over 3 queued ticks make at most 3 log calls', async () => {
    await setup();
    const env: Env = { ...process.env };
    delete env['TTE_JOBS_POLL_MS']; // the default cadence: 10 s while queued
    const q = queueClient({ alias: process.env['TTE_REMOTE'] as string, distro: 'Ubuntu', ssh: FAKE_SSH }, env, process.cwd(), { write: () => true } as never);
    await q.submitRaw('cpu-full', 'x', jobDir('exit 0\n')); // never run: stays queued
    const realSetTimeout = setTimeout;
    const logCalls = (): number => readFileSync(join(root, 'ssh.log'), 'utf8').split('\n').filter((l) => / log raw-x /.test(` ${l} `)).length;
    const settle = async (count: number): Promise<void> => {
      for (let i = 0; i < 200 && logCalls() < count; i++) await new Promise((r) => realSetTimeout(r, 20));
      // The call is finished once the loop has registered its next (fake) sleep: the only setTimeout the client uses.
      for (let i = 0; i < 500 && vi.getTimerCount() < 1; i++) await new Promise((r) => realSetTimeout(r, 20));
    };
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    try {
      const ac = new AbortController();
      const waits = [1, 2, 3, 4, 5].map(() => q.waitRaw('raw-x', ac.signal).catch((e: unknown) => e));
      await settle(1);
      for (const tick of [2, 3]) {
        await vi.advanceTimersByTimeAsync(10_000);
        await settle(tick);
      }
      expect(logCalls()).toBe(3); // today 15 (5 callers x 3 ticks)
      ac.abort();
      for (const e of await Promise.all(waits)) expect(e).toMatchObject({ code: 130 });
      await vi.advanceTimersByTimeAsync(30_000);
      await new Promise((r) => realSetTimeout(r, 200));
      expect(logCalls()).toBe(3); // the loop stopped after the abort
    } finally {
      vi.useRealTimers();
    }
  });
});
