/**
 * rc 21 (EXIT_NEW_REPO_RED) detail for the runner's single `mq:` log line. `merge:queue` writes the new tests/repo reds
 * (`file > title` entries from merge-queue-repo-guard) to `<mqDir>/last-repo-red.txt`; the runner reads it when rc is 21 and
 * appends the first red plus a count, so the cause is visible without digging through the merge log. Tested by tests/repo/mq-rc21-names-red.test.ts.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { EXIT_NEW_REPO_RED } from './mq-rc';

export const REPO_RED_FILE = 'last-repo-red.txt';

/** Suffix for the `mq:` line: ` red=<first 3 names joined by " | ">[ (+N more)]` for rc 21 with a non-empty list, else ''. */
export function repoRedSuffix(rc: number, fresh: readonly string[]): string {
  if (rc !== EXIT_NEW_REPO_RED || fresh.length === 0) return '';
  const names = fresh.slice(0, 3).map((n) => n.replace(/\s+/g, ' ').trim());
  return ` red=${names.join(' | ')}${fresh.length > 3 ? ` (+${String(fresh.length - 3)} more)` : ''}`;
}

export function writeRepoRed(dir: string, fresh: readonly string[]): void {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, REPO_RED_FILE), `${fresh.join('\n')}\n`);
}

/** Read and clear the note (a stale file must not leak into a later row). */
export function takeRepoRed(dir: string): string[] {
  const p = join(dir, REPO_RED_FILE);
  try {
    const lines = readFileSync(p, 'utf8').split('\n').filter(Boolean);
    rmSync(p, { force: true });
    return lines;
  } catch {
    return [];
  }
}
