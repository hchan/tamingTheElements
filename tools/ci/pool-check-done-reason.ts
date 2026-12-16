// The done-verdict helpers of pool:check (split out of pool-check.ts to keep it under 500 lines; behaviour unchanged,
// pool-check.ts re-exports every name so existing importers are untouched).
import { type Git, directCommitDone, isFilingSubject } from './pool-done';
import { REASON_SLICES_DONE, REASON_STATUS_DONE, allFilesTouchedSince, finishedReason, hasOpenSlice } from './pool-check-next';


/** True when main has a `Merge ... (<slug>)` commit. */
export function mergedOnMain(slug: string, gitFn: Git): boolean {
  try {
    return gitFn(['log', '--format=%s', '-50', '--fixed-strings', `--grep=(${slug})`, 'main']).split('\n').some((l) => /\bMerge /.test(l) && l.trimEnd().endsWith(`(${slug})`));
  } catch { return false; } // no main branch (fresh repo): nothing merged
}

/** Front matter `status: done` on a file still under ideas/brainstorm or ideas/in-progress: done, but filed in the wrong place. */
export function staleLocation(slug: string, read?: (rel: string) => string | undefined): string | undefined {
  if (!read) return undefined;
  for (const d of ['ideas/brainstorm', 'ideas/in-progress']) {
    const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(read(`${d}/${slug}.md`) ?? '')?.[1];
    if (fm && /^status:\s*done\b/m.test(fm)) return `stale location, move to ideas/done (status: done in ${d}/${slug}.md)`;
  }
  return undefined;
}

/** Pure-ish done check through an injected git runner and fs probe. Returns the reason, or undefined when not done. */
export function doneReason(slug: string, probes: readonly string[], git: Git, exists: (p: string) => boolean, read?: (rel: string) => string | undefined): string | undefined {
  if (exists(`ideas/done/${slug}.md`)) return 'ideas/done file exists';
  const stale = staleLocation(slug, read);
  if (stale) return stale;
  const endsWithSlug = (l: string): boolean => l.trimEnd().endsWith(`(${slug})`);
  const merges = git(['log', '--oneline', '-20', `--grep=${slug}`, 'main']).split('\n').filter((l) => /\bMerge /.test(l) && endsWithSlug(l) && !isFilingSubject(l));
  // A merge that only recorded findings leaves the idea in brainstorm: not done (only ideas/done or an implementing merge counts).
  if (merges.length && !exists(`ideas/brainstorm/${slug}.md`) && !exists(`ideas/in-progress/${slug}.md`)) return `merge on main (shipped): ${merges[0]}`;
  for (const s of probes.slice(0, 3)) if (git(['log', '--oneline', '-1', '-S', s, 'main']).trim()) return `probe symbol in history: ${s}`;
  return undefined;
}

/**
 * Merged-but-unmoved: an implementing merge `(<slug>)` anywhere in main's history (not just the recent window) while the idea file is still in
 * brainstorm. `--next` hides and flags it. An open Progress slice means the merge was an audit, not completion. Returns the merge line.
 */
export function mergedUnmoved(slug: string, text: string, git: Git): string | undefined {
  if (hasOpenSlice(text)) return undefined;
  return git(['log', '--oneline', `--grep=${slug}`, 'main']).split('\n')
    // A plain (non-Merge) commit `... (<slug>)` counts too: a builder or the coordinator shipping the work directly leaves the idea in brainstorm.
    .find((l) => l.trimEnd().endsWith(`(${slug})`) && !isFilingSubject(l) && !/^[0-9a-f]+\s+(?:Merge )*(?:File|Add idea|Close|Idea:?) /i.test(l));
}

/**
 * `--next` ready.md path: done, or merged-but-unmoved. doneReason alone treats an implementing merge as not done while the idea file is still in
 * brainstorm (so filing merges do not count), which let a merged slug (cpu-slot-cancel-queued-gate-on-queue) be printed as launchable.
 */
export function readyDoneReason(slug: string, probes: readonly string[], git: Git, exists: (p: string) => boolean, read?: (rel: string) => string | undefined): string | undefined {
  return doneReason(slug, probes, git, exists, read) ?? mergedUnmoved(slug, read?.(`ideas/brainstorm/${slug}.md`) ?? '', git);
}

/**
 * Plain `pool:check <slug>` done check. While an idea file is open on main (brainstorm or in-progress) the verdict comes only from the file side:
 * ideas/done, doneReason, or a shippedDone of REASON_STATUS_DONE / REASON_SLICES_DONE; a merge subject never decides. With no open idea file
 * it is readyDoneReason, shippedDone or directCommitDone. readyDoneReason/mergedUnmoved intentionally differ: they still treat a merge subject as
 * done (for the `--next` ready.md path and its informational "merged but idea not moved" note), reading brainstorm text only.
 */
export function slugDoneReason(slug: string, probes: readonly string[], git: Git, exists: (p: string) => boolean, read?: (rel: string) => string | undefined, shippedDone?: string): string | undefined {
  // An open idea file (brainstorm/in-progress) on main means open work: only ideas/done, a done status or a probe says done, never a merge SUBJECT
  // (ring-plate-water-slow-revise, wraith-veiled-echo-shot, lobby-11, haze were wrongly exit 10). The --next list keeps mergedUnmoved as a note.
  if (exists(`ideas/brainstorm/${slug}.md`) || exists(`ideas/in-progress/${slug}.md`)) {
    // Allow-list: merged, title-match, "all Files touched" and progress-note reasons are not done while the idea is open.
    return doneReason(slug, probes, git, exists, read) ?? (shippedDone === REASON_STATUS_DONE || shippedDone === REASON_SLICES_DONE ? shippedDone : undefined);
  }
  return readyDoneReason(slug, probes, git, exists, read) ?? shippedDone ?? directCommitDone(slug, git, exists);
}

/**
 * The done verdict `--claim` applies (exit 10), shared with `--next` so a printed candidate is never one the claim rejects:
 * slugDoneReason (ideas/done on main, status, probes, merges) or a done file on another unmerged branch (`queued`).
 */
export function claimDoneReason(slug: string, probes: readonly string[], git: Git, exists: (p: string) => boolean, read: ((rel: string) => string | undefined) | undefined, shippedDone: string | undefined, queued: (slug: string) => string | undefined): string | undefined {
  return slugDoneReason(slug, probes, git, exists, read, shippedDone) ?? queued(slug);
}

const normSubject = (s: string): string => s.replace(/^(Merge )+/i, '').replace(/\s*\([\w.-]+\)\s*$/, '').trim().toLowerCase();

/**
 * Already-shipped check for `--claim` (and `--next`): the idea file says done / HARD STOP, a merge subject ends in `(<slug>)`,
 * or a commit subject on main equals the idea's H1 title (Merge prefixes and a trailing `(wp-id)` ignored). Undefined = not shipped.
 */
export function shippedReason(slug: string, text: string, subjects: readonly string[], git?: Git): string | undefined {
  const fin = finishedReason(slug, text, subjects.filter((s) => !isFilingSubject(s)), git && ((files, since) => allFilesTouchedSince(files, since, git)));
  if (fin) return fin;
  const title = /^#\s+(.+)$/m.exec(text)?.[1]?.trim().toLowerCase();
  const hit = title ? subjects.find((s) => normSubject(s) === title) : undefined;
  return hit ? `commit subject matches idea title: ${hit}` : undefined;
}
