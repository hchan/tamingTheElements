import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { CtlError, parseArgs, run } from '../../tools/gpu-queue/jobs';

// gpu:ram-summary reaches ctl.py ram-summary through the fake ssh transport (remote command runs locally in a temp HOME).
const TD = resolve('tools/gpu-queue/testdata');
let root: string;
let saved: NodeJS.ProcessEnv;

const gpu = async (args: string[]): Promise<{ code: number; out: string }> => {
  let out = '';
  const sink = { write: (c: Buffer | string): boolean => ((out += c.toString()), true) };
  try {
    return { code: await run(args, process.env, process.cwd(), sink as never, sink as never), out };
  } catch (e) {
    return { code: e instanceof CtlError ? e.code : 2, out: out + (e as Error).message };
  }
};

beforeEach(() => {
  mkdirSync('.scratch', { recursive: true });
  root = resolve(mkdtempSync(join('.scratch', 'grs-')));
  const bin = join(root, 'bin');
  mkdirSync(join(root, 'home'));
  mkdirSync(bin);
  for (const [from, to] of [['fake_pueue.py', 'pueue'], ['fake_pueued.py', 'pueued']] as const) {
    copyFileSync(join(TD, from), join(bin, to));
    chmodSync(join(bin, to), 0o755);
  }
  saved = { ...process.env };
  Object.assign(process.env, {
    HOME: join(root, 'home'),
    TTE_SSH: resolve('tests/repo/fixtures/fake-ssh.sh'),
    TTE_REMOTE: 'fake-grs',
    TTE_JOBS_OWNER: 'agent-a',
    TTE_JOBS_CONFIG_DIR: join(root, 'cfg'),
    TTE_JOBS_PUEUE: join(bin, 'pueue'),
    TTE_JOBS_PUEUED: join(bin, 'pueued'),
    FAKE_PUEUE_STATE: join(root, 'pueue-state.json'),
    TTE_JOBS_NVSMI: join(TD, 'fake_nvidia_smi.sh'),
    TTE_JOBS_NO_WATCHDOG: '1',
    TTE_JOBS_FAKE_FREE_GB: '100',
    TTE_JOBS_PY: 'python3',
    FAKE_SSH_LOG: join(root, 'ssh.log'),
  });
  delete process.env['TTE_JOBS_TOKEN'];
});
afterEach(() => {
  process.env = saved;
  rmSync(root, { recursive: true, force: true });
});

it('parses --last and rejects a bad value', async () => {
  expect(parseArgs(['--last', '5']).last).toBe('5');
  expect((await gpu(['ram-summary', '--last', 'x'])).code).toBe(2);
});

it('gpu:ram-summary prints per-lane peaks from the remote ctl verb', async () => {
  expect((await gpu(['setup'])).code).toBe(0);
  const dir = join(root, 'home', 'tte-jobs', 'jobs');
  for (const [id, created, peak] of [['j1', 1, 1000], ['j2', 2, 3000]] as const) {
    mkdirSync(join(dir, id), { recursive: true });
    writeFileSync(join(dir, id, 'meta.json'), JSON.stringify({ id, lane: 'cpu-short', created, peak_mb: peak }));
  }
  const r = await gpu(['ram-summary']);
  expect(r.code, r.out).toBe(0);
  expect(r.out).toContain('cpu-short  n 2  p50 3000 MB  max 3000 MB');
  const j = await gpu(['ram-summary', '--last', '1', '--json']);
  expect(JSON.parse(j.out.trim())).toMatchObject({ last: 1, lanes: { 'cpu-short': { n: 1, max_mb: 3000 } } });
});
