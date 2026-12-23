/** CLI for mq-add.sh: `tsx mq-add-rolled-back-carry.ts <branch>`. Exit 83 (MQ_ADD_ROLLED_BACK_CARRY) when the branch diff carries file content of a merge the queue rolled back. */
import { execFileSync } from 'node:child_process';
import { exitUsage } from '../assets/bake-rig-args';
import { MQ_ADD_ROLLED_BACK_CARRY } from './mq-rc';
import { carriedFromRolledBack, carryMessage, parseDiffTreeBlobs, type RolledBackChange } from './mq-add-rolled-back-carry-pure';
import { mergeMadeShas, parseReflog } from './rolled-back-merges';

const args = process.argv.slice(2);
if (args.length !== 1 || (args[0] ?? '').startsWith('--')) exitUsage('mq-add-rolled-back-carry.ts <branch>');
const branch = args[0] ?? '';
const git = (a: string[]): string => execFileSync('git', a, { encoding: 'utf8', timeout: 60_000, maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
const RECENT = 400; // newest reflog entries only: older rollbacks are long out of every live branch

function run(): void {
  if (process.env.MQ_ADD_ALLOW_ROLLED_BACK_CARRY === '1') return;
  let candidates: string[];
  try { candidates = mergeMadeShas(parseReflog(git(['reflog', 'show', '--format=%H%x09%gs', `-n${String(RECENT)}`, 'refs/heads/main', '--']))); } catch { return; }
  if (candidates.length === 0) return;
  const branchBlobs: Record<string, string> = {};
  try {
    const names = git(['diff', '--name-only', `main...${branch}`, '--']).split('\n').filter(Boolean);
    for (const f of names) { try { branchBlobs[f] = git(['rev-parse', `${branch}:${f}`]).trim(); } catch { /* deleted on the branch */ } }
  } catch { return; }
  if (Object.keys(branchBlobs).length === 0) return;
  const onMain = new Set(git(['rev-list', '--merges', '-n2000', 'main', '--']).split('\n').filter(Boolean));
  const rolledBack: RolledBackChange[] = [];
  for (const sha of candidates.filter((s) => !onMain.has(s))) {
    try {
      const blobs = parseDiffTreeBlobs(git(['diff-tree', '-r', '--no-renames', `${sha}^1`, sha]));
      rolledBack.push({ sha, subject: git(['log', '-1', '--format=%s', sha, '--']).trim(), blobs });
    } catch { /* object gone: nothing to compare */ }
  }
  const hits = carriedFromRolledBack(rolledBack, branchBlobs);
  if (hits.length > 0) { console.error(carryMessage(branch, hits)); process.exit(MQ_ADD_ROLLED_BACK_CARRY); }
}
run();
