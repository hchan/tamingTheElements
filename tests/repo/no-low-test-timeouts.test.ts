import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { globalTimeoutMs, lowOverrides } from '../../tools/ci/timeout-guard-scan';
import { repoRoot as ROOT } from './helpers/repo-root';

const globalMs = globalTimeoutMs(ROOT);

describe('per-test timeouts', () => {
  it('no test file sets a timeout below the global one', () => {
    expect(globalMs).toBeGreaterThan(0);
    const files = execFileSync('git', ['ls-files', 'tests', 'src'], { cwd: ROOT, encoding: 'utf8', timeout: 60_000 })
      .split('\n')
      .filter((f) => f.endsWith('.test.ts'));
    const low = files.flatMap((f) => lowOverrides(readFileSync(join(ROOT, f), 'utf8'), globalMs).map((l) => `${f}:${l}`));
    expect(low, 'delete the override so the global timeout in vitest.config.ts applies, or mark the line `timeout-floor-ok: <reason>`').toEqual([]);
  });

  it('flags an unmarked low override and accepts one with the timeout-floor-ok marker', () => {
    expect(lowOverrides('  }, 20_000);', 240_000)).toEqual(['1 20000 ms']);
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-template-expression -- split so this file's own scan does not match the sample
    expect(lowOverrides(`it("x", () => {}, { ${'timeout'}: 5_000 });`, 240_000)).toEqual(['1 5000 ms']);
    expect(lowOverrides('  }, 20_000); // timeout-floor-ok: fails fast on purpose', 240_000)).toEqual([]);
    expect(lowOverrides('  }, 240_000);', 240_000)).toEqual([]);
  });

  it('treats a child-process spawn timeout as a process bound, not a test timeout', () => {
    const t = 'timeout'; // split so this file's own scan does not match the samples
    // (a) spawn/exec option objects are not flagged
    for (const fn of ['execFile' + 'Sync', 'spawn' + 'Sync', 'exec' + 'Sync']) {
      expect(lowOverrides(`${fn}('git', ['x'], { ${t}: 60_000 });`, 240_000)).toEqual([]);
    }
    // (b) a real it()/test() option object is still flagged
    expect(lowOverrides(`it('x', () => {}, { ${t}: 60_000 });`, 240_000)).toEqual(['1 60000 ms']);
    // (c) the multi-line trailing form is still flagged
    expect(lowOverrides('  }, 60_000);', 240_000)).toEqual(['1 60000 ms']);
  });
});
