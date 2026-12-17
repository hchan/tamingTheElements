/** CLI for mq-add.sh: `tsx mq-add-test-delete-hint.ts <branch> <tip subject>`, deleted file names on stdin. Prints the hint or nothing. */
import { readFileSync } from 'node:fs';
import { exitUsage } from '../assets/bake-rig-args';
import { testDeleteHint } from './mq-add-test-delete-pure';

const USAGE = 'mq-add-test-delete-hint.ts <branch> <tip subject> (deleted file names on stdin)';
const args = process.argv.slice(2);
// Takes positionals, so rejectArgs (no-argument scripts) does not fit; same helper family, reject any unknown --flag or wrong arity.
if (args.length !== 2 || args.some((a) => a.startsWith('--'))) exitUsage(USAGE);
const [branch, tip] = args;
if (branch && tip !== undefined) {
  const deleted = readFileSync(0, 'utf8').split('\n').filter(Boolean);
  const hint = testDeleteHint(branch, deleted, tip);
  if (hint) console.error(hint);
}
