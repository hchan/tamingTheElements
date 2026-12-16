import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runStepAsync } from '../../tools/ci/gate-steps';

const SCRATCH = resolve(__dirname, '../../.scratch/gate-steps-hang-test');
let dir = '';
const oldPath = process.env['PATH'];
const oldIdle = process.env['TTE_VITEST_HANG_IDLE_SEC'];

beforeEach(() => {
  mkdirSync(SCRATCH, { recursive: true });
  dir = mkdtempSync(join(SCRATCH, 'w-'));
  process.env['TTE_VITEST_HANG_IDLE_SEC'] = '1';
});
afterEach(() => {
  process.env['PATH'] = oldPath;
  if (oldIdle === undefined) delete process.env['TTE_VITEST_HANG_IDLE_SEC'];
  else process.env['TTE_VITEST_HANG_IDLE_SEC'] = oldIdle;
  rmSync(dir, { recursive: true, force: true });
});

/** A fake `corepack` that prints the given summary, then hangs for 60 s. */
function hangingCorepack(summary: string): void {
  const bin = join(dir, 'bin');
  mkdirSync(bin);
  const f = join(bin, 'corepack');
  writeFileSync(f, `#!/bin/sh\nprintf '%s\\n' '${summary}'\nexec sleep 60\n`);
  chmodSync(f, 0o755);
  process.env['PATH'] = `${bin}:${oldPath ?? ''}`;
}

describe('runStepAsync vitest teardown hang', () => {
  it('ends an all-passed, silent test stage early as pass with the named reason', async () => {
    hangingCorepack(' Test Files  3 passed (3)\n      Tests  9 passed (9)');
    const r = await runStepAsync(dir, 'test').done;
    expect(r.code).toBe(0);
    expect(r.out).toContain('vitest teardown hang');
    expect(r.sec).toBeLessThan(30);
  });

  it('does not end a stage whose summary has failures (it is the cap or the process that ends it)', async () => {
    hangingCorepack(' Test Files  1 failed | 2 passed (3)\n      Tests  1 failed | 8 passed (9)');
    const job = runStepAsync(dir, 'test');
    await new Promise((r) => setTimeout(r, 2500));
    job.kill();
    const r = await job.done;
    expect(r.code).toBe(143);
    expect(r.out).not.toContain('vitest teardown hang');
  });
});
