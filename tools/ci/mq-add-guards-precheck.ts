/** CLI for mq-add.sh: `tsx mq-add-guards-precheck.ts <branch>` (cwd = the branch worktree). Exit 85 (MQ_ADD_TOUCHED_GUARDS) when a touched tests/repo guard is red; MQ_ADD_SKIP_GUARDS=1 skips; capped at 60 s. */
import { execFileSync, spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exitUsage } from '../assets/bake-rig-args';
import { MQ_ADD_TOUCHED_GUARDS } from './mq-rc';
import { guardList, guardsRefusal } from './mq-add-guards-precheck-pure';
import { queueTestEnv } from './mq-test-env';

const args = process.argv.slice(2);
if (args.length !== 1 || (args[0] ?? '').startsWith('--')) exitUsage('mq-add-guards-precheck.ts <branch>');
const branch = args[0] ?? '';
const root = join(fileURLToPath(import.meta.url), '..', '..', '..');
const CAP_MS = 60_000;

function run(): void {
  if (process.env.MQ_ADD_SKIP_GUARDS === '1') return;
  let files: string[];
  let mapped: string[];
  try {
    files = execFileSync('git', ['diff', '--name-only', `main...${branch}`, '--'], { encoding: 'utf8', timeout: 30_000 }).split('\n').filter(Boolean);
    mapped = execFileSync(join(root, 'node_modules/.bin/tsx'), [join(root, 'tools/ci/guards-for-files.ts'), 'main', ...files], { encoding: 'utf8', timeout: 30_000 }).split('\n').filter(Boolean);
  } catch { return; } // cannot map: never block queueing on the precheck itself
  const list = guardList(mapped).filter((t) => spawnSync('test', ['-f', t], { timeout: 5_000 }).status === 0);
  if (list.length === 0) return;
  const r = spawnSync(join(root, 'node_modules/.bin/vitest'), ['run', '--project', 'repo', ...list], { encoding: 'utf8', timeout: CAP_MS, maxBuffer: 64 * 1024 * 1024, env: queueTestEnv() });
  const timedOut = r.error !== undefined || r.status === null;
  const msg = guardsRefusal(branch, { timedOut, exitCode: r.status ?? 1, output: `${r.stdout}\n${r.stderr}` });
  if (msg) { console.error(msg); process.exit(MQ_ADD_TOUCHED_GUARDS); }
}
run();
