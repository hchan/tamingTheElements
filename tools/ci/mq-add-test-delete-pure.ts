import { deletedTestsMessage } from './merge-queue-pure';

/**
 * One-line refusal for mq-add: undefined when the branch deletes no test file or its tip subject already says
 * split/delete/remove/drop/move; else how to amend the tip so merge:queue does not refuse with rc=9.
 * Reuses the runner's own rule (deletedTestsMessage) so the two cannot drift.
 */
export function testDeleteHint(branch: string, deleted: readonly string[], tipSubject: string): string | undefined {
  if (deletedTestsMessage(branch, deleted, tipSubject) === undefined) return undefined;
  return `mq-add: REFUSED ${branch} deletes test files and the tip subject lacks split/delete/remove/drop/move, so the runner would drop it with rc=9 (exit 9, NOT queued); amend first: git -C <worktree> commit --amend -m "Split ${tipSubject}"`;
}
