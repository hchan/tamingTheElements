import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runRouted, type Deps } from '../../tools/ci/e2e-route';
import type { QueueClient } from '../../tools/gpu-queue/client';
import { fakeIo, makeDeps, okBody, P, ranOn, sink, UP } from './e2e-route-testkit';

// idea e2e-ran-on-stale-line-1222: the server's dedupe answers a repeat submit with the EARLIER job's id; the line must still name this run's job.
const ENV = { TTE_E2E_VIA_QUEUE: 'short', TTE_JOBS_TOKEN: 'tok-secret-1234' };
describe('e2e ran on: line after a server-deduped submit', () => {
  let root: string;
  beforeEach(() => {
    mkdirSync('.scratch', { recursive: true });
    root = resolve(mkdtempSync(join('.scratch', 'ro-')));
  });
  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('the second run names its own job id and marks the reused one', async () => {
    const ids: string[] = [];
    const q: QueueClient = {
      caps: () => Promise.resolve(true),
      // The first submit is a real job; every later one is answered with the first job's id (dedupe).
      submitRaw: (_l, id) => {
        ids.push(id);
        return Promise.resolve(`raw-${ids[0] as string}`);
      },
      waitRaw: () => Promise.resolve(0),
      fetchRaw: (_i, dest) => {
        mkdirSync(dest, { recursive: true });
        writeFileSync(join(dest, 'status.json'), '{"state":"done","rc":0,"sha":"abcdef0123456789"}');
        return Promise.resolve();
      },
      cancelRaw: () => Promise.resolve(),
    };
    const lines: string[] = [];
    for (let i = 0; i < 2; i++) {
      const err = sink();
      const d: Deps = { ...makeDeps({ alias: 'ro', distro: 'Ubuntu', ssh: 'false' }, okBody, sink(), err), queue: q };
      await runRouted(P('run', 'a.spec.ts'), ENV, root, d, fakeIo([UP]));
      lines.push(ranOn(err));
    }
    expect(ids).toHaveLength(2);
    expect(lines[0]).toContain(`queue job raw-${ids[0] as string},`);
    expect(lines[0]).not.toContain('reused');
    expect(lines[1]).toContain(`queue job raw-${ids[1] as string}`);
    expect(lines[1]).toContain(`server reused raw-${ids[0] as string}`);
  });
});
