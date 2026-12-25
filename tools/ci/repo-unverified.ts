/**
 * Open UNVERIFIED merges (mq-unverified-goes-to-pc-1224): merges `merge:queue` kept without a tests/repo verdict, waiting for a PC
 * `gate:commit` pass that contains them. One file per merge, named by its full sha, in `<tte-gate>/repo-unverified/`, so the merge
 * queue (which adds) and the pc-gate tick (which removes) need no lock between them. Only a covering pass removes a record.
 */
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

type IsAncestor = ((a: string, b: string) => boolean) | undefined;

const FULL_SHA = /^[0-9a-f]{40}$/;
export const unverifiedDir = (gateDir: string): string => join(gateDir, 'repo-unverified');

export function recordUnverified(gateDir: string, sha: string, label: string, at: Date): void {
  if (!FULL_SHA.test(sha)) throw new Error(`not a full commit sha: "${sha}"`);
  mkdirSync(unverifiedDir(gateDir), { recursive: true });
  writeFileSync(join(unverifiedDir(gateDir), sha), `${at.toISOString()} ${label}\n`);
}

export function listUnverified(gateDir: string): string[] {
  const dir = unverifiedDir(gateDir);
  return existsSync(dir) ? readdirSync(dir).filter((f) => FULL_SHA.test(f)).sort() : [];
}

/** True when `tip` is `sha` or descends from it; unknown ancestry is never a claim. */
export function containsMerge(tip: string | null | undefined, sha: string, isAncestor: IsAncestor): boolean {
  if (!tip) return false;
  if (tip === sha) return true;
  try { return isAncestor?.(sha, tip) === true; } catch { return false; }
}

/** Records not covered by the last PC gate pass. Read-only. */
export const openUnverified = (gateDir: string, greenSha: string | null, isAncestor: IsAncestor): string[] =>
  listUnverified(gateDir).filter((sha) => !containsMerge(greenSha, sha, isAncestor));

/** Deletes the records the last PC gate pass covers; returns them and the ones still open. */
export function settleUnverified(gateDir: string, greenSha: string | null, isAncestor: IsAncestor): { open: string[]; cleared: string[] } {
  const open: string[] = [];
  const cleared: string[] = [];
  for (const sha of listUnverified(gateDir)) {
    if (!containsMerge(greenSha, sha, isAncestor)) open.push(sha);
    else {
      rmSync(join(unverifiedDir(gateDir), sha), { force: true });
      cleared.push(sha);
    }
  }
  return { open, cleared };
}

/** The one `pc:gate status` line while records are open, or null. A merge no longer on main can never be covered, so it says where to drop it. */
export function unverifiedLine(open: readonly string[], gateDir: string, mainSha: string | undefined, isAncestor: IsAncestor): string | null {
  if (open.length === 0) return null;
  const short = (l: readonly string[]): string => l.map((s) => s.slice(0, 7)).join(', ');
  const off = mainSha ? open.filter((sha) => !containsMerge(mainSha, sha, isAncestor)) : [];
  return `pc-gate: UNVERIFIED repo tests on ${String(open.length)} merge(s): ${short(open)}; cleared only by a PC gate pass that contains them` +
    (off.length ? ` (not on main: ${short(off)}; if dropped on purpose, delete its file in ${unverifiedDir(gateDir)})` : '');
}
