/**
 * Queue-time freeze note for tools/ci/mq-add.sh: during the nightly window (22:30-07:00 local) or while the PC gate freeze is on,
 * merges are held (rc=13, retried every 120 s) and only --fix rows land. Printing it at queue time stops a held row reading as stuck.
 * CLI: `tsx tools/ci/mq-freeze-note.ts` prints the note (or nothing). Tested by tests/repo/mq-add-freeze-note.test.ts.
 */
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { inQuietHours } from './e2e-red-queue';
import { isFrozen } from './merge-queue-pure';

export function freezeNote(window: boolean, gateFrozen: boolean): string {
  if (!window && !gateFrozen) return '';
  const why = window ? 'the nightly window (22:30-07:00)' : 'the PC gate freeze';
  return `mq-add: merges frozen (${why}${window ? ', until 07:00' : ''}); only --fix merges land, other rows wait (freeze rc=13, retry every 120 s), so a held row is not stuck`;
}

if (import.meta.url === `file://${process.argv[1] ?? ''}`) {
  const common = resolve(spawnSync('git', ['rev-parse', '--git-common-dir'], { encoding: 'utf8' }).stdout.trim());
  const note = freezeNote(inQuietHours(new Date(), 0), isFrozen(common));
  if (note) console.log(note);
}
