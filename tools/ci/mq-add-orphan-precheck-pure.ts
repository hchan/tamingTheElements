/**
 * Pure part of the mq-add orphan-spec precheck (tools/ci/mq-add-orphan-precheck.ts, exit 82 = MQ_ADD_ORPHAN_SPEC).
 * tests/repo/touched-specs.test.ts "has few orphans" rolled back queued branches (rc=7) that added an e2e spec no rule reaches;
 * this reuses the same `orphanSpecs` rule at queue time, counting only specs the branch adds (orphans already on main never block).
 */
import { maxOrphans, orphanSpecs } from './touched-specs-match';

type RuleSet = { broadAlways: string[]; areas: { specs: string[] }[] };
export type TreeView = { specs: string[]; rules: RuleSet; src: string[] };

/** Orphans on the branch that are not orphans on main, and whether the orphan rule would now fail. */
export function orphanPrecheck(main: TreeView, branch: TreeView, max = maxOrphans): { refuse: boolean; added: string[]; total: number } {
  const before = new Set(orphanSpecs(main.specs, main.rules, main.src));
  const now = orphanSpecs(branch.specs, branch.rules, branch.src);
  const added = now.filter((s) => !before.has(s));
  return { refuse: added.length > 0 && now.length > max, added, total: now.length };
}

/** Refusal text naming each new orphan spec and the file to map it in. */
export function orphanPrecheckMessage(branch: string, added: string[], total: number, max = maxOrphans): string {
  return `mq-add: REFUSED ${branch}: it adds e2e spec(s) no touched-specs rule reaches (${String(total)} orphans > max ${String(max)}; tests/repo/touched-specs.test.ts "has few orphans" would roll the merge back with rc=7): ${added.map((s) => `tests/e2e/${s}`).join(', ')}. Map them in tools/ci/touched-specs.json (areas[].specs or broadAlways), commit, then re-queue.`;
}
