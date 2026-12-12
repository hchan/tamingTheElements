import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runRouted, type Deps } from '../../tools/ci/e2e-route';
import { jobKey } from '../../tools/ci/pc-job';
import type { QueueClient } from '../../tools/gpu-queue/client';
import { fakeIo, makeDeps, okBody, P, sink, UP } from './e2e-route-testkit';

// idea e2e-router-reuses-stale-job. Finding: the router never reuses a job id on its own (newId is random per call and the snapshot commit
// message embeds it); the only re-attach is the server's dedupe, keyed on the TREE (jobKey), so two submits for different HEAD trees cannot coalesce.
const ENV = { TTE_E2E_VIA_QUEUE: 'short', TTE_JOBS_TOKEN: 'tok-secret-1234' };
describe('two submits for different HEADs never share a job id', () => {
  let root: string;
  beforeEach(() => {
    mkdirSync('.scratch', { recursive: true });
    root = resolve(mkdtempSync(join('.scratch', 'fj-')));
  });
  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('router: every invocation submits a fresh id, whatever the plan sha', async () => {
    const ids: string[] = [];
    const q: QueueClient = {
      caps: () => Promise.resolve(true),
      submitRaw: (_l, id) => {
        ids.push(id);
        return Promise.resolve(`raw-${id}`);
      },
      waitRaw: () => Promise.resolve(0),
      fetchRaw: (_i, dest) => {
        mkdirSync(dest, { recursive: true });
        writeFileSync(join(dest, 'status.json'), '{"state":"done","rc":0,"sha":"abcdef0123456789"}');
        return Promise.resolve();
      },
      cancelRaw: () => Promise.resolve(),
    };
    for (const sha of ['80174aa0000000000', '613afd50000000000', '613afd50000000000']) {
      const d: Deps = { ...makeDeps({ alias: 'fj', distro: 'Ubuntu', ssh: 'false' }, okBody, sink(), sink()), plan: () => ({ sha, bytes: 0, tree: `tree-${sha}` }), queue: q };
      await runRouted(P('run', 'a.spec.ts'), ENV, root, d, fakeIo([UP]));
    }
    expect(ids).toHaveLength(3);
    expect(new Set(ids).size).toBe(3);
  });

  it('server dedupe key: different trees differ, same tree matches whatever the id or snapshot sha', () => {
    const spec = (id: string, sha: string, tree: string): Parameters<typeof jobKey>[0] =>
      ({ id, lane: 'short', source: { sha, bytes: 0 }, tree, command: ['playwright', 'test', '--', 'a.spec.ts'], env: {}, fetch: [] }) as unknown as Parameters<typeof jobKey>[0];
    const w = 2;
    expect(jobKey(spec('x1', 's1', 'T1'), '', w)).not.toBe(jobKey(spec('x2', 's2', 'T2'), '', w));
    expect(jobKey(spec('x1', 's1', 'T1'), '', w)).toBe(jobKey(spec('x2', 's2', 'T1'), '', w));
  });
});
