/** Pure link repoint for ideas that a branch moved between ideas/ folders (merge:queue runs it after the merge so the ideas/links test stays green). */
import { writeFileSync } from 'node:fs';
import { IDEA_SCAN_FOLDERS, loadIdeaFiles, rewriteLinks } from './idea-move';

export interface IdeaMove { from: string; to: string }

const IDEA_PATH_RE = new RegExp(`^ideas/(${IDEA_SCAN_FOLDERS.join('|')})/([^/]+\\.md)$`);

/** Folder moves of one idea file (`ideas/<a>/x.md` renamed to `ideas/<b>/x.md`) from `git diff -M --name-status` lines; keys are `folder/name.md`. */
export function ideaMovesFromNameStatus(lines: readonly string[]): IdeaMove[] {
  const out: IdeaMove[] = [];
  for (const l of lines) {
    const [st, a, b] = l.split('\t');
    if (!st?.startsWith('R') || !a || !b) continue;
    const f = IDEA_PATH_RE.exec(a);
    const t = IDEA_PATH_RE.exec(b);
    if (f && t && f[2] === t[2] && f[1] !== t[1]) out.push({ from: `${f[1]}/${f[2]}`, to: `${t[1]}/${t[2]}` });
  }
  return out;
}

/**
 * `files` is every ideas md after the merge (keyed `folder/name.md`, moved files already under their new key). Returns only the
 * files whose text changed: links to a moved idea (and links out of it, written relative to its old folder) point at the new place.
 */
export function repointMovedIdeaLinks(files: Record<string, string>, moves: readonly IdeaMove[]): Record<string, string> {
  const fromOf = new Map(moves.map((m) => [m.to, m.from]));
  const toOf = new Map(moves.map((m) => [m.from, m.to]));
  const moved = (p: string): string | null => toOf.get(p) ?? (files[p] !== undefined ? p : null);
  const changed: Record<string, string> = {};
  for (const [k, text] of Object.entries(files)) {
    const t = rewriteLinks(text, fromOf.get(k) ?? k, k, moved);
    if (t !== text) changed[k] = t;
  }
  return changed;
}

/** Repoints ideas/ links to ideas the branch moved between folders, amending the merge commit (nothing else is touched). */
export function repointMovedIdeasInRepo(pre: string, git: (a: string[]) => string): void {
  if (git(['rev-parse', 'HEAD']).trim() === pre) return;
  const moves = ideaMovesFromNameStatus(git(['diff', '-M', '--name-status', '--diff-filter=R', pre, 'HEAD', '--', 'ideas/']).split('\n').filter(Boolean));
  if (!moves.length) return;
  const upd = repointMovedIdeaLinks(loadIdeaFiles('ideas'), moves);
  const names = Object.keys(upd);
  if (!names.length) return;
  for (const k of names) {
    writeFileSync(`ideas/${k}`, upd[k] as string);
    git(['add', `ideas/${k}`]);
  }
  git(['commit', '--amend', '--no-edit']);
  console.log(`merge:queue: repointed idea links to moved ideas in ${names.join(', ')}`);
}
