/**
 * rc 21 (EXIT_NEW_REPO_RED) detail for the runner's single `mq:` log line. `merge:queue` writes the new tests/repo reds
 * (`file > title` entries from merge-queue-repo-guard) to `<mqDir>/last-repo-red.txt`; the runner reads it when rc is 21 and
 * appends the first red plus a count, so the cause is visible without digging through the merge log. Tested by tests/repo/mq-rc21-names-red.test.ts.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { EXIT_CONFLICT, EXIT_NEW_REPO_RED } from './mq-rc';

export const CONFLICT_FILE = 'last-conflict.txt';

/** Conflicted paths from `git status --porcelain`: unmerged codes only; DU/UD are modify/delete conflicts and get a `(modify/delete)` tag. */
export function conflictEntries(porcelain: string): string[] {
  const out: string[] = [];
  for (const l of porcelain.split('\n')) {
    const code = l.slice(0, 2);
    if (!['DD', 'AU', 'UD', 'UA', 'DU', 'AA', 'UU'].includes(code)) continue;
    const path = l.slice(3).trim();
    out.push(code === 'DU' || code === 'UD' ? `${path} (modify/delete)` : path);
  }
  return out;
}

/** Suffix for the `mq:` line on rc 4: ` conflicts=a, b (+N more)` (first 5 names), else ''. */
export function conflictSuffix(rc: number, entries: readonly string[]): string {
  if (rc !== EXIT_CONFLICT || entries.length === 0) return '';
  const shown = entries.slice(0, 5).join(', ');
  return ` conflicts=${shown}${entries.length > 5 ? ` (+${String(entries.length - 5)} more)` : ''}`;
}

export function writeConflicts(dir: string, entries: readonly string[]): void {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, CONFLICT_FILE), `${entries.join('\n')}\n`);
}

/** Read and clear the conflict note (a stale file must not leak into a later row). */
export function takeConflicts(dir: string): string[] {
  const p = join(dir, CONFLICT_FILE);
  try {
    const lines = readFileSync(p, 'utf8').split('\n').filter(Boolean);
    rmSync(p, { force: true });
    return lines;
  } catch {
    return [];
  }
}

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

/** One greppable line for a runner mq row: `merge:queue: reds: <name1>; <name2>` (all names, whitespace collapsed). */
export function repoRedLine(fresh: readonly string[]): string {
  return `merge:queue: reds: ${fresh.map((n) => n.replace(/\s+/g, ' ').trim()).join('; ')}`;
}
