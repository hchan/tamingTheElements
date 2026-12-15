/** Pure ideas/ helpers of the merge queue (split from merge-queue-pure.ts, which re-exports them): idea-file union, conflict markers, ideas-only rebase. */

export const isIdeasOnly = (files: readonly string[]): boolean => files.length > 0 && files.every((f) => f.startsWith('ideas/'));

const FOLDER_STATUS: Record<string, string[]> = { brainstorm: ['idea', 'planned'], 'in-progress': ['in-progress'], done: ['done'], epics: ['epic'] };
const splitFm = (t: string): { fm: string[]; body: string[] } => {
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(t);
  return m ? { fm: (m[1] as string).split('\n'), body: (m[2] as string).split('\n') } : { fm: [], body: t.split('\n') };
};

/** Line with markdown link targets blanked, so a repointed link compares equal. */
const looseKey = (l: string): string => l.trim().replace(/\]\([^)]*\)/g, '](#)');
/** Text before the first markdown link (only when long enough to identify the line); undefined for a line without one. */
const linkPrefix = (l: string): string | undefined => {
  const i = l.indexOf('[');
  const p = i > 0 && /\]\([^)]*\)/.test(l) ? l.slice(0, i).trim() : '';
  return p.length >= 20 ? p : undefined;
};

/**
 * Union of two sides of a conflicted ideas/ file: our front matter (plus keys only theirs has), `status:` forced to match the
 * destination folder, our body followed by every non-blank line of theirs that ours lacks. `path` is e.g. `ideas/done/x.md`.
 */
export function mergeIdeaSides(path: string, ours: string, theirs: string): string {
  const o = splitFm(ours);
  const t = splitFm(theirs);
  const allowed = FOLDER_STATUS[path.split('/')[1] ?? ''];
  const key = (l: string): string => l.split(':')[0] as string;
  const fm = [...o.fm];
  for (const l of t.fm) if (!fm.some((x) => key(x) === key(l))) fm.push(l);
  if (allowed && fm.length) {
    const i = fm.findIndex((l) => l.startsWith('status:'));
    const cur = /^status: (\S+)$/.exec(fm[i] ?? '')?.[1] ?? '';
    const want = allowed.includes(cur) ? cur : (allowed[0] as string);
    if (i >= 0) fm[i] = `status: ${want}`;
    else fm.unshift(`status: ${want}`);
  }
  const have = new Set(o.body.map((l) => l.trim()));
  const haveLoose = new Set(o.body.map((l) => looseKey(l)));
  const havePrefix = new Set(o.body.map((l) => linkPrefix(l)).filter((p): p is string => p !== undefined));
  const extra = t.body.filter((l) => {
    const s = l.trim();
    if (!s || have.has(s) || haveLoose.has(looseKey(l))) return false;
    const p = linkPrefix(l);
    return p === undefined || !havePrefix.has(p);
  });
  const body = [...o.body];
  while (body.length && body[body.length - 1] === '') body.pop();
  const text = [...body, ...extra].join('\n') + '\n';
  return fm.length ? `---\n${fm.join('\n')}\n---\n${text}` : text;
}

/** `git grep -E` pattern for conflict markers, including the diff3 `|||||||` base separator. */
export const CONFLICT_MARKER_GREP = '^(<{7,}|>{7,}|\\|{7,}) ';

/** True when text has a conflict-marker line (`<<<<<<< `, `>>>>>>> ` or the diff3 `||||||| ` separator). */
export const hasConflictMarkers = (text: string): boolean => /^(<{7,}|>{7,}|\|{7,})( |$)/m.test(text);

export interface RebaseIdeasDeps {
  /** Conflicted paths of the rebase step in progress. */
  unmerged: () => string[];
  /** Index stage text (2 = main side, 3 = branch commit) of a conflicted path; undefined when that side deleted it. */
  stage: (n: 2 | 3, file: string) => string | undefined;
  /** Writes the resolved file and stages it. */
  write: (file: string, text: string) => void;
  /** `git rebase --continue`; true when the rebase is finished, false when it stopped again (more conflicts). */
  next: () => boolean;
  /** Where the side that deleted `file` (2 = main, 3 = branch) now has the same idea (same basename elsewhere under ideas/); undefined for a true delete. */
  moved?: (side: 2 | 3, file: string) => { path: string; text: string } | undefined;
  /** Removes the old path from the index and worktree. */
  remove?: (file: string) => void;
}

/**
 * Drives a stopped rebase to its end while every conflict is ideas/-only and both sides have the file (bodies unioned, the
 * branch's front matter kept). Returns false on the first other conflict (the caller aborts the rebase).
 */
export function resolveIdeasRebase(deps: RebaseIdeasDeps, maxSteps = 50): boolean {
  for (let i = 0; i < maxSteps; i++) {
    const files = deps.unmerged();
    if (!isIdeasOnly(files)) return false;
    const sides = files.map((f) => ({ f, main: deps.stage(2, f), branch: deps.stage(3, f) }));
    // One-sided delete/move: follow the move and apply the other side's edit at the new path.
    const unions: { f: string; old?: string; text: string }[] = [];
    for (const s of sides) {
      if (s.main !== undefined && s.branch !== undefined) {
        unions.push({ f: s.f, text: mergeIdeaSides(s.f, s.branch, s.main) });
        continue;
      }
      if (s.main === undefined && s.branch === undefined) return false;
      const deletedBy = s.main === undefined ? 2 : 3;
      const mv = deps.moved?.(deletedBy, s.f);
      if (!mv || !isIdeasOnly([mv.path])) return false;
      const edited = (deletedBy === 2 ? s.branch : s.main) as string;
      unions.push({ f: mv.path, old: s.f, text: deletedBy === 2 ? mergeIdeaSides(mv.path, edited, mv.text) : mergeIdeaSides(mv.path, mv.text, edited) });
    }
    if (unions.some((u) => hasConflictMarkers(u.text))) return false;
    for (const u of unions) {
      if (u.old !== undefined) deps.remove?.(u.old);
      deps.write(u.f, u.text);
    }
    if (deps.next()) return true;
  }
  return false;
}

const OPEN_IDEA_RE = /^ideas\/(?:brainstorm|in-progress)\/([^/]+)\.md$/;

/**
 * Refusal text when `added` files include an open idea (ideas/brainstorm|in-progress/<slug>.md) whose slug is already in
 * ideas/done (`doneExists(slug)`: on main or added by the same branch); else undefined.
 */
export function doneTwinMessage(branch: string, added: readonly string[], doneExists: (slug: string) => boolean): string | undefined {
  const slugs = added.map((f) => OPEN_IDEA_RE.exec(f)?.[1]).filter((s): s is string => s !== undefined && doneExists(s));
  if (!slugs.length) return undefined;
  return `${branch} adds idea file(s) whose slug is already in ideas/done: ${[...new Set(slugs)].sort().join(', ')}; refusing. Delete the brainstorm/in-progress stub (or pick a new slug) and requeue.`;
}
/**
 * Refusal text when the merge subject's WP id (the last `(<slug>)`) names a slug whose idea file is still in ideas/brainstorm on the
 * branch tip (`brainstormOnTip(slug)`), i.e. the work is merged but the idea was never moved to done; else undefined.
 */
export function ideaNotMovedMessage(subject: string, brainstormOnTip: (slug: string) => boolean): string | undefined {
  const slug = /\(([a-z0-9][a-z0-9-]*)\)\s*$/.exec(subject.trim())?.[1];
  if (!slug || !brainstormOnTip(slug)) return undefined;
  return `merge:queue: subject names WP ${slug} but ideas/brainstorm/${slug}.md is still on the branch; refusing. Fix: pnpm idea:move ${slug} done (commit it on the branch) and requeue.`;
}
