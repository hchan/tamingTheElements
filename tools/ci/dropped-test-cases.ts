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

const USAGE = 'usage: dropped-test-cases.ts [base=main] [head=HEAD]';

function main(): number {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    console.log(USAGE);
    return 0;
  }
  const flag = args.find((a) => a.startsWith('-'));
  if (flag) {
    console.error(`dropped-test-cases: unknown argument ${flag}\n${USAGE}`);
    return 2;
  }
  try {
    return check(args[0] ?? 'main', args[1] ?? 'HEAD');
  } catch (e) {
    const msg = e instanceof Error ? e.message.split('\n')[0] : String(e);
    console.error(`dropped-test-cases: git failed: ${msg}`);
    return 2;
  }
}

function check(base: string, head: string): number {
  const rows = run(['diff', '--name-status', '-M', '--diff-filter=MRDA', `${base}...${head}`, '--', 'tests'])
    .split('\n')
    .map((l) => l.split('\t'))
    .filter((c) => c.length >= 2 && /\.test\.ts$/.test(c[c.length - 1] as string));
  // Text of files added by this diff: a deleted file's cases may have moved there (split or move).
  const added = rows
    .filter((c) => c[0] === 'A')
    .map((c) => run(['show', `${head}:${c[1]}`]))
    .join('\n');
  let bad = 0;
  const report = (f: string, lost: string[]): void => {
    for (const t of lost) {
      bad++;
      console.log(`DROPPED ${f}: ${t}`);
    }
  };
  for (const c of rows) {
    const [status, from, to] = [(c[0] as string)[0], c[1] as string, c[2] as string];
    if (status === 'A') continue;
    const old = run(['show', `${base}:${from}`]);
    if (status === 'M') report(from, droppedCases(old, run(['show', `${head}:${from}`])));
    else if (status === 'R') report(to, droppedCases(old, `${run(['show', `${head}:${to}`])}\n${added}`));
    else if (status === 'D') report(from, droppedCases(old, added));
  }
  return bad > 0 ? 1 : 0;
}

if (process.argv[1]?.endsWith('dropped-test-cases.ts')) process.exit(main());
