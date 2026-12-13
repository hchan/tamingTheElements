import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RESULT_FILE, runRouted, writeE2eResult } from '../../tools/ci/e2e-route';
import type { Remote } from '../../tools/ci/pc-remote';
import { DOWN, FAKE, fakeIo, makeDeps, okBody, P, sink, UP } from './e2e-route-testkit';

describe('router writes .scratch/e2e-result.json (e2e-router-writes-result)', () => {
  let root: string;
  let remote: Remote;
  const head = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', timeout: 60_000 }).trim();
  const read = (): Record<string, unknown> => JSON.parse(readFileSync(resolve(root, RESULT_FILE), 'utf8')) as Record<string, unknown>;
  beforeEach(() => {
    mkdirSync('.scratch', { recursive: true });
    root = resolve(mkdtempSync(join('.scratch', 'erf-')));
    remote = { alias: 'erf', distro: 'Ubuntu', ssh: FAKE };
  });
  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('exit 94 (PC down) writes a not-run result', async () => {
    expect(existsSync(resolve(root, RESULT_FILE))).toBe(false);
    expect(await runRouted(P('run'), {}, root, makeDeps(remote, okBody, sink(), sink()), fakeIo([DOWN]))).toBe(94);
    expect(read()).toMatchObject({ code: 94, verdict: 'not-run', runSha: head, headSha: head });
  });

  it('exit 0 writes an ok result', async () => {
    expect(await runRouted(P('run'), {}, root, makeDeps(remote, okBody, sink(), sink()), fakeIo([UP]))).toBe(0);
    expect(read()).toMatchObject({ code: 0, verdict: 'ok', machine: 'pc', runSha: head, headSha: head });
  });

  it('a red run writes verdict red', () => {
    writeE2eResult(root, 1, { machine: 'pc', lane: 'short' });
    expect(read()).toMatchObject({ code: 1, verdict: 'red' });
  });

  it('a sha mismatch is code 99 with both shas', () => {
    writeE2eResult(root, 0, { machine: 'pc', lane: 'short', shaMismatch: 'requested abc1234, ran def5678' });
    expect(read()).toMatchObject({ code: 99, verdict: 'not-run', runSha: 'def5678', headSha: head });
  });
});
