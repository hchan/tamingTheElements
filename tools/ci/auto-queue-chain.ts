/**
 * `pnpm queue:chain [--out <file>] [--skip <file>]...`: lists the wt-* branches with commits not on main, drops the ones already
 * merged, the ones named in a chain or queue file given with `--skip`, and writes the rest as the next chain script (stdout, or
 * `--out`). It only writes text: it never runs a merge, and the chain itself retries `merge:queue` only on exit 6.
 * Pure helpers are in auto-queue-chain-pure.ts and tested by tests/repo/auto-queue-chain.test.ts.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { type Candidate, namesIn, planChain, renderChain } from './auto-queue-chain-pure';

const git = (args: string[]): string => execFileSync('git', args, { encoding: 'utf8' });

/** Reads the local wt-* branches and, for each, its commits ahead of main and its tip subject. */
export function readCandidates(): Candidate[] {
  const names = git(['for-each-ref', '--format=%(refname:short)', 'refs/heads/wt-*']).split('\n').filter(Boolean);
  return names.map((branch) => ({
    branch,
    ahead: Number(git(['rev-list', '--count', `main..${branch}`]).trim()),
    subject: git(['log', '-1', '--format=%s', branch]).trim(),
  }));
}

export function parseArgs(argv: string[]): { out?: string; skip: string[] } | undefined {
  const skip: string[] = [];
  let out: string | undefined;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const v = argv[i + 1];
    if (!v || v.startsWith('--')) return undefined;
    if (a === '--out') out = argv[++i];
    else if (a === '--skip') skip.push(argv[++i] as string);
    else return undefined;
  }
  return { out, skip };
}

function main(): number {
  const args = parseArgs(process.argv.slice(2));
  if (!args) {
    console.error('usage: pnpm queue:chain [--out <file>] [--skip <chain-or-queue-file>]...');
    return 2;
  }
  const listed = new Set<string>();
  for (const f of args.skip) for (const n of namesIn(readFileSync(f, 'utf8'))) listed.add(n);
  const plan = planChain(readCandidates(), listed);
  const text = renderChain(plan.queue);
  if (args.out) writeFileSync(args.out, text);
  else process.stdout.write(text);
  const count = (r: string): number => plan.skipped.filter((s) => s.reason === r).length;
  console.error(
    `queue:chain: ${String(plan.queue.length)} to merge, skipped ${String(count('merged'))} merged, ${String(count('listed'))} listed, ${String(count('bad-name'))} bad name`,
  );
  for (const e of plan.queue) console.error(`  ${e.branch}`);
  return 0;
}

if (process.argv[1]?.endsWith('auto-queue-chain.ts')) process.exit(main());
