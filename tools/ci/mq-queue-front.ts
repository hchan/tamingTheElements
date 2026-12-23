/**
 * Front-of-queue insert for the merge queue file (`branch<TAB>subject` per line; line 1 is the row being merged now).
 * `check:builder --pc-only --mq-subject` calls queueFrontFile when its PC gate passes (branch-gate-pass-auto-mq-add).
 */
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

export const MQ_SUBJECT_RE = /^Merge .+ \([^)]+\)$/;

export function queuePath(env: NodeJS.ProcessEnv = process.env): string {
  return env['TTE_MQ_QUEUE'] ?? join(homedir(), 'claudetmp', 'mq.queue');
}

/** Puts `row` at index 1 (index 0 when the queue is empty), dropping any other row for the same branch; line 1 stays put. */
export function queueFront(lines: readonly string[], row: string): string[] {
  const branch = row.split('\t')[0];
  const all = lines.filter((l) => l.trim() !== '');
  const first = all[0];
  if (first === undefined) return [row];
  if (first.split('\t')[0] === branch) return all; // already the row being merged
  const rest = all.slice(1).filter((l) => l.split('\t')[0] !== branch);
  return [first, row, ...rest];
}

/** Reads the queue file (absent = empty), inserts the row at the front, writes via a temp file beside it and renames. Returns the 1-based position. */
export function queueFrontFile(path: string, branch: string, subject: string): number {
  const lines = existsSync(path) ? readFileSync(path, 'utf8').split('\n') : [];
  const next = queueFront(lines, `${branch}\t${subject}`);
  const tmp = join(dirname(path), `.mq.queue.${String(process.pid)}.tmp`);
  writeFileSync(tmp, next.join('\n') + '\n');
  renameSync(tmp, path);
  return next.findIndex((l) => l.startsWith(`${branch}\t`)) + 1;
}

// CLI for mq-add.sh --front: `tsx mq-queue-front.ts <queue-file> <branch> <subject-and-fields>`; prints the 1-based row.
if (import.meta.url === `file://${process.argv[1] ?? ''}`) {
  const [file, branch, subject] = process.argv.slice(2);
  if (file === undefined || branch === undefined || subject === undefined) {
    process.stderr.write('usage: mq-queue-front.ts <queue-file> <branch> <subject>\n');
    process.exit(64);
  }
  process.stdout.write(`${String(queueFrontFile(file, branch, subject))}\n`);
}
