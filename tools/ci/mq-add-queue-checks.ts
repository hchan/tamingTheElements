/**
 * Queue-time checks and `--replace` for `mq-add.sh` (run through `corepack pnpm exec tsx`).
 *   tsx mq-add-queue-checks.ts ideas <branch> <repoDir> <subject>   exit 19 (EXIT_IDEA_NOT_MOVED) when the subject's `(slug)` idea is still in
 *                                                                   ideas/brainstorm/ on the branch tip; exit 7 (EXIT_NEW_RED) when an ideas/done/*.md the branch adds or
 *                                                                   changes has a `status:` other than `done` (tests/repo/ideas-queue.test.ts would go red after the merge)
 *   tsx mq-add-queue-checks.ts replace <branch> <subject>           rewrites the queued row's subject in place (atomic temp file + rename), prints old and new
 * Both refusals are the merge queue's own rcs, caught in seconds here instead of after a long wait in the queue.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { mqDir } from './mq-dir';
import { isEvidenceOnly } from './merge-queue-evidence-only';
import { ideaNotMovedMessage } from './merge-queue-ideas';
import { lockRootFor, mergeLockBusy } from './merge-queue-pure';
import { EXIT_IDEA_NOT_MOVED, EXIT_NEW_RED, MQ_ADD_USAGE } from './mq-rc';
import { parseQueueLine, queueBranch, queueLine } from './mq-runner-pure';

/** Exit code when `--replace` cannot apply: the branch is not queued, or its row is the one being merged (same value as the already-queued refusal). */
export const REPLACE_REFUSED = 4;

/** done/ files whose `status:` is not `done`. `read` returns the file text on the branch tip. */
export function badDoneStatus(files: readonly string[], read: (f: string) => string): { file: string; status: string }[] {
  return files
    .filter((f) => /^ideas\/done\/[^/]+\.md$/.test(f))
    .map((f) => ({ file: f, status: /^status: (\S+)$/m.exec(read(f))?.[1] ?? '' }))
    .filter((x) => x.status !== 'done');
}

export interface IdeasVerdict { rc: number; message: string }

/** The first queue-time refusal for a branch, or undefined. */
export function ideasVerdict(subject: string, changed: readonly string[], doneFiles: readonly string[], brainstormOnTip: (slug: string) => boolean, read: (f: string) => string): IdeasVerdict | undefined {
  const bad = badDoneStatus(doneFiles, read);
  if (bad.length > 0) {
    return { rc: EXIT_NEW_RED, message: `mq-add: REFUSED (rc=${EXIT_NEW_RED}): ${bad.map((b) => `${b.file} has \`status: ${b.status}\``).join(', ')}; tests/repo/ideas-queue.test.ts needs \`status: done\` in ideas/done/. Fix the front matter (or \`pnpm idea:move <slug> done\`) and commit.` };
  }
  const notMoved = isEvidenceOnly(changed) ? undefined : ideaNotMovedMessage(subject, brainstormOnTip);
  if (notMoved) return { rc: EXIT_IDEA_NOT_MOVED, message: `mq-add: REFUSED (rc=${EXIT_IDEA_NOT_MOVED}): ${notMoved.replace(/^merge:queue: /, '')} For a record-only row use a different WP id in the subject.` };
  return undefined;
}

/** Queue text with `branch`'s row subject replaced in place (position and `--fix` field kept). `inFlight` rows are refused. */
export function replaceSubject(raw: string, branch: string, subject: string, inFlight: (b: string) => boolean): { text: string; old: string } | { error: string } {
  const lines = raw.split('\n').filter((l) => l !== '');
  const i = lines.findIndex((l) => queueBranch(l) === branch);
  if (i < 0) return { error: `mq-add: --replace: ${branch} is not queued` };
  if (inFlight(branch)) return { error: `mq-add: --replace refused: ${branch} is the row being merged right now` };
  const row = parseQueueLine(lines[i] as string);
  lines[i] = queueLine(branch, subject, row.fix).trimEnd();
  return { text: lines.map((l) => `${l}\n`).join(''), old: row.subject };
}

const git = (cwd: string, ...a: string[]): string => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 60_000 });

if (process.argv[1]?.endsWith('mq-add-queue-checks.ts')) {
  const [mode, branch, a3, a4] = process.argv.slice(2);
  try {
    if (mode === 'ideas' && branch && a3 && a4 !== undefined) {
      const lines = (a: string[]): string[] => git(a3, ...a).split('\n').filter(Boolean);
      const changed = lines(['diff', '--name-only', `main...${branch}`, '--']);
      const done = lines(['diff', '--name-only', '--diff-filter=AM', `main...${branch}`, '--', 'ideas/done']);
      const read = (f: string): string => git(a3, 'show', `${branch}:${f}`);
      const brainstorm = (slug: string): boolean => { try { git(a3, 'cat-file', '-e', `${branch}:ideas/brainstorm/${slug}.md`); return true; } catch { return false; } };
      const v = ideasVerdict(a4, changed, done, brainstorm, read);
      if (v) { console.error(v.message); process.exit(v.rc); }
    } else if (mode === 'replace' && branch && a3) {
      const q = process.env.MQ_QUEUE_FILE || join(mqDir(), 'mq.queue');
      const raw = existsSync(q) ? readFileSync(q, 'utf8') : '';
      // The runner merges the head row (or a --fix row) and removes it only afterwards: with the merge lock held the head row is in flight.
      const busy = process.env.MQ_REPLACE_BUSY !== undefined ? process.env.MQ_REPLACE_BUSY === '1' : mergeLockBusy({ root: lockRootFor(resolve(git(process.cwd(), 'rev-parse', '--git-common-dir').trim())) });
      const first = raw.split('\n').find((l) => l !== '');
      const r = replaceSubject(raw, branch, a3, (b) => busy && first !== undefined && queueBranch(first) === b);
      if ('error' in r) { console.error(r.error); process.exit(REPLACE_REFUSED); }
      const tmp = `${q}.replace.tmp`;
      writeFileSync(tmp, r.text);
      if (readFileSync(q, 'utf8') !== raw) { console.error('mq-add: --replace: the queue changed while rewriting; nothing written, retry'); process.exit(1); }
      renameSync(tmp, q);
      console.log(`mq-add: replaced subject of ${branch} in place\n  old: ${r.old}\n  new: ${a3}`);
    } else {
      console.error('usage: mq-add-queue-checks.ts ideas <branch> <repoDir> <subject> | replace <branch> <subject>');
      process.exit(MQ_ADD_USAGE);
    }
  } catch (e) {
    console.error(`mq-add-queue-checks: ${mode} failed: ${e instanceof Error ? e.message : String(e)}`);
    process.exit(1);
  }
}
