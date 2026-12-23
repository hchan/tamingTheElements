// Which .scratch/<dir> folders a routed e2e spec writes screenshots to, so the router can fetch them back from the PC. Pure helpers.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { stripSpecLine } from './e2e-route-spec-line';
import { isStaleShots } from './pc-snapshot';

const SCRATCH_RE = /\.scratch\/[A-Za-z0-9][A-Za-z0-9._-]*/g;

/** `.scratch/<name>` paths a spec source mentions literally; pc-shots and remote-e2e are never fetched this way. */
export function scratchPathsIn(source: string): string[] {
  const found = source.match(SCRATCH_RE) ?? [];
  return [...new Set(found)].filter((p) => !isStaleShots(p) && p !== '.scratch/remote-e2e');
}

/**
 * The spec files among the routed args (`*.spec.ts`) name the `.scratch/<dir>` folders they write screenshots to; those must come
 * back from the PC too, or a visual check silently has nothing to look at. Unreadable specs are skipped.
 */
export function specScratchDirs(args: readonly string[], cwd: string, read: (p: string) => string = (p) => readFileSync(p, 'utf8')): string[] {
  const out = new Set<string>();
  for (const raw of args) {
    const a = stripSpecLine(raw);
    if (!/\.spec\.ts$/.test(a)) continue;
    try {
      for (const p of scratchPathsIn(read(resolve(cwd, a)))) out.add(p);
    } catch {
      /* not a file here (a filter or a path on the other side) */
    }
  }
  return [...out];
}
