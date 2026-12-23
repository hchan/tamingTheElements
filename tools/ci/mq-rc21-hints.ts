/**
 * Fix hints for an rc=21 (EXIT_NEW_REPO_RED) revert, printed by the runner as `mq-hint:` lines after the `mq:` line.
 * `rc21Hints` is pure: new red test names + the branch's name-status diff + grep facts in, one-line hints out. Known patterns:
 * an idea moved to ideas/done without `added: YYYY-MM-DD` (ideas-done-added, idea-lint) and an idea moved to done while
 * tests/e2e specs still cite ideas/in-progress/<slug>.md (e2e-idea-paths). Unknown reds give no hint. `gatherRc21Facts` does
 * the git reads. It never edits; the heal is healRc21 in mq-auto-merge-main.ts.
 * Tested by tests/repo/mq-rc21-hints.test.ts.
 */
import { spawnSync } from 'node:child_process';

export interface Rc21Facts {
  /** `git diff --name-status` lines of the branch (`A\tpath`, `R100\told\tnew`, ...). */
  nameStatus: string;
  /** Done ideas the branch adds or moves in that lack an `added: YYYY-MM-DD` line (repo-relative paths). */
  doneWithoutAdded: readonly string[];
  /** `git grep` hits: a tests/e2e file citing an ideas/in-progress|brainstorm path. */
  citations: readonly { file: string; cited: string }[];
}

const DONE = /^ideas\/done\/([\w.-]+)\.md$/;

/** Paths the branch adds, or renames into, under ideas/done. */
export function movedToDone(nameStatus: string): { path: string; slug: string }[] {
  const out: { path: string; slug: string }[] = [];
  for (const line of nameStatus.split('\n')) {
    const [st, a, b] = line.split('\t');
    if (!st || !a) continue;
    const isMove = st.startsWith('R') || st.startsWith('C');
    const path = isMove ? b : a;
    const m = path ? DONE.exec(path) : null;
    if (path && m?.[1] && (st === 'A' || isMove)) out.push({ path, slug: m[1] });
  }
  return out;
}

export function rc21Hints(reds: readonly string[], facts: Rc21Facts): string[] {
  const hints: string[] = [];
  const has = (re: RegExp): boolean => reds.some((r) => re.test(r));
  if (has(/ideas-done-added|idea-lint|ideas-added-date/)) {
    for (const f of facts.doneWithoutAdded) hints.push(`${f}: add an \`added: YYYY-MM-DD\` front-matter line (ideas-done-added / idea-lint)`);
  }
  if (has(/e2e-idea-paths/)) {
    const moved = new Map(movedToDone(facts.nameStatus).map((m) => [m.slug, m.path]));
    for (const c of facts.citations) {
      const slug = /\/([\w.-]+)\.md$/.exec(c.cited)?.[1];
      const to = slug ? moved.get(slug) : undefined;
      if (to) hints.push(`${c.file} cites ${c.cited}: change it to ${to} (e2e-idea-paths)`);
    }
  }
  return hints;
}

export interface Rc21Fixes {
  /** Done ideas that need an `added:` front-matter line. */
  addedTo: string[];
  /** Citation rewrites in tests/e2e. */
  rewrites: { file: string; from: string; to: string }[];
}

/** The structured twin of `rc21Hints`: the edits the two known fixes need (empty for any other red). */
export function rc21Fixes(reds: readonly string[], facts: Rc21Facts): Rc21Fixes {
  const fixes: Rc21Fixes = { addedTo: [], rewrites: [] };
  const has = (re: RegExp): boolean => reds.some((r) => re.test(r));
  if (has(/ideas-done-added|idea-lint|ideas-added-date/)) fixes.addedTo.push(...facts.doneWithoutAdded);
  if (has(/e2e-idea-paths/)) {
    const moved = new Map(movedToDone(facts.nameStatus).map((m) => [m.slug, m.path]));
    for (const c of facts.citations) {
      const slug = /\/([\w.-]+)\.md$/.exec(c.cited)?.[1];
      const to = slug ? moved.get(slug) : undefined;
      if (to) fixes.rewrites.push({ file: c.file, from: c.cited, to });
    }
  }
  return fixes;
}

function git(args: string[], cwd: string): string {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 1 << 26, timeout: 60_000 });
  return r.status === 0 ? r.stdout : '';
}

/** Collects the facts for `branch` against `base` in `cwd` (the runner's main checkout). Read-only. */
export function gatherRc21Facts(cwd: string, base: string, branch: string): Rc21Facts {
  const nameStatus = git(['diff', '--name-status', '--find-renames', `${base}...${branch}`], cwd);
  const doneWithoutAdded = movedToDone(nameStatus)
    .filter((m) => !/^added: \d{4}-\d{2}-\d{2}$/m.test(git(['show', `${branch}:${m.path}`], cwd)))
    .map((m) => m.path);
  const citations: { file: string; cited: string }[] = [];
  const hits = git(['grep', '-nEo', 'ideas/(brainstorm|in-progress)/[A-Za-z0-9_.-]+\\.md', branch, '--', 'tests/e2e'], cwd);
  for (const l of hits.split('\n')) {
    const m = /^[^:]+:([^:]+):\d+:(.+)$/.exec(l);
    if (m?.[1] && m[2]) citations.push({ file: m[1], cited: m[2] });
  }
  return { nameStatus, doneWithoutAdded, citations };
}
