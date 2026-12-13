// Read-only scan: lists open worktree-* branches (ahead of main) that share an idea slug, so the coordinator can drop duplicate
// builders early (idea open-branch-duplicate-slug-scan). Pure `duplicateSlugGroups` plus a thin git CLI; exit 1 when any group.
// A branch owns only the trailing `(slug)` of its TIP subject and the ideas/**/<slug>.md files it adds or moves since its merge base.
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export interface OpenBranch {
  branch: string;
  /** Subject of the branch tip commit only. */
  tipSubject: string;
  /** ideas/ files the branch adds or moves relative to its merge base with main. */
  ideaPaths: string[];
  /** Other listed branches whose history contains this branch's tip (a pure stack: this branch is skipped). */
  coveredBy?: string[];
}
export interface DuplicateGroup { slug: string; branches: string[] }

const SUBJECT_SLUG = /\(([a-z0-9][a-z0-9-]*)\)\s*$/i;
const IDEA_PATH = /^ideas\/(?:[^/]+\/)+([^/]+)\.md$/;

/** Slugs one branch owns: tip-subject `(slug)` when `knownSlugs` has it, plus each added/moved ideas file basename. */
export function branchSlugs(b: OpenBranch, knownSlugs: ReadonlySet<string>): string[] {
  const out = new Set<string>();
  const m = SUBJECT_SLUG.exec(b.tipSubject.trim());
  if (m?.[1] && knownSlugs.has(m[1])) out.add(m[1]);
  for (const p of b.ideaPaths) {
    const im = IDEA_PATH.exec(p);
    if (im?.[1] && im[1] !== 'README') out.add(im[1]);
  }
  return [...out];
}

/** Pure: slugs owned by two or more distinct non-stacked branches, sorted by slug, branches sorted. */
export function duplicateSlugGroups(branches: OpenBranch[], knownSlugs: ReadonlySet<string> = new Set()): DuplicateGroup[] {
  const by = new Map<string, Set<string>>();
  for (const b of branches) {
    if (b.coveredBy && b.coveredBy.length > 0) continue;
    for (const s of branchSlugs(b, knownSlugs)) {
      const set = by.get(s) ?? new Set<string>();
      set.add(b.branch);
      by.set(s, set);
    }
  }
  return [...by.entries()]
    .filter(([, set]) => set.size > 1)
    .map(([slug, set]) => ({ slug, branches: [...set].sort() }))
    .sort((a, b) => a.slug.localeCompare(b.slug));
}

export const formatGroup = (g: DuplicateGroup): string => `duplicate slug ${g.slug}: ${g.branches.join(', ')}`;

export type GitRunner = (args: string[]) => string;

function defaultGit(args: string[]): string {
  const r = spawnSync('git', args, { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} failed`);
  return r.stdout;
}

const lines = (s: string): string[] => s.split('\n').filter(Boolean);
const baseName = (p: string): string => p.replace(/^.*\//, '').replace(/\.md$/, '');

/** Gathers worktree-* branches ahead of main, plus the slugs of every ideas file on main. */
export function collectOpenBranches(git: GitRunner = defaultGit): { branches: OpenBranch[]; mainSlugs: Set<string> } {
  const refs = lines(git(['for-each-ref', '--format=%(refname)', 'refs/heads/worktree-*']));
  const open: { name: string; ref: string; tip: string }[] = [];
  for (const ref of refs) {
    if (Number(git(['rev-list', '--count', `main..${ref}`]).trim()) === 0) continue;
    open.push({ name: ref.replace('refs/heads/', ''), ref, tip: git(['rev-parse', ref]).trim() });
  }
  const branches = open.map((o): OpenBranch => {
    const base = git(['merge-base', 'main', o.ref]).trim();
    const containing = new Set(lines(git(['for-each-ref', '--contains', o.tip, '--format=%(refname)', 'refs/heads/worktree-*'])));
    const covered = open.filter((x) => x !== o && x.tip !== o.tip && containing.has(x.ref));
    return {
      branch: o.name,
      tipSubject: git(['log', '-1', '--format=%s', o.ref]).trim(),
      ideaPaths: lines(git(['diff', '--name-only', '--diff-filter=AR', base, o.ref, '--', 'ideas'])),
      coveredBy: covered.map((x) => x.name),
    };
  });
  const mainSlugs = new Set(lines(git(['ls-tree', '-r', '--name-only', 'main', '--', 'ideas'])).filter((p) => p.endsWith('.md')).map(baseName));
  return { branches, mainSlugs };
}

export function parseArgs(argv: string[]): { ok: true } | { ok: false; bad: string } {
  return argv.length === 0 ? { ok: true } : { ok: false, bad: argv[0] ?? '' };
}

/** CLI body with injectable git runner and output sinks. Exit 0 clean, 1 duplicates, 2 bad arg, 3 git failure. */
export function runCli(argv: string[], run: GitRunner, out: (s: string) => void, err: (s: string) => void): number {
  const a = parseArgs(argv);
  if (!a.ok) {
    err(`open-branch-duplicate-slugs: unknown argument ${a.bad}; usage: open-branch-duplicate-slugs (takes no arguments)`);
    return 2;
  }
  try {
    const { branches, mainSlugs } = collectOpenBranches(run);
    const known = new Set(mainSlugs);
    for (const b of branches) for (const p of b.ideaPaths) known.add(baseName(p));
    const groups = duplicateSlugGroups(branches, known);
    for (const g of groups) out(formatGroup(g));
    return groups.length > 0 ? 1 : 0;
  } catch (e) {
    err(`open-branch-duplicate-slugs: ${e instanceof Error ? e.message : String(e)}`);
    return 3;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exit(runCli(process.argv.slice(2), defaultGit, (s) => console.log(s), (s) => console.error(s)));
}
