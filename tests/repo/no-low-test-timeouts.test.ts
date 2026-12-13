import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot as ROOT } from './helpers/repo-root';

/** The global per-test timeout in vitest.config.ts (read from the source; the config does not export it). */
const globalMs = Number(/const TEST_TIMEOUT_MS = ([\d_]+);/.exec(readFileSync(join(ROOT, 'vitest.config.ts'), 'utf8'))?.[1]?.replaceAll('_', ''));

/** Trailing numeric timeout of a multi-line it()/test() (`}, 60_000);`) or a `{ timeout: N }` option. */
const OVERRIDE = /^\s*\},\s*([\d_]+)\);?\s*$|\{\s*timeout:\s*([\d_]+)\s*\}/;

/** Polling-helper timeouts (`expect.poll`, `vi.waitFor`, `page.waitFor*`) are not per-test timeouts. */
const POLL_HELPER = /\b(?:poll|waitFor\w*)\(/;

/** A child-process call on the line: its `{ timeout: N }` bounds the child, not the test (spawn-timeout-guard.test.ts requires it). */
const SPAWN_CALL = /\b(?:spawnSync|execFileSync|execSync|execFile|spawn)\(/;

/** A same-line `timeout-floor-ok: <reason>` comment keeps a deliberate low override. */
const FLOOR_OK = /timeout-floor-ok:/;

/** Lines of `text` that carry a per-test timeout below `floorMs`, as `<line> <ms> ms`. */
export function lowOverrides(text: string, floorMs: number): string[] {
  const low: string[] = [];
  text.split('\n').forEach((line, i) => {
    const m = OVERRIDE.exec(line);
    const ms = Number((m?.[1] ?? m?.[2] ?? '').replaceAll('_', ''));
    if (m && !FLOOR_OK.test(line) && !(m[2] !== undefined && (POLL_HELPER.test(line) || SPAWN_CALL.test(line))) && ms < floorMs) low.push(`${String(i + 1)} ${String(ms)} ms`);
  });
  return low;
}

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
