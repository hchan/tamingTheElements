import { execFileSync } from 'node:child_process';

// Post-run guard for the repo vitest project (idea repo-tests-no-tracked-writes): a test run must not change tracked files.
// Cheap: only files git already reports as modified or deleted are hashed, never the whole tree.

function git(root: string, args: string[]): string {
  const env = { ...process.env };
  for (const k of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE']) Reflect.deleteProperty(env, k);
  return execFileSync('git', ['-C', root, ...args], { env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

/** path -> content hash for every tracked file that differs from the index right now ('deleted' when gone). */
export function snapshotTracked(root: string): Map<string, string> {
  const snap = new Map<string, string>();
  const dirty = git(root, ['ls-files', '-m', '-z']).split('\0').filter(Boolean);
  const deleted = new Set(git(root, ['ls-files', '-d', '-z']).split('\0').filter(Boolean));
  const live = dirty.filter((f) => !deleted.has(f));
  for (const f of deleted) snap.set(f, 'deleted');
  if (live.length > 0) {
    const hashes = git(root, ['hash-object', '--', ...live]).trim().split('\n');
    live.forEach((f, i) => snap.set(f, hashes[i] ?? '?'));
  }
  return snap;
}

/** Paths whose state differs between two snapshots (a file absent from a snapshot is clean at that time). */
export function changedBetween(before: Map<string, string>, after: Map<string, string>): string[] {
  const out: string[] = [];
  for (const f of new Set([...before.keys(), ...after.keys()])) {
    if (before.get(f) !== after.get(f)) out.push(f);
  }
  return out.sort();
}
