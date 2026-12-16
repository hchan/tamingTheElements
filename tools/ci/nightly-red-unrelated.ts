/**
 * Pure check for the nightly push: is a red e2e spec unrelated to the diff since the last green commit?
 * Conservative: anything unknown counts as related. Wired into the nightly push decision by nightly-push-history.ts
 * (ideas/done/nightly-push-red-unrelated-wiring.md).
 */
import { dirname, join, normalize } from 'node:path';

/** Returns the import specifiers of a repo-relative file, or undefined when it cannot be read. */
export type ReadImports = (file: string) => readonly string[] | undefined;

/** Changes that can affect every spec; any of these makes every red related. */
const GLOBAL = /^(package\.json|pnpm-lock\.yaml|playwright\.config\.[cm]?[jt]s|tsconfig[^/]*\.json|vite\.config\.[cm]?[jt]s|tests\/e2e\/(fixtures|support|helpers)\/)/;
const EXTS = ['', '.ts', '.tsx', '.js', '.json', '/index.ts'];

function norm(p: string): string {
  return normalize(p).replace(/\\/g, '/');
}

/** True when `redSpecs` (repo-relative paths) share nothing with `changedFiles` (spec file or direct relative import). */
export function redsAreUnrelated(changedFiles: readonly string[], redSpecs: readonly string[], readImports: ReadImports): boolean {
  if (redSpecs.length === 0) return false;
  const changed = new Set(changedFiles.map(norm));
  if ([...changed].some((f) => GLOBAL.test(f))) return false;
  for (const spec of redSpecs) {
    const file = norm(spec);
    if (changed.has(file)) return false;
    const specs = readImports(file);
    if (specs === undefined) return false;
    for (const s of specs) {
      if (!s.startsWith('.')) continue; // package import: covered by the lockfile check above
      const base = norm(join(dirname(file), s));
      if (EXTS.some((e) => changed.has(base + e))) return false;
    }
  }
  return true;
}
