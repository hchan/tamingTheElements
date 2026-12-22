/**
 * `tsx tools/ci/mq-drop.ts <branch>` (via mq-drop.sh): removes every row for the branch from the merge queue ($MQ_QUEUE_FILE, else $TTE_MQ_DIR/mq.queue),
 * append-safe through `rewriteQueue`, logs `mq: drop <branch> (manual, N rows)` (not an `mq: <branch> rc=N` result line) and prints `dropped N`.
 */
import { appendFileSync, existsSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { mqDir } from './mq-dir';
import { queueBranch, removeBranchRows, rewriteQueue, RUNNER_LOG, type QueueIo } from './mq-runner-pure';

export const MQ_DROP_USAGE = 'usage: mq-drop.sh <branch>';

/** Error text unless argv is exactly one branch name (a leading `-` is a flag), else undefined. */
export function dropArgsError(argv: readonly string[]): string | undefined {
  const flag = argv.find((a) => a.startsWith('-'));
  if (flag !== undefined) return `mq-drop: unknown flag ${flag}\n${MQ_DROP_USAGE}`;
  if (argv.length !== 1) return `mq-drop: takes exactly one branch, got ${String(argv.length)} arguments\n${MQ_DROP_USAGE}`;
  return undefined;
}

/** Drops the branch's rows; returns how many rows were removed. */
export function dropBranch(io: QueueIo, branch: string): number {
  let n = 0;
  rewriteQueue(io, (cur) => {
    n = cur.split('\n').filter((l) => l.trim() && queueBranch(l) === branch).length;
    return removeBranchRows(cur, branch);
  });
  return n;
}

function main(): void {
  const err = dropArgsError(process.argv.slice(2));
  if (err) {
    console.error(err);
    process.exit(2);
  }
  const branch = process.argv[2] as string;
  const q = process.env['MQ_QUEUE_FILE'] || join(mqDir(), 'mq.queue');
  if (!existsSync(q)) writeFileSync(q, '');
  const tmp = `${q}.rewrite.tmp`;
  const io: QueueIo = { read: () => readFileSync(q, 'utf8'), size: () => statSync(q).size, writeTmp: (t) => writeFileSync(tmp, t), commit: () => renameSync(tmp, q) };
  const n = dropBranch(io, branch);
  appendFileSync(join(mqDir(), RUNNER_LOG), `mq: drop ${branch} (manual, ${String(n)} rows)\n`);
  console.log(`dropped ${String(n)}`);
}

if (process.argv[1]?.endsWith('mq-drop.ts')) main();
