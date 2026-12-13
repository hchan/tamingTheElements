import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseArgs, runLocal } from '../../tools/ci/e2e-route';
import { headWarn } from '../../tools/ci/e2e-run-sha';

describe('runLocal spawn error', () => {
  const savedPath = process.env['PATH'];
  let dir: string | undefined;
  afterEach(() => {
    process.env['PATH'] = savedPath;
    vi.restoreAllMocks();
    if (dir) rmSync(dir, { recursive: true, force: true });
  });

  it('a missing binary writes the spawn error to stderr and resolves 1', async () => {
    mkdirSync('.scratch', { recursive: true });
    dir = resolve(mkdtempSync(join('.scratch', 'spawn-err-')));
    process.env['PATH'] = dir; // empty dir: `tsx` cannot be found, spawn emits ENOENT
    const out: string[] = [];
    vi.spyOn(process.stderr, 'write').mockImplementation((c: string | Uint8Array) => {
      out.push(String(c));
      return true;
    });
    const code = await runLocal(parseArgs(['run']), {});
    expect(code).toBe(1);
    expect(out.join('')).toMatch(/ENOENT/);
  });
});

describe('headWarn with an unknown HEAD', () => {
  it('a known ran sha with undefined HEAD is a mismatch warning, not OK', () => {
    expect(headWarn('bf7ce25', undefined)).toMatch(/^WARN: .*bf7ce25.*unknown/);
  });
  it('unknown ran sha stays quiet; same tree with unknown HEAD still warns', () => {
    expect(headWarn(undefined, undefined)).toBeUndefined();
    expect(headWarn('bf7ce25', undefined, true)).toMatch(/^WARN:/);
  });
});
