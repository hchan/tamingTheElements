/**
 * Warn-only note of `merge:queue` (never refuses, never changes an exit code): a branch whose own diff ADDS `ideas/brainstorm/<slug>.md`,
 * whose subject ends `(<slug>)` for that same slug and which also changes non-ideas files ships its work with the idea still open.
 * Pure `ideaShipsWithWorkNote` plus a thin git reader `ideaShipsNoteInRepo`; unit-tested in tests/repo/merge-queue-idea-note.test.ts.
 */
import { spawnSync } from 'node:child_process';

const BRAINSTORM = 'ideas/brainstorm/';

export function ideaShipsWithWorkNote(subject: string, added: readonly string[], changed: readonly string[]): string | undefined {
  const slug = /\(([a-z0-9][a-z0-9-]*)\)\s*$/.exec(subject.trim())?.[1];
  if (!slug || !added.includes(`${BRAINSTORM}${slug}.md`)) return undefined;
  if (!changed.some((f) => !f.startsWith('ideas/'))) return undefined;
  return `merge:queue: note: ${BRAINSTORM}${slug}.md ships with its work; move it to ideas/done`;
}

export function ideaShipsNoteInRepo(cwd: string, pre: string, branch: string): string | undefined {
  const git = (args: string[]): string => spawnSync('git', args, { cwd, encoding: 'utf8', timeout: 60_000, maxBuffer: 1 << 28 }).stdout ?? '';
  const base = git(['merge-base', pre, branch]).trim();
  const list = (extra: string[]): string[] => git(['diff', '--name-only', '--no-renames', ...extra, base, branch]).split('\n').filter(Boolean);
  return ideaShipsWithWorkNote(git(['log', '-1', '--format=%s', branch]), list(['--diff-filter=A']), list([]));
}
