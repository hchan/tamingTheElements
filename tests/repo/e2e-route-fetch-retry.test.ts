import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runPc } from '../../tools/ci/e2e-route';
import * as pc from '../../tools/ci/pc-remote';
import type { Remote } from '../../tools/ci/pc-remote';
import { FAKE, makeDeps, okBody, P, sink } from './e2e-route-testkit';

describe('result fetch retries on ssh 255', () => {
  let root: string;
  let saved: NodeJS.ProcessEnv;
  let remote: Remote;
  beforeEach(() => {
    mkdirSync('.scratch', { recursive: true });
    root = resolve(mkdtempSync(join('.scratch', 'fr-')));
    mkdirSync(join(root, 'home'));
    saved = { ...process.env };
    process.env['HOME'] = join(root, 'home');
    remote = { alias: `fr-${String(Math.random()).slice(2)}`, distro: 'Ubuntu', ssh: FAKE };
  });
  afterEach(() => {
    process.env = saved;
    rmSync(root, { recursive: true, force: true });
  });
  const e255 = (): pc.PcError => new pc.PcError('fetch failed (ssh 255, tar 0)', pc.EXIT.upload);
  const noWait = (): Promise<void> => Promise.resolve();

  it('one ssh 255 then success: exit 0, one retry after the injected delay', async () => {
    let calls = 0;
    const slept: number[] = [];
    const d = {
      ...makeDeps(remote, okBody),
      fetchRetry: { delayMs: 7, sleep: (ms: number): Promise<void> => { slept.push(ms); return Promise.resolve(); } },
      fetchResults: async (r: Remote, id: string, dest: string, cap?: number): Promise<void> => {
        if (++calls === 1) throw e255();
        await pc.fetchResults(r, id, dest, cap);
      },
    };
    expect(await runPc(P('run', '--pc', 'a.spec.ts'), {}, root, d)).toBe(0);
    expect(calls).toBe(2);
    expect(slept).toEqual([7]);
  });

  it('persistent ssh 255 still exits 3 after the retries', async () => {
    let calls = 0;
    const d = {
      ...makeDeps(remote, okBody),
      fetchRetry: { retries: 2, sleep: noWait },
      fetchResults: (): Promise<void> => { calls++; return Promise.reject(e255()); },
    };
    expect(await runPc(P('run', '--pc', 'a.spec.ts'), {}, root, d)).toBe(3);
    expect(calls).toBe(3);
  });

  it('a non-255 fetch failure is not retried', async () => {
    let calls = 0;
    const d = {
      ...makeDeps(remote, okBody, sink(), sink()),
      fetchRetry: { sleep: noWait },
      fetchResults: (): Promise<void> => { calls++; return Promise.reject(new pc.PcError('fetch failed (ssh 1, tar 0)', pc.EXIT.upload)); },
    };
    expect(await runPc(P('run', '--pc', 'a.spec.ts'), {}, root, d)).toBe(3);
    expect(calls).toBe(1);
  });
});
