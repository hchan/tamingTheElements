/**
 * `pnpm idea:move <slug> <folder>`: move ideas/<from>/<slug>.md to ideas/<folder>/ with `git mv`, set `status:` (done for
 * ideas/done) and repoint relative markdown links to it, and from it to its former siblings, in ideas star-star md files.
 * The planning core is pure (a map of `folder/name.md` to text); the fs/git wrapper is below.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, posix } from 'node:path';
import { localDate } from './local-date';
import { loadKnownRed, openKnownRedLinking, type KnownRedEntry } from './known-red';

export const IDEA_FOLDERS = ['brainstorm', 'in-progress', 'done'] as const;
/** Folders whose files get their links repointed (epics link to ideas but are never move targets). */
export const IDEA_SCAN_FOLDERS = [...IDEA_FOLDERS, 'epics'] as const;
const STATUS: Record<string, string> = { brainstorm: 'idea', 'in-progress': 'in-progress', done: 'done' };

/** An idea with a bullet `- OPEN slice...` is part-done (ideas/README.md); tests/repo/done-ideas-no-open-slice.test.ts guards ideas/done with the same pattern. */
export const OPEN_SLICE = /^\s*[-*]\s*OPEN slice\b/;

/** First OPEN-slice bullet as `{ line (1-based), text }`, or null. */
export function findOpenSlice(text: string): { line: number; text: string } | null {
  const lines = text.split('\n');
  const i = lines.findIndex((l) => OPEN_SLICE.test(l));
  return i < 0 ? null : { line: i + 1, text: (lines[i] ?? '').trim() };
}

export interface MovePlan { from: string; to: string; files: Record<string, string> }

/** Read every ideas md (scan folders) keyed `folder/name.md`. */
export function loadIdeaFiles(ideas: string): Record<string, string> {
  const files: Record<string, string> = {};
  for (const d of IDEA_SCAN_FOLDERS) {
    if (!existsSync(join(ideas, d))) continue;
    for (const n of readdirSync(join(ideas, d)).filter((x) => x.endsWith('.md'))) files[`${d}/${n}`] = readFileSync(join(ideas, d, n), 'utf8');
  }
  return files;
}

/** Repoint bare `./x.md` / `../dir/x.md` path references (front matter `parent:`, "Parent: ../x.md" prose) that are not inside a markdown link. */
function rewriteBare(seg: string, oldPath: string, newPath: string, moved: (p: string) => string | null): string {
  return seg.replace(/(?<![\w/.(\]-])(\.\.?\/[A-Za-z0-9._/-]*?\.md)(?![A-Za-z0-9_-])/g, (all, path: string) => {
    const target = moved(posix.normalize(posix.join(posix.dirname(oldPath), path)));
    if (target === null || posix.normalize(posix.join(posix.dirname(newPath), path)) === target) return all;
    const rel = posix.relative(posix.dirname(newPath), target);
    return path.startsWith('./') && !rel.startsWith('.') ? `./${rel}` : rel;
  });
}

/** Rewrite relative links of one file (outside code fences and inline code). `moved` maps an old target path to its new path, or null. */
export function rewriteLinks(text: string, oldPath: string, newPath: string, moved: (p: string) => string | null): string {
  let fenced = false;
  return text.split('\n').map((line) => {
    if (/^\s*(```|~~~)/.test(line)) { fenced = !fenced; return line; }
    if (fenced) return line;
    return line.split(/(`[^`]*`)/).map((seg, i) => i % 2 === 1 ? seg : rewriteBare(seg.replace(
      /\]\(([^)\s]+)((?:\s+"[^"]*")?)\)/g,
      (all, href: string, title: string) => {
        if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('#') || href.startsWith('/')) return all;
        const m = /^([^#?]*)(.*)$/.exec(href);
        const path = m?.[1] ?? '';
        if (path === '') return all;
        const old = posix.normalize(posix.join(posix.dirname(oldPath), path));
        const target = moved(old);
        if (target === null) return all;
        // leave links that already resolve to the right file (no style normalising)
        if (posix.normalize(posix.join(posix.dirname(newPath), path)) === target) return all;
        const rel = posix.relative(posix.dirname(newPath), target);
        return `](${rel}${m?.[2] ?? ''}${title})`;
      }), oldPath, newPath, moved)).join('');
  }).join('\n');
}

/** Set `status:` in the front matter; add a minimal block (status, added, sim, size, priority) when there is none, so ideas-queue.test.ts passes. */
export function withStatus(text: string, status: string, today = localDate()): string {
  const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!fm) return `---\nstatus: ${status}\nadded: ${today}\nsim: no\nsize: S\npriority: low\n---\n\n${text}`;
  const body = fm[1] ?? '';
  const nb = /^status:.*$/m.test(body) ? body.replace(/^status:.*$/m, `status: ${status}`) : `status: ${status}\n${body}`;
  const start = fm[0].indexOf('\n') + 1;
  return text.slice(0, start) + nb + text.slice(start + body.length);
}

/** Pure plan: `files` is every ideas md keyed `folder/name.md`. Returns the new file map (moved file under its new key). */
export function planMove(files: Record<string, string>, slug: string, folder: string, opts: { force?: boolean; knownRed?: readonly KnownRedEntry[] } = {}): MovePlan {
  if (!(IDEA_FOLDERS as readonly string[]).includes(folder)) throw new Error(`bad folder: ${folder}`);
  const from = Object.keys(files).find((k) => k.endsWith(`/${slug}.md`) && !k.startsWith('epics/'));
  if (!from) throw new Error(`${slug}: not found in ideas/`);
  const to = `${folder}/${slug}.md`;
  if (from === to) return { from, to, files: { ...files } };
  if (files[to] !== undefined) throw new Error(`${to} already exists`);
  if (folder === 'done' && !opts.force) {
    const open = findOpenSlice(files[from] ?? '');
    if (open) throw new Error(`${from}:${open.line}: still has an OPEN slice bullet (${open.text}); finish or reword it, or pass --force`);
  }
  if (folder === 'done') {
    const red = openKnownRedLinking(opts.knownRed ?? [], slug);
    if (red) throw new Error(`${slug}: tools/ci/known-red.json record ${red.file} :: ${red.titleIncludes} links this idea; close the record first (known-red-ideas-exist would fail)`);
  }
  const moved = (p: string): string | null => (p === from ? to : files[p] !== undefined ? p : null);
  const out: Record<string, string> = {};
  for (const [k, text] of Object.entries(files)) {
    const nk = k === from ? to : k;
    let t = rewriteLinks(text, k, nk, moved);
    if (k === from) t = withStatus(t, STATUS[folder] ?? 'idea');
    out[nk] = t;
  }
  return { from, to, files: out };
}

/** Repoint repo-root citations `ideas/<from>` to `ideas/<to>` (docs cite idea files that way; docs-idea-paths test). Fragments after `.md` are kept. */
export function rewriteDocPaths(text: string, from: string, to: string): string {
  const esc = `ideas/${from}`.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text.replace(new RegExp(`${esc}(?![A-Za-z0-9._-])`, 'g'), `ideas/${to}`);
}

/** Suggested repoint for a dangling link: the existing file with the link's basename, as a relative href from `fromFile`. */
export function suggestRepoint(files: string[], fromFile: string, href: string): string | null {
  const base = posix.basename(href.split(/[#?]/)[0] ?? '');
  const hit = files.find((f) => posix.basename(f) === base);
  return hit ? posix.relative(posix.dirname(fromFile), hit) : null;
}

/** Roots whose tracked text files get cited idea paths rewritten. src/core is excluded on purpose (sim risk area: touching it makes the branch a risk row). */
export const REWRITE_ROOTS = ['docs/', 'tests/', 'tools/', 'src/game/', 'src/ui/', 'ideas/', '.claude/'];

/** Repoint `ideas/<from>/<slug>.md` to `ideas/<to>/<slug>.md` in any text (also matches inside `../ideas/...` and `./ideas/...`). */
export function rewriteIdeaPaths(text: string, slug: string, from: string, to: string): string {
  const esc = `ideas/${from}/${slug}.md`.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text.replace(new RegExp(`(?<![A-Za-z0-9_-])${esc}(?![A-Za-z0-9_-])`, 'g'), `ideas/${to}/${slug}.md`);
}

/** Split files citing the old path into those to rewrite and src/core ones that are only reported. */
export function selectRewriteFiles(cited: string[]): { rewrite: string[]; core: string[] } {
  return {
    rewrite: cited.filter((f) => REWRITE_ROOTS.some((r) => f.startsWith(r))),
    core: cited.filter((f) => f.startsWith('src/core/')),
  };
}

if (process.argv[1]?.endsWith('idea-move.ts')) {
  const args = process.argv.slice(2);
  const force = args.includes('--force');
  const [slug, folder] = args.filter((a) => a !== '--force');
  if (!slug || !folder) { console.error('usage: pnpm idea:move <slug> <folder> [--force]'); process.exit(2); }
  const git = (...a: string[]): string => execFileSync('git', a, { encoding: 'utf8' }).trim();
  const ideas = join(git('rev-parse', '--show-toplevel'), 'ideas');
  const files = loadIdeaFiles(ideas);
  try {
    const plan = planMove(files, slug, folder, { force, knownRed: loadKnownRed(join(ideas, '..')) });
    if (plan.from !== plan.to) git('mv', join(ideas, plan.from), join(ideas, plan.to));
    for (const [k, t] of Object.entries(plan.files)) if (t !== files[k === plan.to ? plan.from : k]) writeFileSync(join(ideas, k), t);
    if (plan.from !== plan.to) {
      const root = join(ideas, '..');
      const [fromFolder = '', toFolder = ''] = [plan.from.split('/')[0], plan.to.split('/')[0]];
      let cited: string[] = [];
      try { cited = execFileSync('git', ['grep', '-I', '-l', '-F', `ideas/${fromFolder}/${slug}.md`], { cwd: root, encoding: 'utf8', timeout: 60_000 }).split('\n').filter(Boolean); } catch { /* exit 1: no match */ }
      const sel = selectRewriteFiles(cited);
      for (const f of sel.rewrite) {
        const t = readFileSync(join(root, f), 'utf8');
        const n = rewriteIdeaPaths(t, slug, fromFolder, toFolder);
        if (n !== t) writeFileSync(join(root, f), n);
      }
      if (sel.core.length > 0) console.log(`note: src/core still cites ideas/${fromFolder}/${slug}.md (not rewritten, sim risk area): ${sel.core.join(' ')}`);
    }
    console.log(`${plan.from} -> ${plan.to}`);
  } catch (e) { console.error((e as Error).message); process.exit(2); }
}
