import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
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
  const head = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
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

  it('job ran the worktree HEAD: exit 0', async () => {
    expect((await run(head, head)).code).toBe(0);
  });
});
