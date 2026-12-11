import { changedBetween, snapshotTracked } from './tracked-write-guard';

// globalSetup of the repo project: fails the run in teardown when a tracked file was written during it.
export default function setup(): () => void {
  const root = process.env['TTE_TRACKED_GUARD_ROOT'] ?? process.cwd();
  const before = snapshotTracked(root);
  return () => {
    const changed = changedBetween(before, snapshotTracked(root));
    if (changed.length > 0) {
      throw new Error(`tracked-write-guard: the test run changed tracked files: ${changed.join(', ')}`);
    }
  };
}
