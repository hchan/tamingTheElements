/** Direct-commit and queued-branch done checks for `pool:check` (isFilingSubject, directCommitDone, queuedDoneReason), split out of pool-check.ts. */

/** Filing commits (`Merge Merge follow-up filing ...`, subjects starting `File `) reuse the slug but ship nothing. */
export const isFilingSubject = (line: string): boolean => /^(?:[0-9a-f]{7,40}\s+)?(?:(?:Merge )+(?:follow-up filing|Ideas?:)|Ideas?: |File )/i.test(line.trim());

/** Runs git; the optional `input` is fed on stdin and `binary` reads stdout as latin1 (both used by `cat-file --batch`). */
export type Git = (args: string[], input?: string, binary?: boolean) => string;

/**
 * stdout cap for pool:check's git calls. 2026-12-18: 930 unmerged branches gave 535 distinct `ideas/done` trees, 83.7 MiB from
 * `cat-file --batch`, over the old 64 MiB cap, so every claim failed closed with `spawnSync git ENOBUFS` and no builder could launch.
 * The cap only bounds memory; output is as big as the trees are.
 */
export const POOL_GIT_MAX_BUFFER = 512 * 1024 * 1024;

/**
 * A plain (non-Merge) commit `... (<slug>)` on main with no open idea file on main: the fix landed by a direct commit, so the slug is done.
 * (doneReason only counts `Merge` subjects, which let a builder re-claim a slug whose fix commit was already on main.)
 */
export function directCommitDone(slug: string, git: Git, exists: (p: string) => boolean): string | undefined {
  if (exists(`ideas/brainstorm/${slug}.md`) || exists(`ideas/in-progress/${slug}.md`)) return undefined;
  const hit = git(['log', '--oneline', '-400', `--grep=${slug}`, 'main']).split('\n')
    .find((l) => l.trimEnd().endsWith(`(${slug})`) && !isFilingSubject(l) && !/^[0-9a-f]+\s+(?:Merge )?(?:File|Add idea|Close|Idea:?) /i.test(l));
  return hit ? `commit on main (shipped): ${hit}` : undefined;
}

/**
 * True when an idea file still lists open work: its LAST `## Progress` note contains `Open:`, or its `blocked-by` front-matter names an
 * idea that is still open (`isOpenIdea(dep)`: file in ideas/brainstorm or in-progress, i.e. not in ideas/done). Such an idea is never "done" by merge history.
 */
export function ideaHasOpenWork(text: string, isOpenIdea: (slug: string) => boolean): boolean {
  const notes = text.split(/^#{2,3} Progress\b/m);
  if (notes.length > 1 && /\bOpen:/.test(notes[notes.length - 1]!)) return true;
  const fm = /^---\n([\s\S]*?)\n---/.exec(text)?.[1] ?? '';
  const dep = /^blocked-by:\s*(.+)$/m.exec(fm)?.[1] ?? '';
  return (dep.match(/[a-z0-9][a-z0-9-]*/g) ?? []).some((d) => isOpenIdea(d));
}

/** A git call needed to build the queued-done index failed: "done on an unmerged branch" is UNKNOWN, which must never read as "not done". */
export class QueuedDoneUnknown extends Error {
  constructor(cause: unknown) {
    super(`queued-done index unknown: git failed (${cause instanceof Error ? cause.message.split('\n')[0] : String(cause)})`);
    this.name = 'QueuedDoneUnknown';
  }
}

/**
 * Slug -> first unmerged branch holding `ideas/done/<slug>.md`: ONE `git branch --no-merged` plus ONE `git ls-tree` per branch
 * (O(branches) subprocesses, not O(ideas x branches)). A vanished branch is skipped; a failed git call throws QueuedDoneUnknown (never an empty map). `own` is the caller's branch.
 */
export function queuedDoneIndex(own: string, git: Git): Map<string, string> {
  const out = new Map<string, string>();
  let branches: string[] = [];
  try { branches = git(['branch', '--no-merged', 'main', '--format=%(refname:short)']).split('\n').map((x) => x.trim()).filter((b) => b && b !== own); } catch (e) { throw new QueuedDoneUnknown(e); }
  if (branches.length === 0) return out;
  // ONE `cat-file --batch-check` resolves every branch's ideas/done tree id (a vanished branch answers `missing`); only trees that differ
  // from main's need an ls-tree (an ls-tree per branch took about 18 s of a --next run with hundreds of worktree branches).
  let ids: string[] = [];
  try { ids = git(['cat-file', '--batch-check', '--buffer'], `${branches.map((b) => `${b}:ideas/done`).join('\n')}\n`).split('\n'); } catch (e) { throw new QueuedDoneUnknown(e); }
  let mainTree = '';
  try { mainTree = git(['rev-parse', 'main:ideas/done']).trim(); } catch { /* no done dir on main: every branch tree is listed */ }
  const treeOf = new Map<string, string>(); // branch -> its distinct non-main tree id
  branches.forEach((b, i) => {
    const m = /^([0-9a-f]{40,64}) tree \d+$/.exec(ids[i] ?? '');
    const id = m?.[1];
    if (id && id !== mainTree) treeOf.set(b, id); // else vanished branch, no done dir, or identical to main
  });
  const distinct = [...new Set(treeOf.values())];
  if (distinct.length === 0) return out;
  // The distinct trees (272 in a measured run) are read in ONE `cat-file --batch` (raw bytes, read as latin1 so sizes stay in characters).
  let raw = '';
  try { raw = git(['cat-file', '--batch'], `${distinct.join('\n')}\n`, true); } catch (e) { throw new QueuedDoneUnknown(e); }
  const names = parseTrees(raw, distinct);
  for (const [b, t] of treeOf) for (const s of names.get(t) ?? []) if (!out.has(s)) out.set(s, b);
  return out;
}

/** Parses `cat-file --batch` output (latin1) for tree ids: slugs of the `<name>.md` entries per tree id. */
export function parseTrees(raw: string, ids: readonly string[]): Map<string, string[]> {
  const res = new Map<string, string[]>();
  let pos = 0;
  for (const id of ids) {
    const nl = raw.indexOf('\n', pos);
    if (nl < 0) break;
    const m = /^[0-9a-f]+ (\w+) (\d+)$/.exec(raw.slice(pos, nl));
    if (!m) { pos = nl + 1; continue; } // `<id> missing`
    const size = Number(m[2]);
    const body = raw.slice(nl + 1, nl + 1 + size);
    pos = nl + 1 + size + 1;
    if (m[1] !== 'tree') continue;
    const hashLen = id.length / 2;
    const slugs: string[] = [];
    let i = 0;
    while (i < body.length) {
      const sp = body.indexOf(' ', i);
      const nul = body.indexOf('\0', sp);
      if (sp < 0 || nul < 0) break;
      const mm = /^(.+)\.md$/.exec(body.slice(sp + 1, nul));
      if (mm?.[1]) slugs.push(mm[1]);
      i = nul + 1 + hashLen;
    }
    res.set(id, slugs);
  }
  return res;
}

const gitOk = (git: Git, args: string[]): string | undefined => { try { return git(args); } catch { return undefined; } };

/** The idea file on main from ideas/brainstorm, else ideas/in-progress, in one `cat-file --batch` call (latin1; undefined when neither exists or git fails). */
function openIdeaText(slug: string, git: Git): string | undefined {
  let raw: string;
  try { raw = git(['cat-file', '--batch'], `main:ideas/brainstorm/${slug}.md\nmain:ideas/in-progress/${slug}.md\n`, true); } catch { return undefined; }
  let pos = 0;
  for (let i = 0; i < 2; i += 1) {
    const nl = raw.indexOf('\n', pos);
    if (nl < 0) return undefined;
    const m = /^[0-9a-f]+ blob (\d+)$/.exec(raw.slice(pos, nl));
    if (m) return raw.slice(nl + 1, nl + 1 + Number(m[1]));
    pos = nl + 1; // `<spec> missing`
  }
  return undefined;
}

/**
 * A "done on unmerged branch" hit is false when the idea file on main is still open in ideas/brainstorm or ideas/in-progress and either it lists open work
 * (ideaHasOpenWork) or the branch is a bulk rename/status sweep (changes only ideas/ and docs/ and touches other ideas' files; a branch adding real work, or one idea's own move, still counts).
 */
export function branchIsFalseDone(slug: string, branch: string, git: Git): boolean {
  // ONE `show` first: the duplicate and stale checks (about 3 git calls per hit) only matter while the idea is still open on main, so a hit on an idea not in brainstorm costs 1 call.
  // ONE `cat-file --batch` reads brainstorm and in-progress together (an idea open only in in-progress still gets the checks, at no extra git call).
  const text = openIdeaText(slug, git);
  if (text === undefined) return false;
  if (branchDuplicatesMain(branch, git) || branchDoneIsStale(slug, branch, git)) return true;
  const isOpen = (d: string): boolean => gitOk(git, ['cat-file', '-e', `main:ideas/brainstorm/${d}.md`]) !== undefined || gitOk(git, ['cat-file', '-e', `main:ideas/in-progress/${d}.md`]) !== undefined;
  if (ideaHasOpenWork(text, isOpen)) return true;
  const files = gitOk(git, ['diff', '--name-only', `main...${branch}`]);
  if (files === undefined) return false;
  const all = files.split('\n').filter(Boolean);
  // Bulk sweep signature: only ideas/docs paths and idea files of OTHER slugs (a builder finishing one idea touches only its own).
  const others = all.filter((f) => f.startsWith('ideas/') && !f.endsWith(`/${slug}.md`));
  if (others.length >= BULK_SWEEP_IDEA_FILES) return true; // a bulk sweep may also touch CHANGELOG, tests or json
  return all.every((f) => /^(ideas|docs)\//.test(f)) && others.length > 0;
}

/** A branch touching this many OTHER idea files is a bulk sweep, whatever else it changes. */
const BULK_SWEEP_IDEA_FILES = 10;

/**
 * (a) The work already landed on main under another sha: every branch-only commit either has a patch-id twin on main (`git cherry` marks it `-`)
 * or its exact subject exists on main (recent window first, then a whole-history `--grep`; the window alone missed a twin 13k commits back).
 */
export function branchDuplicatesMain(branch: string, git: Git): boolean {
  const mine = gitOk(git, ['log', '--format=%s', `main..${branch}`])?.split('\n').filter(Boolean);
  if (!mine || mine.length === 0) return false;
  const cherry = gitOk(git, ['cherry', 'main', branch])?.split('\n').filter(Boolean);
  if (cherry && cherry.length > 0 && cherry.every((l) => l.startsWith('-'))) return true;
  const onMain = new Set(gitOk(git, ['log', '--format=%s', '-3000', 'main'])?.split('\n'));
  return mine.every((m) => onMain.has(m) || (gitOk(git, ['log', '--format=%s', '--fixed-strings', `--grep=${m}`, 'main'])?.split('\n').includes(m) ?? false));
}

/** Reopened idea: the branch inherited `ideas/done/<slug>.md` from its merge-base, but main no longer has it (the idea is open on main again), so the branch's done file is stale. */
export function branchDoneIsStale(slug: string, branch: string, git: Git): boolean {
  const base = gitOk(git, ['merge-base', 'main', branch])?.trim();
  if (!base) return false;
  const inherited = gitOk(git, ['cat-file', '-e', `${base}:ideas/done/${slug}.md`]) !== undefined;
  const onMain = gitOk(git, ['cat-file', '-e', `main:ideas/done/${slug}.md`]) !== undefined;
  const reopened = ['brainstorm', 'in-progress'].some((d) => gitOk(git, ['cat-file', '-e', `main:ideas/${d}/${slug}.md`]) !== undefined);
  return inherited && !onMain && reopened;
}

/**
 * Slug -> first unmerged `worktree-agent-*` branch with a non-merge, non-filing commit whose subject ends `(<slug>)`: a builder that
 * committed the work but did not move the idea to ideas/done (so queuedDoneIndex cannot see it). ONE `git log --source` call.
 */
export function builtOnBranchIndex(own: string, git: Git): Map<string, string> {
  const out = new Map<string, string>();
  let raw = '';
  try { raw = git(['log', '--branches=worktree-agent-*', '--not', 'main', '--no-merges', '--source', '--format=%S%x00%s']); } catch { return out; }
  for (const line of raw.split('\n')) {
    const [b, subj] = line.split('\0');
    const slug = subj ? /\(([a-z0-9][a-z0-9-]*)\)$/.exec(subj.trimEnd())?.[1] : undefined;
    if (!b || !slug || b === own || isFilingSubject(subj ?? '') || out.has(slug)) continue;
    out.set(slug, b);
  }
  return out;
}

/** Lazy, cached form for loops over many slugs (`--next`): the branch indexes are built on the first call only. */
export function queuedDoneChecker(own: string, git: Git, warn: (msg: string) => void = (m) => { process.stderr.write(`${m}\n`); }, failClosed = false): (slug: string) => string | undefined {
  let idx: Map<string, string> | undefined;
  let built: Map<string, string> | undefined;
  let unknown = false;
  return (slug) => {
    if (!idx) {
      try { idx = queuedDoneIndex(own, git); } catch (e) {
        if (!(e instanceof QueuedDoneUnknown)) throw e;
        // Launch decisions (failClosed) treat UNKNOWN as done (refuse); read-only display stays fail-open.
        warn(`pool:check: UNKNOWN whether "${slug}" is done on an unmerged branch (${e.message}); ${failClosed ? 'treating as done (fail-closed), retry when git works' : 'treating as not done, verify by hand'}`);
        idx = new Map(); // answered once per checker; the warning above is the visible signal
        unknown = true;
      }
    }
    if (unknown && failClosed) return 'done-state UNKNOWN (git failed); refusing to launch';
    const b = idx.get(slug);
    if (b && !branchIsFalseDone(slug, b, git)) return `done on unmerged branch ${b} (awaiting merge)`;
    built ??= builtOnBranchIndex(own, git);
    const c = built.get(slug);
    return c && !branchDuplicatesMain(c, git) ? `built on unmerged branch ${c} (idea not moved)` : undefined;
  };
}

/**
 * The done file is committed on another unmerged branch (a builder finished, merge:queue has not landed it on main yet): the slug is taken.
 * `own` is the caller's branch, whose own done file is not "another builder's".
 */
export function queuedDoneReason(slug: string, own: string, git: Git): string | undefined {
  return queuedDoneChecker(own, git)(slug);
}
