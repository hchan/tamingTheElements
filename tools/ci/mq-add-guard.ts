// Pure merge-queue add guard: refuse a branch whose idea file is not done, say whether a gate is needed.
// CLI: `tsx tools/ci/mq-add-guard.ts <branch>` prints one line; exit 1 on refuse. Reads `git diff --name-only main...<branch>`.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';

export interface MqAddVerdict {
  refuse: string | null;
  needsGate: boolean;
  nonTestFiles: string[];
  linkNodeModules: boolean;
}

const OPEN_IDEA = /^ideas\/(in-progress|brainstorm)\/./;
const TEST_FILE = /^tests\/|\.(test|spec)\.[cm]?[jt]sx?$/;
const DOC_FILE = /^docs\/|\.md$/;

export function mqAddGuard(changedFiles: string[], nodeModulesEmpty: boolean): MqAddVerdict {
  const open = changedFiles.filter((f) => OPEN_IDEA.test(f));
  const nonTestFiles = changedFiles.filter((f) => !f.startsWith('ideas/') && !TEST_FILE.test(f) && !DOC_FILE.test(f));
  return {
    refuse: open.length ? `idea file not moved to done: ${open.join(', ')}` : null,
    needsGate: nonTestFiles.length > 0,
    nonTestFiles,
    linkNodeModules: nodeModulesEmpty,
  };
}

if (process.argv[1]?.endsWith('mq-add-guard.ts')) {
  const branch = process.argv[2];
  if (!branch) {
    console.error('usage: mq-add-guard.ts <branch>');
    process.exit(2);
  }
  const files = execFileSync('git', ['diff', '--no-renames', '--name-only', '-z', `main...${branch}`], { encoding: 'utf8' }).split('\0').filter(Boolean);
  const empty = !existsSync('node_modules') || readdirSync('node_modules').length === 0;
  const v = mqAddGuard(files, empty);
  console.log(v.refuse ? `REFUSE ${v.refuse}` : `OK gate=${v.needsGate ? 'needed' : 'not-needed'} link-node-modules=${v.linkNodeModules} files=${v.nonTestFiles.join(',')}`);
  process.exit(v.refuse ? 1 : 0);
}
