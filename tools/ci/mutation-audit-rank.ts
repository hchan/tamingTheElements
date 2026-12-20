/**
 * Ranks non-test .ts files under a directory by assertion density (expects per source line), lowest first,
 * and optionally prints a ready mutation-audit builder brief for the lowest 3.
 * Usage: tsx tools/ci/mutation-audit-rank.ts --dir src/core/agents [--brief]
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const TRAILER = ['Co-Authored-By: Claude Sonnet 5.5 <noreply', 'anthropic.com>'].join('@');

export interface RankEntry {
  file: string;
  sourceLines: number;
  expects: number;
}
export interface Ranked extends RankEntry {
  density: number;
}

/** Lowest density first; ties by path; zero-test files therefore lead. */
export function rankFiles(entries: readonly RankEntry[]): Ranked[] {
  return entries
    .map((e) => ({ ...e, density: e.expects / Math.max(1, e.sourceLines) }))
    .sort((a, b) => a.density - b.density || (a.file < b.file ? -1 : a.file > b.file ? 1 : 0));
}

export function briefFor(ranked: readonly Ranked[]): string {
  const files = ranked.slice(0, 3).map((r) => r.file);
  const list = files.map((f) => `- \`${f}\``).join('\n');
  return `# Mutation audit: ${files.join(', ')}

You are a Sonnet builder for ~/tamingTheElements. One small work package, one local commit. Cap: about 20 tool calls.

Setup (separate Bash calls, in order):
1. \`git rev-parse --show-toplevel\` must be under \`.claude/worktrees\`; if not, stop and report.
2. \`git reset --hard main\`
3. \`git commit --allow-empty -m wip-marker\`
4. \`ln -sfn ~/tamingTheElements/node_modules node_modules\`

Goal: add tests that kill likely mutants (flipped comparisons, off-by-one, removed branches) in:
${list}

Pin exact values, not just truthiness. Do not change production code.

Verify: \`corepack pnpm exec vitest run --project <project> <each touched test file>\` and
\`corepack pnpm exec eslint --max-warnings 0 <each touched test file>\`.

Commit once, ending with:
${TRAILER}
`;
}

const COMMENT = /^\s*(\/\/|\/\*|\*)/;
export function countSourceLines(text: string): number {
  return text.split('\n').filter((l) => l.trim() !== '' && !COMMENT.test(l)).length;
}
export function countExpects(text: string): number {
  return text.match(/\bexpect\(/g)?.length ?? 0;
}

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name.endsWith('.ts')) out.push(p);
  }
  return out;
}

const isTest = (f: string): boolean => /\.(test|spec)\.ts$/.test(f);

export function collect(root: string, dir: string): RankEntry[] {
  const sources = walk(join(root, dir));
  const tests = [...sources, ...walk(join(root, 'tests'))].filter(isTest);
  const entries: RankEntry[] = [];
  for (const abs of sources) {
    if (isTest(abs)) continue;
    const stem = basename(abs, '.ts');
    if (stem === 'index') continue;
    const related = tests.filter((t) => {
      const b = basename(t);
      return b === `${stem}.test.ts` || (t.startsWith(join(root, 'tests') + '/') && b.includes(stem));
    });
    const expects = [...new Set(related)].reduce((n, t) => n + countExpects(readFileSync(t, 'utf8')), 0);
    entries.push({ file: relative(root, abs), sourceLines: countSourceLines(readFileSync(abs, 'utf8')), expects });
  }
  return entries;
}

function main(): void {
  const args = process.argv.slice(2);
  const i = args.indexOf('--dir');
  const dir = i >= 0 ? args[i + 1] : undefined;
  if (!dir) {
    console.error('usage: mutation-audit-rank.ts --dir <path> [--brief]');
    process.exit(2);
  }
  const ranked = rankFiles(collect(process.cwd(), dir));
  if (args.includes('--brief')) {
    process.stdout.write(briefFor(ranked));
    return;
  }
  for (const r of ranked) console.log(`${r.density.toFixed(3)}\t${r.expects}\t${r.sourceLines}\t${r.file}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
