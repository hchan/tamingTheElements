// Finished-agent noise filter for coord:tick: classifies worktree-agent-* branches so the coordinator stops hand-checking
// `git rev-list --count main..branch`. Pure helper (agentBranchLines) plus a git-backed collector.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

export interface AgentBranch {
  branch: string;
  worktreeExists: boolean;
  clean: boolean;
  /** Commits ahead of main (`git rev-list --count main..branch`). */
  ahead: number;
  /** `.scratch/builder-result.txt` exists in the worktree. */
  hasResult: boolean;
}

export const BRANCH_LIST_MAX = 4;

const list = (items: string[]): string =>
  items.length <= BRANCH_LIST_MAX ? items.join(', ') : `${items.slice(0, BRANCH_LIST_MAX).join(', ')}, +${String(items.length - BRANCH_LIST_MAX)} more`;

/** At most two lines: `nothing to merge: a, b` and `ready to merge: a (2 ahead), b (1 ahead)`; empty when neither applies. */
export function agentBranchLines(rows: AgentBranch[]): string[] {
  const agents = rows.filter((b) => b.branch.startsWith('worktree-agent-') && b.worktreeExists);
  const nothing = agents.filter((b) => b.clean && b.ahead === 0).map((b) => b.branch);
  const ready = agents.filter((b) => b.ahead > 0 && b.hasResult).map((b) => `${b.branch} (${String(b.ahead)} ahead)`);
  return [
    ...(nothing.length > 0 ? [`nothing to merge: ${list(nothing)}`] : []),
    ...(ready.length > 0 ? [`ready to merge: ${list(ready)}`] : []),
  ];
}

const run = (args: string[], cwd?: string): string => {
  const p = spawnSync('git', args, { encoding: 'utf8', cwd });
  return p.status === 0 ? p.stdout : '';
};

/** Reads worktree-agent-* worktrees from the porcelain worktree list. */
export function collectAgentBranches(): AgentBranch[] {
  const rows: AgentBranch[] = [];
  for (const block of run(['worktree', 'list', '--porcelain']).split('\n\n')) {
    const path = /^worktree (.+)$/m.exec(block)?.[1];
    const branch = /^branch refs\/heads\/(worktree-agent-.+)$/m.exec(block)?.[1];
    if (!path || !branch) continue;
    const worktreeExists = existsSync(path);
    rows.push({
      branch,
      worktreeExists,
      clean: worktreeExists && run(['status', '--porcelain'], path).trim() === '',
      ahead: Number(run(['rev-list', '--count', `main..${branch}`]).trim()) || 0,
      hasResult: worktreeExists && existsSync(`${path}/.scratch/builder-result.txt`),
    });
  }
  return rows;
}
