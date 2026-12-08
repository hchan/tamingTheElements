/**
 * Builders that look finished but have nothing mergeable: a dirty worktree (uncommitted work) or a
 * branch 0 commits ahead of main. Pure core; git is injected so tests use fake worktrees.
 */
export interface BuilderWt { path: string; branch: string }
export interface WtGit {
  dirtyCount(path: string): number;
  aheadOfMain(path: string): number;
}
export interface StalledBuilder { path: string; branch: string; reason: string }

/** Parse `git worktree list --porcelain`, keeping builder worktrees (under .claude/worktrees/) on a branch. */
export function parseBuilderWorktrees(porcelain: string): BuilderWt[] {
  const out: BuilderWt[] = [];
  for (const block of porcelain.split(/\n\s*\n/)) {
    let path = '';
    let branch = '';
    for (const line of block.split('\n')) {
      if (line.startsWith('worktree ')) path = line.slice(9).trim();
      else if (line.startsWith('branch ')) branch = line.slice(7).trim().replace(/^refs\/heads\//, '');
    }
    if (path.includes('/.claude/worktrees/') && branch !== '') out.push({ path, branch });
  }
  return out;
}

export function stalledBuilders(wts: readonly BuilderWt[], git: WtGit): StalledBuilder[] {
  const out: StalledBuilder[] = [];
  for (const w of wts) {
    const dirty = git.dirtyCount(w.path);
    if (dirty > 0) out.push({ ...w, reason: `${String(dirty)} uncommitted file(s)` });
    else if (git.aheadOfMain(w.path) === 0) out.push({ ...w, reason: '0 commits ahead of main' });
  }
  return out;
}

export function formatStalled(rows: readonly StalledBuilder[]): string {
  return rows.length === 0 ? '(none)' : rows.map((r) => `${r.branch}  ${r.reason}  ${r.path}`).join('\n');
}
