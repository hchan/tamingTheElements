// Read-only check: warns when a merge/rebase result lost `it(`/`test(` cases that the base ref had.
// Usage: tsx tools/ci/dropped-test-cases.ts [baseRef=main] [headRef=HEAD]   (exit 0 clean, 1 cases dropped)
import { execFileSync } from 'node:child_process';

const CASE = /^\s*(?:it|test)(?:\.(?:only|skip|fails|todo|concurrent))?\s*\(\s*(['"`])((?:\\.|(?!\1).)*)\1/gm;

export function caseTitles(text: string): string[] {
  return [...text.matchAll(CASE)].map((m) => m[2] as string);
}

/** Titles present in `before` (with multiplicity) that `after` has fewer of. */
export function droppedCases(before: string, after: string): string[] {
  const left = new Map<string, number>();
  for (const t of caseTitles(after)) left.set(t, (left.get(t) ?? 0) + 1);
  const lost: string[] = [];
  for (const t of caseTitles(before)) {
    const n = left.get(t) ?? 0;
    if (n > 0) left.set(t, n - 1);
    else lost.push(t);
  }
  return lost;
}

function run(args: string[]): string {
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 << 20 });
}

function main(): number {
  const base = process.argv[2] ?? 'main';
  const head = process.argv[3] ?? 'HEAD';
  const files = run(['diff', '--name-only', '--diff-filter=M', `${base}...${head}`, '--', 'tests'])
    .split('\n')
    .filter((f) => /\.test\.ts$/.test(f));
  let bad = 0;
  for (const f of files) {
    for (const t of droppedCases(run(['show', `${base}:${f}`]), run(['show', `${head}:${f}`]))) {
      bad++;
      console.log(`DROPPED ${f}: ${t}`);
    }
  }
  return bad > 0 ? 1 : 0;
}

if (process.argv[1]?.endsWith('dropped-test-cases.ts')) process.exit(main());
