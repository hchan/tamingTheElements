/** Pure argument and message helpers of tools/ci/merge-queue.ts (re-exported there; no behaviour of its own). */
import { EXIT_HEAD_NOT_MAIN } from './mq-rc';

export const TRAILER = `Co-Authored-By: Claude Sonnet 5.5 <noreply${'@'}anthropic.com>`;

/** Exactly one leading "Merge " whatever the caller passed (case-sensitive; "Merger ..." is untouched). */
export function mergeMessage(subject: string): string {
  return `Merge ${subject.replace(/^(Merge )+/, '')}\n\n${TRAILER}`;
}

export interface Args {
  branch: string;
  subject: string;
  cleanup: boolean;
  keepWorktree: boolean;
  timeoutSec: number;
  fix: boolean;
  allowStale: boolean;
}
export function parseArgs(argv: readonly string[]): Args | undefined {
  const pos: string[] = [];
  let cleanup = false;
  let keepWorktree = false;
  let fix = false;
  let allowStale = false;
  let timeoutSec = 1800;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i] as string;
    if (a === '--cleanup') cleanup = true;
    else if (a === '--keep-worktree') keepWorktree = true;
    else if (a === '--fix') fix = true;
    else if (a === '--allow-stale') allowStale = true;
    else if (a === '--timeout') {
      const v = argv[++i];
      timeoutSec = v !== undefined && /^\d+$/.test(v) ? Number(v) : NaN;
    }
    else pos.push(a);
  }
  if (pos.length !== 2 || !(Number.isFinite(timeoutSec) && timeoutSec > 0)) return undefined;
  return { branch: pos[0] as string, subject: pos[1] as string, cleanup, keepWorktree, timeoutSec, fix, allowStale };
}

export { EXIT_HEAD_NOT_MAIN };

/** Refusal text when the checkout the queue merges into is not on `main` (undefined when fine; `head` is empty when detached). */
export function headNotMainMessage(head: string): string | undefined {
  if (head === 'main') return undefined;
  return `merge:queue: refusing to merge: HEAD is ${head === '' ? 'detached' : `'${head}'`}, not 'main' (the queue merges into the checked-out branch). Check out main in the main checkout; the branch is untouched.`;
}
