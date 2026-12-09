import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CtlError, parseArgs, run } from '../../tools/gpu-queue/jobs';
import { referencesOf } from '../../tools/gpu-queue/remove-refs';

// gpu:remove through the fake ssh transport (remote command runs locally in a temp HOME). No PC, no GPU.
const TD = resolve('tools/gpu-queue/testdata');
let root: string;
let saved: NodeJS.ProcessEnv;
let jobs: string;
let gate: string;

const gpu = async (args: string[]): Promise<{ code: number; out: string }> => {
  let out = '';
  const sink = { write: (c: Buffer | string): boolean => ((out += c.toString()), true) };
  try {
    return { code: await run(args, process.env, process.cwd(), sink as never, sink as never), out };
  } catch (e) {
    return { code: e instanceof CtlError ? e.code : 2, out: out + (e as Error).message };
  }
};
const job = (id: string, owner: string, state: string, extra: Record<string, unknown> = {}): void => {
  mkdirSync(join(jobs, id), { recursive: true });
  writeFileSync(join(jobs, id, 'meta.json'), JSON.stringify({ id, owner, state, created: 1, ...extra }));
};

beforeEach(async () => {
  mkdirSync('.scratch', { recursive: true });
  root = resolve(mkdtempSync(join('.scratch', 'grm-')));
  const bin = join(root, 'bin');
  mkdirSync(join(root, 'home'));
  mkdirSync(bin);
  for (const [from, to] of [['fake_pueue.py', 'pueue'], ['fake_pueued.py', 'pueued']] as const) {
    copyFileSync(join(TD, from), join(bin, to));
    chmodSync(join(bin, to), 0o755);
  }
  saved = { ...process.env };
  gate = join(root, 'gate');
  mkdirSync(gate);
  Object.assign(process.env, {
    HOME: join(root, 'home'),
    TTE_SSH: resolve('tests/repo/fixtures/fake-ssh.sh'),
    TTE_REMOTE: 'fake-grm',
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
    TTE_GATE_DIR: gate,
  });
  delete process.env['TTE_JOBS_TOKEN'];
  expect((await gpu(['setup'])).code).toBe(0);
  jobs = join(root, 'home', 'tte-jobs', 'jobs');
});
afterEach(() => {
  process.env = saved;
  rmSync(root, { recursive: true, force: true });
});

describe('gpu:remove', () => {
  it('parses --yes and needs an id', async () => {
    expect(parseArgs(['abc', '--yes']).yes).toBe(true);
    expect((await gpu(['remove'])).code).toBe(2);
  });

  it('dry run deletes nothing; --yes deletes only that job', async () => {
    job('j-mine', 'agent-a', 'done');
    job('j-other-keep', 'agent-a', 'done');
    const d = await gpu(['remove', 'j-mine']);
    expect(d.code, d.out).toBe(0);
    expect(d.out).toContain('dry run');
    expect(existsSync(join(jobs, 'j-mine', 'meta.json'))).toBe(true);
    const y = await gpu(['remove', 'j-mine', '--yes']);
    expect(y.code, y.out).toBe(0);
    expect(existsSync(join(jobs, 'j-mine'))).toBe(false);
    expect(existsSync(join(jobs, 'j-other-keep', 'meta.json'))).toBe(true);
  });

  it('refuses a non-final job', async () => {
    job('j-run', 'agent-a', 'running');
    const r = await gpu(['remove', 'j-run', '--yes']);
    expect(r.code).toBe(2);
    expect(existsSync(join(jobs, 'j-run', 'meta.json'))).toBe(true);
  });

  it("refuses another owner's job", async () => {
    job('j-theirs', 'agent-b', 'done');
    const r = await gpu(['remove', 'j-theirs', '--yes']);
    expect(r.code).toBe(77);
    expect(existsSync(join(jobs, 'j-theirs', 'meta.json'))).toBe(true);
  });

  it('refuses a job with followers from other owners', async () => {
    job('j-shared', 'agent-a', 'done', { followers: { 'agent-b': 1 } });
    expect((await gpu(['remove', 'j-shared', '--yes'])).code).toBe(2);
    expect(existsSync(join(jobs, 'j-shared', 'meta.json'))).toBe(true);
  });

  it.each([
    ['nightly-status.json', '{"jobs":["j-ref"]}'],
    ['pc-gate-status.json', '{"redEvidence":"j-ref"}'],
    ['red-inbox.jsonl', '{"key":"x","log":"j-ref"}\n'],
    ['pc-runs.jsonl', `${JSON.stringify({ runId: 'r', rawId: 'j-ref', finishedAt: new Date().toISOString() })}\n`],
  ])('refuses a job named in %s', async (file, text) => {
    job('j-ref', 'agent-a', 'done');
    writeFileSync(join(gate, file), text);
    const r = await gpu(['remove', 'j-ref', '--yes']);
    expect(r.code, r.out).toBe(78);
    expect(existsSync(join(jobs, 'j-ref', 'meta.json'))).toBe(true);
  });

  it('allows a job only named in an old ledger row', async () => {
    job('j-old', 'agent-a', 'done');
    writeFileSync(join(gate, 'pc-runs.jsonl'), `${JSON.stringify({ runId: 'r', rawId: 'j-old', finishedAt: '2020-01-01T00:00:00Z' })}\n`);
    expect((await gpu(['remove', 'j-old', '--yes'])).code).toBe(0);
    expect(existsSync(join(jobs, 'j-old'))).toBe(false);
  });
});

it('referencesOf matches by source and ignores unrelated ids', () => {
  const src = [{ name: 'known-red', text: 'job-1' }, { name: 'red inbox', text: 'other' }];
  expect(referencesOf('job-1', src)).toEqual(['known-red']);
  expect(referencesOf('job-2', src)).toEqual([]);
});
