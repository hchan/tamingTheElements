import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runRouted } from '../../tools/ci/e2e-route';
import type { Remote } from '../../tools/ci/pc-remote';
import { FAKE, fakeIo, makeDeps, okNoShaBody, P, sink, UP } from './e2e-route-testkit';

// idea remote-e2e-tests-worktree-head: a green PC run of another sha than the worktree HEAD must not exit 0.
describe('router exits 99 when the PC job tested another sha than HEAD', () => {
  let root: string;
  let remote: Remote;
  let saved: NodeJS.ProcessEnv;
  const head = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', timeout: 60_000 }).trim();
  const body = (sha: string): string => `${okNoShaBody}\necho '{"sha":"${sha}"}' > out/meta.json`;
  const run = async (planSha: string, ranSha: string): Promise<{ code: number; err: string }> => {
    const err = sink();
    const d = { ...makeDeps(remote, body(ranSha), sink(), err), plan: () => ({ sha: planSha, bytes: 0 }), treeOf: () => 'other-tree' };
    return { code: await runRouted(P('run'), {}, root, d, fakeIo([UP])), err: err.text() };
  };
  beforeEach(() => {
    mkdirSync('.scratch', { recursive: true });
    root = resolve(mkdtempSync(join('.scratch', 'wth-')));
    mkdirSync(join(root, 'home'));
    saved = { ...process.env };
    process.env['HOME'] = join(root, 'home');
    remote = { alias: `wth-${String(Math.random()).slice(2)}`, distro: 'Ubuntu', ssh: FAKE };
  });
  afterEach(() => {
    process.env = saved;
    rmSync(root, { recursive: true, force: true });
  });

  it('job ran a different sha than requested: exit 99, not 0', async () => {
    const r = await run(head, 'fdce7820bb');
    expect(r.code).toBe(99);
    expect(r.err).toContain('-> exit 99');
  });

  it('job ran the requested sha but it is not the worktree HEAD: exit 99', async () => {
    const r = await run('abcdef0123456789', 'abcdef0123456789');
    expect(r.code).toBe(99);
  });

  // idea e2e-router-sha-mismatch: the ran-on line must say MISMATCH and name HEAD, and the result file must name the tested sha, not HEAD.
  it('job ran a non-snapshot sha: the ran-on line says MISMATCH with both shas and the result file names the tested sha', async () => {
    const r = await run('abcdef0123456789', 'abcdef0123456789');
    const line = /e2e ran on: .*/.exec(r.err)?.[0] ?? '';
    expect(line).toContain('MISMATCH');
    expect(line).toContain('abcdef0');
    expect(line).toContain(head.slice(0, 7));
    const res = JSON.parse(readFileSync(join(root, '.scratch/e2e-result.json'), 'utf8')) as Record<string, unknown>;
    expect(res).toMatchObject({ code: 99, verdict: 'not-run', runSha: 'abcdef0123456789', headSha: head });
  });

  it('a red run of a non-snapshot sha is not recorded against HEAD', async () => {
    const err = sink();
    const d = { ...makeDeps(remote, `${okNoShaBody}\necho '{"sha":"abcdef0123456789"}' > out/meta.json\nexit 1`, sink(), err), plan: () => ({ sha: 'abcdef0123456789', bytes: 0 }), treeOf: () => 'other-tree' };
    await runRouted(P('run'), {}, root, d, fakeIo([UP]));
    const res = JSON.parse(readFileSync(join(root, '.scratch/e2e-result.json'), 'utf8')) as Record<string, unknown>;
    expect(res['runSha']).toBe('abcdef0123456789');
    expect(res['verdict']).toBe('not-run');
  });

  it('job ran the worktree HEAD: exit 0', async () => {
    expect((await run(head, head)).code).toBe(0);
  });
});

// idea e2e-router-reuses-stale-job: the mismatch line names the snapshot's base (parent) sha.
describe('exit-99 mismatch line names the snapshot base', () => {
  it('headWarn and headMismatchTag print `snapshot base <parent>` when known, nothing when not', async () => {
    const { headWarn, headMismatchTag } = await import('../../tools/ci/e2e-run-sha');
    expect(headWarn('80174aaaa', '613afd5bb', false, '9999999ccc')).toBe('WARN: e2e tested sha 80174aa (snapshot base 9999999) but the worktree HEAD is 613afd5; this run is NOT proof for HEAD');
    expect(headWarn('80174aaaa', '613afd5bb')).not.toContain('base');
    expect(headMismatchTag('80174aaaa', '613afd5bb', '9999999ccc')).toBe(' [MISMATCH: tested 80174aa (snapshot base 9999999), HEAD is 613afd5; NOT proof for HEAD]');
  });

  it('the router WARN carries the base from parentOf', async () => {
    const root = resolve(mkdtempSync(join('.scratch', 'wthb-')));
    try {
      const err = sink();
      const body = `${okNoShaBody}\necho '{"sha":"abcdef0123456789"}' > out/meta.json`;
      const d = { ...makeDeps({ alias: `wthb-${String(Math.random()).slice(2)}`, distro: 'Ubuntu', ssh: FAKE }, body, sink(), err), plan: () => ({ sha: 'abcdef0123456789', bytes: 0 }), treeOf: () => 'other-tree', parentOf: () => '1234567deadbeef' };
      mkdirSync(join(root, 'home'));
      expect(await runRouted(P('run'), {}, root, d, fakeIo([UP]))).toBe(99);
      expect(err.text()).toContain('tested sha abcdef0 (snapshot base 1234567)');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
