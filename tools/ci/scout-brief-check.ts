/**
 * Scout output check: every proposed brief slug must carry its `pool:check` result
 * (run without --claim), and a slug whose exit was 10/11/12 must be marked dropped/blocked.
 * Line format: `- <slug> ... pool:check exit <N>` (then `dropped` or `blocked` for 10/11/12).
 * Usage: tsx tools/ci/scout-brief-check.ts <scout-output.md>  (exit 1 on problems)
 */
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';

const BLOCK_EXITS = new Set([10, 11, 12, 13]);

export function scoutBriefProblems(text: string): string[] {
  const out: string[] = [];
  for (const line of text.split('\n')) {
    const m = /^\s*[-*]\s+`?([a-z0-9][a-z0-9-]*)`?/.exec(line);
    if (!m) continue;
    const slug = m[1] as string;
    const r = /pool:check\s+exit\s+(\d+)/i.exec(line);
    if (!r) { out.push(`${slug}: no pool:check result`); continue; }
    if (BLOCK_EXITS.has(Number(r[1])) && !/\b(dropped|blocked)\b/i.test(line)) out.push(`${slug}: exit ${r[1]} but not marked dropped/blocked`);
  }
  return out;
}

export interface PoolVerdict { code: number; reason?: string }
export interface SlugClass { slug: string; kind: 'drop' | 'verify' | 'keep'; reason?: string }

/** Slugs listed in scout output, in order, without duplicates. */
export function scoutSlugs(text: string): string[] {
  const seen = new Set<string>();
  for (const line of text.split('\n')) {
    const m = /^\s*[-*]\s+`?([a-z0-9][a-z0-9-]*)`?/.exec(line);
    if (m) seen.add(m[1] as string);
  }
  return [...seen];
}

/** Injected dedupe inputs: slugs in ideas/done and `git log main` merge subjects. */
export interface KnownWork { doneSlugs: ReadonlySet<string>; mergeSubjects: readonly string[] }

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Why a slug is already done or merged, or undefined. A subject matches when the slug stands alone (hyphen-delimited names do not match inside longer slugs). */
export function knownReason(slug: string, known: KnownWork): string | undefined {
  if (known.doneSlugs.has(slug)) return 'already in ideas/done';
  const re = new RegExp(`(^|[^a-z0-9-])${escapeRe(slug)}($|[^a-z0-9-])`);
  const hit = known.mergeSubjects.find((m) => re.test(m));
  return hit ? `already merged: ${hit}` : undefined;
}

/** Real inputs: ideas/done file names and `git log main --merges` subjects. */
export function readKnownWork(): KnownWork {
  const done = new Set<string>();
  try { for (const f of readdirSync('ideas/done')) if (f.endsWith('.md')) done.add(f.slice(0, -3)); } catch { /* no done dir */ }
  const r = spawnSync('git', ['log', 'main', '--merges', '--format=%s'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return { doneSlugs: done, mergeSubjects: r.stdout.split('\n').filter(Boolean) };
}

/**
 * Prefilter through an injected pool:check verdict (never claims). Exit 13 (no idea file) and exit 10 with an
 * `ideas/done` reason are DROP; any other exit 10 (a merge subject or probe that may only mention the slug) is VERIFY.
 */
export function classifySlugs(slugs: readonly string[], poolVerdict: (slug: string) => PoolVerdict, known?: KnownWork): SlugClass[] {
  return slugs.map((slug): SlugClass => {
    const k = known ? knownReason(slug, known) : undefined;
    if (k) return { slug, kind: 'drop', reason: k };
    const v = poolVerdict(slug);
    const reason = v.reason ?? '';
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
  if (!file) { console.error('usage: scout-brief-check.ts <file>'); process.exit(2); }
  const text = readFileSync(file, 'utf8');
  const problems = scoutBriefProblems(text);
  const classes = classLines(classifySlugs(scoutSlugs(text), spawnPoolVerdict, readKnownWork()));
  for (const p of [...problems, ...classes]) console.log(p);
  process.exit(problems.length || classes.some((l) => l.startsWith('DROP')) ? 1 : 0);
}
