/**
 * Report for `mq-add.sh` after a row is queued: the queue position, the exact grep line for the runner result, and a
 * warning when the branch is requeued with the same head sha as its last non-zero rc (the runner would repeat the failure).
 * Pure functions plus a tiny CLI: `tsx tools/ci/mq-add-report.ts <branch> <headSha> [--record]` reads `mq.queue`,
 * `mq-runner.log` and `mq.heads` (`<branch><TAB><sha>`, last queued head) from the mq dir and prints the report lines.
 */
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { mqDir } from './mq-dir';

/** 1-based position of the branch's last row in the queue text (the runner drops rows when done); 0 when absent. */
export function queuePosition(queueText: string, branch: string): number {
  const rows = queueText.split('\n').filter((l) => l !== '');
  let pos = 0;
  rows.forEach((r, i) => { if (r.split('\t')[0] === branch) pos = i + 1; });
  return pos;
}

/** The exact command that prints the runner's result line for the branch. */
export function resultGrepLine(branch: string): string {
  return `grep 'mq: ${branch} ' ~/claudetmp/mq-runner.log`;
}

/** rc of the branch's newest `mq: <branch> rc=N` log line; undefined when none. */
export function lastRc(log: string, branch: string): number | undefined {
  let rc: number | undefined;
  for (const line of log.split('\n')) {
    const m = /^mq: (\S+) rc=(\d+)\s*$/.exec(line);
    if (m && m[1] === branch) rc = Number(m[2]);
  }
  return rc;
}

/** Last head sha recorded for the branch in `mq.heads` text; undefined when none. */
export function lastQueuedHead(heads: string, branch: string): string | undefined {
  let sha: string | undefined;
  for (const line of heads.split('\n')) {
    const [b, s] = line.split('\t');
    if (b === branch && s) sha = s;
  }
  return sha;
}

/** Warning text when the head is unchanged since the last queueing that ended non-zero; undefined otherwise. */
export function requeueWarning(log: string, heads: string, branch: string, headSha: string): string | undefined {
  const rc = lastRc(log, branch);
  if (rc === undefined || rc === 0) return undefined;
  if (lastQueuedHead(heads, branch) !== headSha) return undefined;
  return `mq-add: WARNING ${branch} head ${headSha.slice(0, 9)} is unchanged since its last run ended rc=${rc}; requeueing it will likely fail the same way`;
}

/** Report lines for a freshly queued branch (warning first when there is one, then position and grep command). */
export function reportLines(a: { queue: string; log: string; heads: string; branch: string; headSha: string }): string[] {
  const out: string[] = [];
  const w = requeueWarning(a.log, a.heads, a.branch, a.headSha);
  if (w) out.push(w);
  out.push(`mq-add: queue position ${queuePosition(a.queue, a.branch)}`, `mq-add: result: ${resultGrepLine(a.branch)}`);
  return out;
}

function read(p: string): string { return existsSync(p) ? readFileSync(p, 'utf8') : ''; }

if (process.argv[1]?.endsWith('mq-add-report.ts')) {
  const [branch, headSha, flag] = process.argv.slice(2);
  if (!branch || !headSha) { console.error('usage: mq-add-report.ts <branch> <headSha> [--record]'); process.exit(64); }
  const dir = mqDir();
  const heads = read(join(dir, 'mq.heads'));
  const queue = read(process.env.MQ_QUEUE_FILE ?? join(dir, 'mq.queue'));
  console.log(reportLines({ queue, log: read(join(dir, 'mq-runner.log')), heads, branch, headSha }).join('\n'));
  if (flag === '--record') appendFileSync(join(dir, 'mq.heads'), `${branch}\t${headSha}\n`);
}
