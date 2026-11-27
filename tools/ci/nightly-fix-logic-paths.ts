// Nightly fix loop, path guardrails (forbidden paths, skip markers, spec paths). Pure move out of nightly-fix-logic.ts (which re-exports it); no fs, git, clock or claude here.
import type { TestRef } from './nightly-status';

// ---- hard stops (enforced on the diff, not only in the prompt) ----
const FORBIDDEN: readonly RegExp[] = [
  /^src\/core(\/|$)/, // includes SIM_VERSION (src/core/version.ts)
  /^tests\/fixtures(\/|$)/,
  /^tests\/repo(\/|$)/, // the repo guard tests
  /^tools(\/|$)/, // all tooling (gates, router, size budget, nightly harness)
  /^docs\/REPO-MAP\.md$/,
  /^src\/game\/assets\/manifest[^/]*$/,
  /^(package\.json|pnpm-lock\.yaml|CLAUDE\.md)$/,
  /^(eslint\.config\.[a-z]+|playwright[^/]*\.config\.[a-z]+|vitest[^/]*\.[a-z]+|vite\.config\.[a-z]+|\.dependency-cruiser\.cjs)$/,
  /(^|\/)tsconfig[^/]*\.json$/,
  /^\.claude(\/|$)/,
  /^\.github(\/|$)/,
  /(^|\/)(user\.properties|\.env[^/]*|id_[a-z0-9]+|[^/]*\.(pem|key|p12))$/i,
  /(^|\/)(credentials|secrets?)[^/]*$/i,
];

export function normalizePath(p: string): string {
  return p.replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/{2,}/g, '/');
}
/** First layer: only tests/e2e and src may change (the denylist above is the second layer). Everything else (.npmrc, .pnpmfile.cjs, public/, visual baselines...) is rejected. */
const ALLOWED: readonly RegExp[] = [/^tests\/e2e\//, /^src\//];
export function isForbiddenPath(p: string): boolean {
  const n = normalizePath(p);
  return n.startsWith('/') || n.split('/').includes('..') || !ALLOWED.some((re) => re.test(n)) || FORBIDDEN.some((re) => re.test(n));
}
export function forbiddenTouched(paths: readonly string[]): string[] {
  return paths.filter(isForbiddenPath);
}
/** Paths from `git status --porcelain=v1 -z` (a rename lists the new path, then the old one as its own record). */
export function parsePorcelainZ(out: string): string[] {
  const recs = out.split('\0').filter(Boolean);
  const paths: string[] = [];
  for (let i = 0; i < recs.length; i++) {
    const rec = recs[i] as string;
    paths.push(rec.slice(3));
    if (rec[0] === 'R' || rec[0] === 'C') paths.push(recs[++i] ?? '');
  }
  return paths.filter(Boolean);
}

/** Paths from a `-z` name list (`git diff --name-only -z`, `git ls-files -z`). */
export const parseNulList = (out: string): string[] => out.split('\0').filter(Boolean);

/** Added lines of a unified diff that switch a test off, focus it, expect it to fail, or add retries (that would fake a green). */
const WEAKEN = /\.(skip|fixme|only|fails|todo)\s*\(|\b(xit|xdescribe|xtest)\s*\(|\btest\.fail\b|\btest\.describe\.configure\b|\bretries\b/;
const EXPECT = /\bexpect(\.soft|\.poll)?\s*\(/;
export function addsSkipMarkers(diff: string): string[] {
  const lines = diff.split('\n');
  const added = lines.filter((l) => l.startsWith('+') && !l.startsWith('+++'));
  const out = added.filter((l) => WEAKEN.test(l)).map((l) => l.slice(1).trim().slice(0, 120));
  const removedExpect = lines.filter((l) => l.startsWith('-') && !l.startsWith('---') && EXPECT.test(l)).length;
  if (removedExpect > 0 && !added.some((l) => EXPECT.test(l))) out.push(`removes ${String(removedExpect)} expect( line(s) and adds none`);
  return out;
}

export const sameSpec = (a: string, b: string): boolean => a === b || a.endsWith(`/${b}`) || b.endsWith(`/${a}`);
export const sameRef = (a: TestRef, b: TestRef): boolean => sameSpec(a.file, b.file) && a.title === b.title;
export const specPath = (file: string): string => (file.includes('/') ? file : `tests/e2e/${file}`);
