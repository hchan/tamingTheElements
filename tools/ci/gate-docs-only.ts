/**
 * Docs-only fast path (gate-skip-cpu-slot-docs-only): a branch whose diff vs the merge-base with main touches only ideas/ and
 * markdown (docs/**, root *.md) needs no heavy check, so cpu-slot.ts runs gate:fast without taking a slot and gate-fast.ts runs
 * only the repo tests that docs edits can break (ideas links/queue, REPO-MAP, links). Any other path (src, tests, tools,
 * .claude, package.json, non-markdown under docs/) keeps the normal slot and plan. Pure decision plus a git probe; never throws.
 */
import { spawnSync } from 'node:child_process';

/** Env flag set by cpu-slot.ts for the gate-fast child it runs slot-free. */
export const DOCS_ONLY_ENV = 'TTE_GATE_FAST_DOCS_ONLY';

/** Tree-reading pin tests of ideas/ and its doc links; one table for both gate:fast paths (every tests/repo ideas-*, docs-idea* and known-red-ideas-exist test must be listed: tests/repo/gate-fast-ideas-pins.test.ts). */
export const IDEAS_PIN_TESTS = [
  'tests/repo/ideas-links.test.ts', 'tests/repo/ideas-queue.test.ts', 'tests/repo/ideas-shipped.test.ts', 'tests/repo/ideas-stale.test.ts',
  'tests/repo/ideas-folders.test.ts', 'tests/repo/ideas-no-done-twin.test.ts', 'tests/repo/ideas-no-repeated-lines.test.ts',
  'tests/repo/ideas-no-todo-body.test.ts', 'tests/repo/known-red-ideas-exist.test.ts',
  'tests/repo/ideas-added-date.test.ts', 'tests/repo/ideas-done-added.test.ts', 'tests/repo/ideas-priority.test.ts', 'tests/repo/ideas-epic-slice-status.test.ts', 'tests/repo/ideas-report-cli.test.ts', 'tests/repo/ideas-readme-claims.test.ts', 'tests/repo/ideas-front-matter-status.test.ts', 'tests/repo/ideas-visual-evidence.test.ts', 'tests/repo/ideas-one-folder.test.ts',
  'tests/repo/docs-ideas-links.test.ts', 'tests/repo/docs-idea-paths.test.ts',
] as const;

/** Repo tests that docs/ideas edits can break; run by name in docs-only mode. */
export const DOCS_ONLY_TESTS = [...IDEAS_PIN_TESTS, 'tests/repo/repo-map.test.ts', 'tests/repo/links.test.ts'] as const;

const DOCS_PATH = /^(ideas\/.+|docs\/.+\.md|[^/]+\.md)$/;

/** True when the diff is non-empty and every path is ideas/ or markdown under docs/ (or a root .md). */
export function isDocsOnly(changed: readonly string[]): boolean {
  return changed.length > 0 && changed.every((p) => DOCS_PATH.test(p));
}

export const DOCS_ONLY_REASON = 'gate:fast: docs-only diff (ideas/ and markdown); no cpu slot, running only the ideas/REPO-MAP/links repo tests';

/** Changed paths vs the merge-base with main (committed and working tree); undefined when git cannot say. */
export function diffVsMergeBase(cwd: string): string[] | undefined {
  try {
    const mb = spawnSync('git', ['merge-base', 'main', 'HEAD'], { cwd, encoding: 'utf8' });
    if (mb.status !== 0) return undefined;
    const d = spawnSync('git', ['diff', '--no-renames', '--name-only', mb.stdout.trim()], { cwd, encoding: 'utf8' });
    if (d.status !== 0) return undefined;
    const u = spawnSync('git', ['ls-files', '--others', '--exclude-standard'], { cwd, encoding: 'utf8' });
    if (u.status !== 0) return undefined;
    return [...new Set([...d.stdout.split('\n'), ...u.stdout.split('\n')].filter(Boolean))];
  } catch { return undefined; }
}

/** True for a `gate-fast.ts` command (not gate:commit) whose diff is docs-only. */
export function wantsDocsOnlyPath(cmd: readonly string[], cwd: string): boolean {
  if (!cmd.some((a) => a.endsWith('gate-fast.ts'))) return false;
  const changed = diffVsMergeBase(cwd);
  return changed !== undefined && isDocsOnly(changed);
}
