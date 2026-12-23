/**
 * Pure part of the mq-add rolled-back-carry precheck (tools/ci/mq-add-rolled-back-carry.ts, exit 83 = MQ_ADD_ROLLED_BACK_CARRY).
 * tools/ci/rolled-back-merges.ts refuses a branch that still contains the dropped merge COMMIT; a rebase or cherry-pick carries the same
 * CHANGE without the sha (e2e-boot-defer-audio-1223 leaked into five queued rows on 2026-12-23). This compares file content instead:
 * a file the branch changes versus main whose branch blob equals the blob a rolled-back merge wrote is carried.
 */
export type RolledBackChange = { sha: string; subject: string; blobs: Record<string, string> };
export type CarryHit = { sha: string; subject: string; files: string[] };

/** Rolled-back merges whose written file content the branch diff still holds. `branchBlobs` maps each file the branch changes vs main to its blob id. */
export function carriedFromRolledBack(rolledBack: RolledBackChange[], branchBlobs: Record<string, string>): CarryHit[] {
  const hits: CarryHit[] = [];
  for (const rb of rolledBack) {
    const files = Object.keys(rb.blobs).filter((f) => branchBlobs[f] !== undefined && branchBlobs[f] === rb.blobs[f]).sort();
    if (files.length > 0) hits.push({ sha: rb.sha, subject: rb.subject, files });
  }
  return hits;
}

/** Parse `git diff-tree -r --no-renames` raw lines into file -> new blob (deletions skipped). */
export function parseDiffTreeBlobs(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split('\n')) {
    const m = /^:\d+ \d+ [0-9a-f]+ ([0-9a-f]+) [A-Z]\t(.+)$/.exec(line);
    if (m && !/^0+$/.test(m[1] ?? '')) out[m[2] ?? ''] = m[1] ?? '';
  }
  return out;
}

export function carryMessage(branch: string, hits: CarryHit[]): string {
  const lines = hits.map((h) => `  ${h.sha.slice(0, 9)} ${h.subject}: ${h.files.join(', ')}`).join('\n');
  return `mq-add: REFUSED ${branch}: its diff still holds file content from merge(s) that merge:queue rolled back on main:\n${lines}\nRestore those files from main (\`git checkout main -- <files>\`) and commit, then re-queue (MQ_ADD_ALLOW_ROLLED_BACK_CARRY=1 overrides).`;
}
