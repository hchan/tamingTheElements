/** Direct-commit and queued-branch done checks for `pool:check` (isFilingSubject, directCommitDone, queuedDoneReason), split out of pool-check.ts. */

/** Filing commits (`Merge Merge follow-up filing ...`, subjects starting `File `) reuse the slug but ship nothing. */
export const isFilingSubject = (line: string): boolean => /^(?:[0-9a-f]{7,40}\s+)?(?:(?:Merge )+(?:follow-up filing|Ideas?:)|Ideas?: |File )/i.test(line.trim());

export type Git = (args: string[]) => string;

/**
 * A plain (non-Merge) commit `... (<slug>)` on main with no open idea file on main: the fix landed by a direct commit, so the slug is done.
 * (doneReason only counts `Merge` subjects, which let a builder re-claim a slug whose fix commit was already on main.)
 */
export function directCommitDone(slug: string, git: Git, exists: (p: string) => boolean): string | undefined {
  if (exists(`ideas/brainstorm/${slug}.md`) || exists(`ideas/in-progress/${slug}.md`)) return undefined;
  const hit = git(['log', '--oneline', '-400', `--grep=${slug}`, 'main']).split('\n')
    .find((l) => l.trimEnd().endsWith(`(${slug})`) && !isFilingSubject(l) && !/^[0-9a-f]+\s+(?:Merge )?(?:File|Add idea|Close|Idea:?) /i.test(l));
  return hit ? `commit on main (shipped): ${hit}` : undefined;
}

/**
 * The done file is committed on another unmerged branch (a builder finished, merge:queue has not landed it on main yet): the slug is taken.
 * `own` is the caller's branch, whose own done file is not "another builder's".
 */
export function queuedDoneReason(slug: string, own: string, git: Git): string | undefined {
  const rel = `ideas/done/${slug}.md`;
  for (const b of git(['branch', '--no-merged', 'main', '--format=%(refname:short)']).split('\n').map((x) => x.trim()).filter(Boolean)) {
    if (b === own) continue;
    let hit = '';
    try { hit = git(['ls-tree', '--name-only', b, rel]).trim(); } catch { continue; } // one unreadable branch must not kill the listing
    if (hit) return `done on unmerged branch ${b} (awaiting merge)`;
  }
  return undefined;
}
