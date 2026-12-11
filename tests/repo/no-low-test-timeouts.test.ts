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

/** Files that already pass a lower timeout (or a match like it, e.g. a spawn option) when this guard was added; shrink, never grow. */
const LEGACY = new Set([
  'tests/repo/browser-slot.test.ts',
  'tests/repo/gpu-client-review.test.ts',
  'tests/repo/pc-remote-upload-timeout.test.ts',
  'tests/repo/portrait-body-plans-py.test.ts',
  'tests/repo/portrait-mesh-py.test.ts',
  'tests/repo/pre-push-hook.test.ts',
  'tests/repo/rm-merged-worktrees-live.test.ts',
  'tests/repo/tick-lock.test.ts',
]);

describe('per-test timeouts', () => {
  it('no test file sets a timeout below the global one', () => {
    expect(globalMs).toBeGreaterThan(0);
    const files = execFileSync('git', ['ls-files', 'tests', 'src'], { cwd: ROOT, encoding: 'utf8' })
      .split('\n')
      .filter((f) => f.endsWith('.test.ts') && !LEGACY.has(f));
    const low: string[] = [];
    for (const f of files) {
      readFileSync(join(ROOT, f), 'utf8').split('\n').forEach((line, i) => {
        const m = OVERRIDE.exec(line);
        const ms = Number((m?.[1] ?? m?.[2] ?? '').replaceAll('_', ''));
        if (m && !(m[2] !== undefined && POLL_HELPER.test(line)) && ms < globalMs) low.push(`${f}:${String(i + 1)} ${String(ms)} ms`);
      });
    }
    expect(low, 'delete the override so the global timeout in vitest.config.ts applies').toEqual([]);
  });
});
