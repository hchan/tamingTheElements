/**
 * Scout output check: every proposed brief slug must carry its `pool:check` result
 * (run without --claim), and a slug whose exit was 10/11/12 must be marked dropped/blocked.
 * Format: `## <slug>` blocks (canonical) or `- <slug> ... pool:check exit <N>` bullets; see scout-format.ts.
 * The result (and `dropped`/`blocked` for 10/11/12/13) may be on the heading or any line of the block.
 * Soft flag: a block without an `already-done-check:` line prints a WARN (exit code unchanged).
 * Soft flags too: a `files:` entry marked `(new)` that already exists, and a `*.test.ts` path no vitest project runs.
 * Usage: tsx tools/ci/scout-brief-check.ts <scout-output.md>  (exit 1 on problems)
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { ALREADY_DONE_RE, E2E_SPEC_RE, FIELD_LINE_RE, RED_FIX_SLUG_RE, TOUCHED_SINCE_RE, parseScoutBriefs } from './scout-format';

const BLOCK_EXITS = new Set([10, 11, 12, 13]);
/** `exit 13 (new slug, ...)`: a fresh scout slug has no idea file yet, which is expected, not a drop. */
const NEW_SLUG_RE = /pool:check\s+exit\s+13\s*\(\s*new slug\b/i;

/** Slugs whose pool line marks exit 13 as a new slug (KEEP). */
export function scoutNewSlugs(text: string): Set<string> {
  return new Set(parseScoutBriefs(text).filter((b) => NEW_SLUG_RE.test(b.lines.join('\n'))).map((b) => b.slug));
}

export function scoutBriefProblems(text: string): string[] {
  const out: string[] = [];
  for (const b of parseScoutBriefs(text)) {
    const block = b.lines.join('\n');
    const pri = b.lines.map((l) => FIELD_LINE_RE.exec(l)).find((m) => m?.[1] === 'priority')?.[2]?.trim();
    if (pri !== undefined && !/^(high|medium|low)$/.test(pri)) out.push(`${b.slug}: priority must be high, medium or low`);
    const r = /pool:check\s+exit\s+(\d+)/i.exec(block);
    if (!r) { out.push(`${b.slug}: no pool:check result`); continue; }
    if (Number(r[1]) === 13 && NEW_SLUG_RE.test(block)) continue;
    if (BLOCK_EXITS.has(Number(r[1])) && !/\b(dropped|blocked)\b/i.test(block)) out.push(`${b.slug}: exit ${r[1]} but not marked dropped/blocked`);
  }
  return out;
}

const NEW_FILE_RE = /([\w@./-]+)\s*`?\s*\(new\)/g;
const TEST_PATH_RE = /[\w@./-]+\.test\.ts/g;
const RUNS_TESTS_RE = /^(src\/|tests\/(repo|lint|sim)\/)/;

/** Field value text of a block's `key:` lines. */
const fieldText = (lines: readonly string[], keys: readonly string[]): string[] =>
  lines.map((l) => FIELD_LINE_RE.exec(l)).filter((m): m is RegExpExecArray => !!m && keys.includes(m[1] as string)).map((m) => m[2] as string);

/** Soft flags (never change the exit code): no `already-done-check:` line, red-fix without touched-since, `(new)` file that exists (needs `exists`), test path outside the vitest projects. */
export function scoutBriefWarnings(text: string, exists?: (path: string) => boolean): string[] {
  const out: string[] = [];
  for (const b of parseScoutBriefs(text)) {
    if (!b.lines.some((l) => ALREADY_DONE_RE.test(l))) out.push(`WARN ${b.slug}: no already-done-check: line (git log -S<symbol> / git grep result)`);
    const redFix = RED_FIX_SLUG_RE.test(b.slug) || b.lines.some((l) => E2E_SPEC_RE.test(l));
    if (redFix && !b.lines.some((l) => TOUCHED_SINCE_RE.test(l))) out.push(`WARN ${b.slug}: red-fix brief has no touched-since: line (git log <last-green>..main -- <spec> output)`);
    if (exists) {
      for (const v of fieldText(b.lines, ['files'])) {
        for (const m of v.matchAll(NEW_FILE_RE)) if (exists(m[1] as string)) out.push(`WARN ${b.slug}: ${m[1]} is marked (new) but already exists`);
      }
    }
    const tests = new Set(fieldText(b.lines, ['files', 'test']).flatMap((v) => v.match(TEST_PATH_RE) ?? []));
    for (const t of tests) if (!RUNS_TESTS_RE.test(t.replace(/^\.\//, ''))) out.push(`WARN ${b.slug}: ${t} is outside src/ and tests/{repo,lint,sim}/, no vitest project runs it`);
  }
  return out;
}

interface PoolVerdict { code: number; reason?: string }
interface SlugClass { slug: string; kind: 'drop' | 'verify' | 'keep'; reason?: string }

/** Slugs listed in scout output, in order, without duplicates. */
export function scoutSlugs(text: string): string[] {
  return [...new Set(parseScoutBriefs(text).map((b) => b.slug))];
}

/** Injected dedupe inputs: slugs in ideas/done and `git log main` merge subjects. */
export interface KnownWork { doneSlugs: ReadonlySet<string>; mergeSubjects: readonly string[]; commitSubjects?: readonly string[] }

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Why a slug is already done or merged, or undefined. A subject matches when the slug stands alone (hyphen-delimited names do not match inside longer slugs). */
export function knownReason(slug: string, known: KnownWork): string | undefined {
  if (known.doneSlugs.has(slug)) return 'already in ideas/done';
  const re = new RegExp(`(^|[^a-z0-9-])${escapeRe(slug)}($|[^a-z0-9-])`);
  const hit = known.mergeSubjects.find((m) => re.test(m));
  return hit ? `already merged: ${hit}` : undefined;
}

/** A non-merge commit subject naming the slug (e.g. "Close x ... (y)"): needs a human look, so VERIFY. */
export function commitMention(slug: string, known: KnownWork): string | undefined {
  const re = new RegExp(`(^|[^a-z0-9-])${escapeRe(slug)}($|[^a-z0-9-])`);
  const hit = known.commitSubjects?.find((m) => re.test(m));
  return hit ? `named in commit: ${hit}` : undefined;
}

/** Stale-brief problems: a block whose slug has an ideas/done or ideas/in-progress file, or is named `(<slug>)` or by a merge subject in `known.commitSubjects`/`mergeSubjects`. A block carrying `dropped` is exempt. */
export function alreadyDoneProblems(text: string, known: KnownWork, inProgress: ReadonlySet<string> = new Set()): string[] {
  const out: string[] = [];
  for (const b of parseScoutBriefs(text)) {
    if (/\bdropped\b/i.test(b.lines.join('\n'))) continue;
    const why = inProgress.has(b.slug) ? 'already in ideas/in-progress' : knownReason(b.slug, known) ?? commitMention(b.slug, known);
    if (why) out.push(`STALE ${b.slug}: ${why} (mark pool: ... dropped to keep)`);
  }
  return out;
}

/** Real inputs: ideas/done file names, `git log main --merges` subjects and the last 300 non-merge subjects. */
export function readKnownWork(): KnownWork {
  const done = new Set<string>();
  try { for (const f of readdirSync('ideas/done')) if (f.endsWith('.md')) done.add(f.slice(0, -3)); } catch { /* no done dir */ }
  const r = spawnSync('git', ['log', 'main', '--merges', '--format=%s'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const c = spawnSync('git', ['log', 'main', '--no-merges', '-n', '3000', '--format=%s'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return { doneSlugs: done, mergeSubjects: r.stdout.split('\n').filter(Boolean), commitSubjects: c.stdout.split('\n').filter(Boolean) };
}

/**
 * Prefilter through an injected pool:check verdict (never claims). Exit 13 (no idea file) and exit 10 with an
 * `ideas/done` reason are DROP; any other exit 10 (a merge subject or probe that may only mention the slug) is VERIFY.
 */
export function classifySlugs(slugs: readonly string[], poolVerdict: (slug: string) => PoolVerdict, known?: KnownWork, newSlugs: ReadonlySet<string> = new Set()): SlugClass[] {
  return slugs.map((slug): SlugClass => {
    const k = known ? knownReason(slug, known) : undefined;
    if (k) return { slug, kind: 'drop', reason: k };
    const v = poolVerdict(slug);
    const reason = v.reason ?? '';
    if (v.code === 13 && newSlugs.has(slug)) return { slug, kind: 'keep' };
    const cm = known ? commitMention(slug, known) : undefined;
    if (cm) return { slug, kind: 'verify', reason: cm };
    if (v.code === 13) return { slug, kind: 'drop', reason: reason || 'no idea file' };
    if (v.code === 10) return /^ideas\/done\b/.test(reason) ? { slug, kind: 'drop', reason } : { slug, kind: 'verify', reason };
    return { slug, kind: 'keep' };
  });
}

export const classLines = (cs: readonly SlugClass[]): string[] =>
  cs.filter((c) => c.kind !== 'keep').map((c) => `${c.kind === 'drop' ? 'DROP' : 'VERIFY'} ${c.slug}: ${c.reason ?? ''}`);

/** Real verdict: spawns `pool:check <slug> --sim no` (never --claim) and parses its JSON line. */
export function spawnPoolVerdict(slug: string): PoolVerdict {
  const r = spawnSync('corepack', ['pnpm', '--silent', 'pool:check', slug, '--sim', 'no'], { encoding: 'utf8' });
  const line = r.stdout.split('\n').reverse().find((l) => l.trim().startsWith('{'));
  let reason: string | undefined;
  try { reason = line ? (JSON.parse(line) as { reason?: string }).reason : undefined; } catch { /* keep undefined */ }
  return { code: r.status ?? 1, reason };
}

if (process.argv[1]?.endsWith('scout-brief-check.ts')) {
  const file = process.argv[2];
  if (!file || file.startsWith('-')) { console.error('usage: scout-brief-check.ts <file>'); process.exit(2); }
  let text: string;
  try { text = readFileSync(file, 'utf8'); } catch { console.error(`cannot read ${file}`); process.exit(2); }
  const problems = scoutBriefProblems(text);
  const known = readKnownWork();
  const classes = classLines(classifySlugs(scoutSlugs(text), spawnPoolVerdict, known, scoutNewSlugs(text)));
  let inProg = new Set<string>();
  try { inProg = new Set(readdirSync('ideas/in-progress').filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3))); } catch { /* none */ }
  const stale = alreadyDoneProblems(text, known, inProg);
  for (const p of [...problems, ...stale, ...classes, ...scoutBriefWarnings(text, existsSync)]) console.log(p);
  process.exit(problems.length || stale.length || classes.some((l) => l.startsWith('DROP')) ? 1 : 0);
}
