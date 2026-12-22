/**
 * `pnpm idea:lint [file.md ...]`: checks ideas/star-star md front matter (all files when none are given): `status` is exactly
 * idea|planned|in-progress|done|epic and matches the folder, `added:` and `priority: high|medium|low` are present.
 * Exit 0 clean, 1 with one `file: reason` line per problem. The checks are pure (`lintIdea`); the fs wrapper is below.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, basename, dirname } from 'node:path';

export const STATUSES = ['idea', 'planned', 'in-progress', 'done', 'epic'] as const;
export const PRIORITIES = ['high', 'medium', 'low'] as const;
const FOLDER_STATUS: Record<string, readonly string[]> = { brainstorm: ['idea', 'planned'], 'in-progress': ['in-progress'], done: ['done'], epics: ['epic'] };

function frontMatter(text: string): Record<string, string> | null {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!m) return null;
  const out: Record<string, string> = {};
  for (const line of (m[1] ?? '').split(/\r?\n/)) {
    const kv = /^([A-Za-z_-]+):\s*(.*?)\s*$/.exec(line);
    if (kv && out[kv[1] ?? ''] === undefined) out[kv[1] ?? ''] = kv[2] ?? '';
  }
  return out;
}

/** Problems of one idea file; `folder` is its ideas/ subfolder name. */
export function lintIdea(folder: string, text: string): string[] {
  const fm = frontMatter(text);
  if (!fm) return folder === 'done' ? [] : ['no front matter']; // legacy done ideas predate front matter
  const bad: string[] = [];
  const status = fm.status;
  const allowed = FOLDER_STATUS[folder];
  if (!status) bad.push('missing status');
  else if (!(STATUSES as readonly string[]).includes(status)) bad.push(`status "${status}" is not one of ${STATUSES.join('/')}`);
  else if (allowed && !allowed.includes(status)) bad.push(`status "${status}" does not match folder ${folder}/ (expected ${allowed.join(' or ')})`);
  if (!fm.added) bad.push('missing added');
  if (folder === 'done' || folder === 'epics') return bad; // priority rule (2026-12-08) covers open ideas only
  if (!fm.priority) {
    bad.push('missing priority');
  }
  else if (!(PRIORITIES as readonly string[]).includes(fm.priority)) bad.push(`invalid priority "${fm.priority}"`);
  return bad;
}

const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : e.name.endsWith('.md') ? [join(dir, e.name)] : []));

export function lintFiles(files: string[]): string[] {
  const out: string[] = [];
  for (const f of files) {
    if (basename(f) === 'README.md') continue;
    for (const r of lintIdea(basename(dirname(f)), readFileSync(f, 'utf8'))) out.push(`${f}: ${r}`);
  }
  return out;
}

if (process.argv[1]?.endsWith('idea-lint.ts')) {
  const args = process.argv.slice(2);
  const flag = args.find((a) => a.startsWith('-'));
  if (flag) {
    console.error(`idea-lint: unknown flag ${flag}; usage: tsx tools/ci/idea-lint.ts [idea files...]`);
    process.exit(2);
  }
  const files = args.length ? args.filter((a) => existsSync(a)) : walk('ideas');
  const problems = lintFiles(files);
  for (const p of problems) console.error(p);
  process.exit(problems.length ? 1 : 0);
}
