import { mkdirSync, mkdtempSync, readFileSync, rmSync, existsSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runPc, type Deps } from '../../tools/ci/e2e-route';
import type { Remote } from '../../tools/ci/pc-remote';
import { FAKE, makeDeps, okBody, P, readdirIds, sink } from './e2e-route-testkit';

describe('runPc against the fake ssh', () => {
  let root: string;
  let saved: NodeJS.ProcessEnv;
  let remote: Remote;
  beforeEach(() => {
    mkdirSync('.scratch', { recursive: true });
    root = resolve(mkdtempSync(join('.scratch', 'r3-')));
    mkdirSync(join(root, 'home'));
    saved = { ...process.env };
    process.env['HOME'] = join(root, 'home');
    delete process.env['FAKE_SSH_DOWN'];
    remote = { alias: `r3-${String(Math.random()).slice(2)}`, distro: 'Ubuntu', ssh: FAKE };
  });
  afterEach(() => {
    process.env = saved;
    rmSync(root, { recursive: true, force: true });
  });

  const deps = (body: string, out = sink(), err = sink()): Deps => makeDeps(remote, body, out, err);

  it('runs, streams, fetches, summarises and copies results.json to PLAYWRIGHT_JSON_OUTPUT_FILE', async () => {
    const out = sink();
    const copy = join(root, 'copy', 'r.json');
    const code = await runPc(P('run', '--pc', 'a.spec.ts'), { PLAYWRIGHT_JSON_OUTPUT_FILE: copy }, root, deps(okBody, out));
    expect(code).toBe(0);
    expect(out.text()).toContain('hello');
    expect(out.text()).toMatch(/PC e2e \d{8}-\d{6}-short-[0-9a-f]{6} abcdef0 short x1: 2 passed, 0 failed, 0 skipped, 2s \(queue 4s\)/);
    expect(readFileSync(copy, 'utf8')).toContain('"expected":2');
    expect(existsSync(join(root, '.scratch', 'remote-e2e'))).toBe(true);
  });

  it('maps the job exit code (1 = failures, 95 = busy) and still reports', async () => {
    const body = `echo busy > out/output.log\necho '{"state":"done","rc":95,"result":"error"}' > status.json\nexit 95`;
    expect(await runPc(P('run', '--pc'), {}, root, deps(body))).toBe(95);
    const fail = `echo x > out/output.log\necho '{"state":"done","rc":1,"result":"fail"}' > status.json\nexit 1`;
    expect(await runPc(P('run', '--pc'), {}, root, deps(fail))).toBe(1);
  });

  it('a vanished job is exit 93', async () => {
    process.env['TTE_LOST_POLLS'] = '3'; // dead-pid polls before "lost" (default 100, about 30 s per job); restored by afterEach
    expect(await runPc(P('run', '--pc'), {}, root, deps('exit 0'))).toBe(93);
  });

  it('unreachable PC is exit 94 before anything is built', async () => {
    process.env['FAKE_SSH_DOWN'] = '1';
    await expect(runPc(P('run', '--pc'), {}, root, deps(okBody))).rejects.toMatchObject({ code: 94 });
    expect(existsSync(join(root, '.scratch'))).toBe(false);
  });

  it('--pc-detach returns right after submit with the attach hint; attach then follows', async () => {
    const out = sink();
    expect(await runPc(P('run', '--pc', '--pc-detach'), {}, root, deps(`sleep 0.3\n${okBody}`, out))).toBe(0);
    const id = /--pc-attach (\S+)/.exec(out.text())?.[1] ?? '';
    expect(id).toMatch(/-short-/);
    const out2 = sink();
    expect(await runPc(P('run', `--pc-attach`, id), {}, root, deps('', out2))).toBe(0);
    expect(out2.text()).toContain('hello');
  });

  it('attach compares the job sha with the submitted sha, not a placeholder: no mismatch, exit 0', async () => {
    const out = sink();
    expect(await runPc(P('run', '--pc', '--pc-detach'), {}, root, deps(`sleep 0.3\n${okBody}`, out))).toBe(0);
    const id = /--pc-attach (\S+)/.exec(out.text())?.[1] ?? '';
    const out2 = sink();
    const err2 = sink();
    const note: { shaMismatch?: string } = {};
    expect(await runPc(P('run', '--pc-attach', id), {}, root, deps('', out2, err2), undefined, { note })).toBe(0);
    expect(out2.text()).toMatch(/e2e sha: requested abcdef0, ran abcdef0\n/);
    expect(err2.text()).not.toMatch(/sha mismatch/);
    expect(note.shaMismatch).toBeUndefined();
  });

  it('attach with no local submit record and a job that reports no sha is still red (noSha)', async () => {
    const out = sink();
    expect(await runPc(P('run', '--pc', '--pc-detach'), {}, root, deps(`sleep 0.3\n${okBody.replace(/"sha":"[0-9a-f]+",/, '')}`, out))).toBe(0);
    const id = /--pc-attach (\S+)/.exec(out.text())?.[1] ?? '';
    rmSync(join(root, '.scratch', 'remote-e2e', id, 'job'), { recursive: true, force: true });
    const note: { noSha?: boolean } = {};
    await runPc(P('run', '--pc-attach', id), {}, root, deps('', sink()), undefined, { note });
    expect(note.noSha).toBe(true);
  });

  it('aborting cancels the PC job and returns 130', async () => {
    const out = sink();
    const ctl = new AbortController();
    const d = deps(`echo started > out/output.log\nsleep 30`, out);
    setTimeout(() => { ctl.abort(); }, 1500);
    expect(await runPc(P('run', '--pc'), {}, root, d, ctl.signal)).toBe(130);
    const st = readFileSync(join(root, 'home', 'tte-offload', 'jobs', readdirIds(root)[0] ?? '', 'status.json'), 'utf8');
    expect(st).toContain('cancelled');
  });

  it('refuses headed runs', async () => {
    await expect(runPc(P('run', '--pc', '--', '--headed'), {}, root, deps(okBody))).rejects.toThrow(/headless/);
  });

  it('prints the host summary for --pc-status without a job', async () => {
    const out = sink();
    writeFileSync(join(root, 'x'), '');
    expect(await runPc(P('run', '--pc-status'), {}, root, deps('', out))).toBe(0);
    expect(out.text()).toContain('lane short');
  });

});
