/** CLI for mq-add.sh: `tsx mq-add-identity-precheck.ts <branch>`. Exit 3 (and a refuse line) when a test the branch adds or changes runs git init without the identity helper. */
import { execFileSync } from 'node:child_process';
import { exitUsage } from '../assets/bake-rig-args';
import { filesMissingIdentity, isIdentityChecked } from './git-fixture-identity-pure';

const args = process.argv.slice(2);
if (args.length !== 1 || (args[0] ?? '').startsWith('--')) exitUsage('mq-add-identity-precheck.ts <branch>');
const branch = args[0] ?? '';
const git = (a: string[]): string => execFileSync('git', a, { encoding: 'utf8', timeout: 30_000, maxBuffer: 64 * 1024 * 1024 });

const changed = git(['diff', '--name-only', '--diff-filter=AM', `main...${branch}`]).split('\n').filter(isIdentityChecked);
const files = changed.map((name) => ({ name, text: git(['show', `${branch}:${name}`]) }));
const bad = filesMissingIdentity(files)[0];
if (bad) {
  console.error(`mq-add: refuse ${branch}: ${bad} runs git init without the identity helper`);
  process.exit(3);
}
