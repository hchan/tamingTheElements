import { EXIT_STALE_FORK, MAX_FORK_BEHIND } from './merge-queue-pure';

/** Exit code mq-add uses when it refuses a stale fork early (same as merge:queue's stale-fork rc). */
export const EXIT_FORK_TOO_FAR = EXIT_STALE_FORK;

/**
 * Early stale-fork refusal for mq-add: undefined when the branch is within the runner's limit (or `--allow-stale` is set),
 * else the "rebase first" message with the rebase command.
 */
export function forkPrecheck(branch: string, behind: number, allowStale: boolean, max = MAX_FORK_BEHIND): string | undefined {
  if (allowStale || behind <= max) return undefined;
  return `refused ${branch}: forked ${String(behind)} first-parent commits behind main (limit ${String(max)}); rebase first: git checkout ${branch} && git rebase main (or pass --allow-stale)`;
}
