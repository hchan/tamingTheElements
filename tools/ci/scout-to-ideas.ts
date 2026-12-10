/**
 * Turn scout briefs into idea files. Dry run by default; `--write` creates the files.
 * Usage: corepack pnpm exec tsx tools/ci/scout-to-ideas.ts <briefs.md> [--write]
 *
 * Input format, one block per brief:
 *   ## <slug>
 *   files: a.ts, b.ts
 *   goal: one line
 *   test: one line
 *   acceptance: one line
 *   sim: yes|no          (optional, default no)
 *   size: S|M|L          (optional, default S)
 *   blocked-by: <slug>   (optional)
 *   priority: high|medium|low  (optional, default low)
 * Slugs already present in ideas/ (any folder) are skipped: `skip <slug>: exists in <path>`.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { localDate } from './local-date';
import { FIELD_LINE_RE, HEADING_RE } from './scout-format';

export interface Brief { slug: string; fields: Record<string, string> }

const REQUIRED = ['files', 'goal', 'test', 'acceptance'] as const;

export function parseBriefs(text: string): { briefs: Brief[]; problems: string[] } {
  const briefs: Brief[] = [];
  const problems: string[] = [];
  let cur: Brief | undefined;
  for (const line of text.split('\n')) {
    const h = HEADING_RE.exec(line);
    if (h) { cur = { slug: h[1] as string, fields: {} }; briefs.push(cur); continue; }
    if (/^#{1,6}\s/.test(line)) { cur = undefined; continue; }
    const f = FIELD_LINE_RE.exec(line);
    if (f && cur) cur.fields[f[1] as string] = (f[2] as string).trim();
  }
  for (const b of briefs) {
    for (const k of REQUIRED) if (!b.fields[k]) problems.push(`${b.slug}: missing ${k}:`);
    if (b.fields.sim && !/^(yes|no)$/.test(b.fields.sim)) problems.push(`${b.slug}: sim must be yes or no`);
    if (b.fields.priority && !/^(high|medium|low)$/.test(b.fields.priority)) problems.push(`${b.slug}: priority must be high, medium or low`);
    if (b.fields.size && !/^[SML]$/.test(b.fields.size)) problems.push(`${b.slug}: size must be S, M or L`);
  }
  return { briefs, problems };
}

/** Path of an existing idea with this slug in any ideas/ folder, or undefined. */
export function findExisting(slug: string, ideasDir = 'ideas'): string | undefined {
  for (const d of readdirSync(ideasDir, { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    const p = join(ideasDir, d.name, `${slug}.md`);
    if (existsSync(p)) return p;
  }
  return undefined;
}

export function ideaText(b: Brief, added: string): string {
  const f = b.fields;
  const lines = ['---', 'status: idea', `priority: ${f.priority ?? 'low'}`, `added: ${added}`, `sim: ${f.sim ?? 'no'}`, `size: ${f.size ?? 'S'}`];
  if (f['blocked-by']) lines.push(`blocked-by: ${f['blocked-by']}`);
  lines.push('---', '', `# ${b.slug}`, '', `Goal: ${f.goal}`, '', `Files: ${f.files}`, '', `Test: ${f.test}`, '', `Acceptance: ${f.acceptance}`, '');
  return lines.join('\n');
}

export function planIdeas(briefs: readonly Brief[], ideasDir = 'ideas'): { create: Brief[]; skips: string[] } {
  const create: Brief[] = [];
  const skips: string[] = [];
  const seen = new Set<string>();
  for (const b of briefs) {
    const e = findExisting(b.slug, ideasDir);
    if (e || seen.has(b.slug)) skips.push(`skip ${b.slug}: exists in ${e ?? 'this input'}`);
    else create.push(b);
    seen.add(b.slug);
  }
  return { create, skips };
}

if (process.argv[1]?.endsWith('scout-to-ideas.ts')) {
  const file = process.argv[2];
  if (!file || file.startsWith('--')) { console.error('usage: scout-to-ideas.ts <briefs.md> [--write]'); process.exit(2); }
  const write = process.argv.includes('--write');
  const { briefs, problems } = parseBriefs(readFileSync(file, 'utf8'));
  for (const p of problems) console.log(p);
  if (problems.length) process.exit(1);
  const { create, skips } = planIdeas(briefs);
  for (const s of skips) console.log(s);
  const added = localDate();
  for (const b of create) {
    const path = join('ideas/brainstorm', `${b.slug}.md`);
    console.log(`${write ? 'write' : 'would write'} ${path}`);
    if (write) writeFileSync(path, ideaText(b, added));
  }
  if (!write && create.length) console.log('dry run; pass --write to create the files');
}
