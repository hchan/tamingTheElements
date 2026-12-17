/** CLI for mq-add.sh: `tsx mq-add-test-delete-hint.ts <branch> <tip subject>`, deleted file names on stdin. Prints the hint or nothing. */
import { readFileSync } from 'node:fs';
import { testDeleteHint } from './mq-add-test-delete-pure';

const [branch, tip] = process.argv.slice(2);
if (branch && tip !== undefined) {
  const deleted = readFileSync(0, 'utf8').split('\n').filter(Boolean);
  const hint = testDeleteHint(branch, deleted, tip);
  if (hint) console.error(hint);
}
