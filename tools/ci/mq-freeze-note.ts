/**
 * Queue-time freeze note for tools/ci/mq-add.sh. The ONLY merge freeze is the PC gate freeze (a red gate: isFrozen in merge-queue-pure.ts);
 * merge:queue has no clock window, so the 22:30-07:00 nightly window does NOT hold merges (finding 2026-12-20: non-fix rows landed 04:15-04:41
 * once the gate passed at 04:43 lifted the freeze; the old note wrongly promised a window freeze). The note is printed only under the gate freeze.
 * CLI: `tsx tools/ci/mq-freeze-note.ts` prints the note (or nothing). Tested by tests/repo/mq-add-freeze-note.test.ts.
 */
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { isFrozen } from './merge-queue-pure';

export function freezeNote(gateFrozen: boolean): string {
  if (!gateFrozen) return '';
  return 'mq-add: merges frozen (the PC gate freeze); only --fix merges land, other rows wait (freeze rc=13, retry every 120 s), so a held row is not stuck';
}

if (import.meta.url === `file://${process.argv[1] ?? ''}`) {
  const common = resolve(spawnSync('git', ['rev-parse', '--git-common-dir'], { encoding: 'utf8' }).stdout.trim());
  const note = freezeNote(isFrozen(common));
  if (note) console.log(note);
}
