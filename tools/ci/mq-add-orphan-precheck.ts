/** CLI for mq-add.sh: `tsx mq-add-orphan-precheck.ts <branch>`. Exit 82 (MQ_ADD_ORPHAN_SPEC) with a refuse line when the branch adds an e2e spec the orphan rule would count. */
import { execFileSync } from 'node:child_process';
import { exitUsage } from '../assets/bake-rig-args';
import { MQ_ADD_ORPHAN_SPEC } from './mq-rc';
import { orphanPrecheck, orphanPrecheckMessage, type TreeView } from './mq-add-orphan-precheck-pure';
import { SPEC_RE } from './touched-specs-match';

const args = process.argv.slice(2);
if (args.length !== 1 || (args[0] ?? '').startsWith('--')) exitUsage('mq-add-orphan-precheck.ts <branch>');
const branch = args[0] ?? '';
const git = (a: string[]): string => execFileSync('git', a, { encoding: 'utf8', timeout: 30_000, maxBuffer: 64 * 1024 * 1024 });

function view(ref: string): TreeView | undefined {
  const files = git(['ls-tree', '-r', '--name-only', ref]).split('\n');
  const specs = files.filter((f) => f.startsWith('tests/e2e/') && SPEC_RE.test(f)).map((f) => f.slice('tests/e2e/'.length));
  const src = files.filter((f) => f.startsWith('src/') && /\.(ts|css)$/.test(f));
  if (!files.includes('tools/ci/touched-specs.json')) return undefined; // no rules file on this ref (fixture repo): nothing to check
  return { specs, src, rules: JSON.parse(git(['show', `${ref}:tools/ci/touched-specs.json`])) as TreeView['rules'] };
}

const mainView = view('main');
const branchView = view(branch);
if (mainView && branchView && branchView.specs.some((s) => !mainView.specs.includes(s))) {
  const r = orphanPrecheck(mainView, branchView);
  if (r.refuse) {
    console.error(orphanPrecheckMessage(branch, r.added, r.total));
    process.exit(MQ_ADD_ORPHAN_SPEC);
  }
}
