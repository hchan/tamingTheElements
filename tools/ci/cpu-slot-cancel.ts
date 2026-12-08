/**
 * cpu-slot cancel check: a gate waiting for a slot is pointless once its branch is already in main or sits in the merge
 * queue (the queue runs its own check). Pure decision plus a git/queue.md-backed probe; never throws (unknown = keep waiting).
 */
import { spawnSync } from 'node:child_process';
import { coordDir, parseQueue, readCoord } from './coord-state';

export interface CancelInput {
  branch: string;
  headSha: string;
  mainSha: string;
  /** HEAD is an ancestor of main. */
  headInMain: boolean;
  queueText: string;
  /** The merge queue's own gate (TTE_CPU_SLOT_QUEUE=1): its branch is in queue.md by design. */
  isQueueCaller: boolean;
}

/** Reason to drop the waiting gate, or undefined to keep waiting. main itself and a branch still at main's tip never cancel. */
export function cancelReason(i: CancelInput): string | undefined {
  if (i.isQueueCaller || !i.branch || i.branch === 'main') return undefined;
  if (i.headInMain && i.headSha !== i.mainSha) return `branch ${i.branch} is already merged into main (gate skipped, not a failure)`;
  if (parseQueue(i.queueText).some((r) => !r.done && r.branch === i.branch)) return `branch ${i.branch} is already in the merge queue`;
  return undefined;
}

const git = (args: string[], cwd: string): { ok: boolean; out: string } => {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  return { ok: r.status === 0, out: r.stdout.trim() };
};

/** Probe for acquireSlot's `cancel`: reads the cwd branch, main and queue.md fresh on every call. */
export function makeCancelProbe(cwd: string, isQueueCaller: boolean): () => string | undefined {
  return () => {
    try {
      const common = git(['rev-parse', '--path-format=absolute', '--git-common-dir'], cwd);
      const main = git(['rev-parse', 'main'], cwd);
      const head = git(['rev-parse', 'HEAD'], cwd);
      if (!common.ok || !main.ok || !head.ok) return undefined;
      return cancelReason({
        branch: git(['branch', '--show-current'], cwd).out, headSha: head.out, mainSha: main.out,
        headInMain: git(['merge-base', '--is-ancestor', 'HEAD', 'main'], cwd).ok,
        queueText: readCoord(coordDir(common.out), 'queue.md'), isQueueCaller,
      });
    } catch { return undefined; }
  };
}
