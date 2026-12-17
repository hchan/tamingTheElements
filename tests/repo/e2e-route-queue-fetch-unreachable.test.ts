// Root cause of the 2026-12-17 night (nightly-not-pushed-2026-12-17): a full job ended rc=1 after 2.2 h with 384 passed, then the queue
// result fetch hit "Connection timed out during banner exchange" -> CtlError 'PC unreachable (ssh failed)'. fetchWithRetry only retried
// "(ssh 255" errors, so the queue path never retried and results.json was lost. It must retry that error and wait longer than 3 x 2 s.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runPc } from '../../tools/ci/e2e-route';
import type { Remote } from '../../tools/ci/pc-remote';
import { CtlError, type QueueClient } from '../../tools/gpu-queue/client';
import { FAKE, makeDeps, okBody, P, sink } from './e2e-route-testkit';

describe('queue result fetch retries an unreachable PC', () => {
  let root: string;
  beforeEach(() => {
    mkdirSync('.scratch', { recursive: true });
    root = resolve(mkdtempSync(join('.scratch', 'qf-')));
  });
  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });
  const remote: Remote = { alias: 'qf-x', distro: 'Ubuntu', ssh: FAKE };
  const q = (failures: number, calls: { n: number }): QueueClient =>
    ({
      waitRaw: () => Promise.resolve(1),
      fetchRaw: (_id: string, dest: string) => {
        if (++calls.n <= failures) return Promise.reject(new CtlError('PC unreachable (ssh failed)', 94));
        mkdirSync(dest, { recursive: true });
        writeFileSync(join(dest, 'results.json'), '{"stats":{"expected":384,"unexpected":3,"flaky":0,"skipped":0,"duration":1},"suites":[]}');
        writeFileSync(join(dest, 'status.json'), '{"state":"done","rc":1}');
        return Promise.resolve();
      },
    }) as unknown as QueueClient;

  it('a banner-timeout fetch is retried with a long delay and the results arrive', async () => {
    const calls = { n: 0 };
    const slept: number[] = [];
    const sleep = (ms: number): Promise<void> => {
      slept.push(ms);
      return Promise.resolve();
    };
    const d = { ...makeDeps(remote, okBody, sink(), sink()), queue: q(4, calls), fetchRetry: { sleep } };
    const code = await runPc(P('run', '--pc-attach', 'raw-20261217-060014-full-d710c9'), {}, root, d);
    expect(code).toBe(1); // the job's own rc stays
    expect(calls.n).toBe(5);
    expect(slept).toHaveLength(4);
    expect(Math.min(...slept)).toBeGreaterThanOrEqual(10_000);
  });
});
