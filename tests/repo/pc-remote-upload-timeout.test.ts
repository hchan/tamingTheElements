import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PcError, submit, UPLOAD_TIMEOUT_MS, uploadTimeoutMs } from '../../tools/ci/pc-remote';

let root: string;
let saved: NodeJS.ProcessEnv;

beforeEach(() => {
  mkdirSync('.scratch', { recursive: true });
  root = resolve(mkdtempSync(join('.scratch', 'pcr-upl-')));
  saved = { ...process.env };
});
afterEach(() => {
  process.env = saved;
  rmSync(root, { recursive: true, force: true });
});

describe('pc-remote upload time bound', () => {
  it('kills a hanging upload and reports a clear failure (no real network)', async () => {
    // Fake ssh: the tar extract (the upload) hangs; everything else succeeds at once.
    const script = join(root, 'hang-ssh.sh');
    writeFileSync(script, '#!/bin/sh\ncase "$*" in\n  *-xf*) exec sleep 30 ;;\n  *tee*) cat >/dev/null ;;\n  *age*) echo 0 ;;\nesac\nexit 0\n', { mode: 0o755 });
    const job = join(root, 'job');
    mkdirSync(job);
    writeFileSync(join(job, 'job.sh'), 'x');
    process.env['TTE_PC_UPLOAD_TIMEOUT_MS'] = '500';
    const t0 = Date.now();
    const err = await submit({ alias: 'hang-upl', distro: 'Ubuntu', ssh: script }, 'upl-hang', job).then(
      () => undefined,
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(PcError);
    expect((err as PcError).message).toMatch(/timed out/);
    expect(Date.now() - t0).toBeLessThan(10_000);
  }, 20_000); // timeout-floor-ok: asserts a hung upload fails fast (under 10 s), so the cap is the point
});

describe('uploadTimeoutMs env parsing', () => {
  const withEnv = (v: string): number => {
    process.env['TTE_PC_UPLOAD_TIMEOUT_MS'] = v;
    return uploadTimeoutMs();
  };
  it.each(['1e9', '0x10', ' 500', '-1', '0', '', '5.5'])('rejects %j and falls back', (v) => {
    expect(withEnv(v)).toBe(UPLOAD_TIMEOUT_MS);
  });
  it('accepts plain digits', () => {
    expect(withEnv('500')).toBe(500);
  });
});
