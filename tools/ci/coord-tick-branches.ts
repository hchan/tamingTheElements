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

/** Marker returned instead of a list when `git worktree list` fails (so the failure is not mistaken for "no agent worktrees"). */
export interface AgentBranchError {
  error: string;
}

export const BRANCH_LIST_MAX = 4;

const list = (items: string[]): string =>
  items.length <= BRANCH_LIST_MAX ? items.join(', ') : `${items.slice(0, BRANCH_LIST_MAX).join(', ')}, +${String(items.length - BRANCH_LIST_MAX)} more`;

/** Why a worktree needs a human look: dirty, or commits ahead of main with no builder result; empty when neither. */
export function needsLookReason(b: AgentBranch): string {
  const why = [...(!b.clean ? ['dirty'] : []), ...(b.ahead > 0 && !b.hasResult ? [`${String(b.ahead)} ahead, no builder-result.txt`] : [])];
  return why.join(', ');
}

/** `nothing to merge: a, b`, `ready to merge: a (2 ahead)`, then one `needs look: <branch> (<reason>)` line per dirty or unreported worktree (first BRANCH_LIST_MAX, then a +N more line). */
export function agentBranchLines(input: AgentBranch[] | AgentBranchError): string[] {
  if (!Array.isArray(input)) return [`RED agent branches: git worktree list failed: ${input.error}`];
  const rows = input;
  const agents = rows.filter((b) => b.branch.startsWith('worktree-agent-') && b.worktreeExists);
  const nothing = agents.filter((b) => b.clean && b.ahead === 0).map((b) => b.branch);
  const ready = agents.filter((b) => b.ahead > 0 && b.hasResult).map((b) => `${b.branch} (${String(b.ahead)} ahead)`);
  const look = agents.filter((b) => needsLookReason(b) !== '').map((b) => `needs look: ${b.branch} (${needsLookReason(b)})`);
  const lookLines = look.length <= BRANCH_LIST_MAX ? look : [...look.slice(0, BRANCH_LIST_MAX), `needs look: +${String(look.length - BRANCH_LIST_MAX)} more`];
  return [
    ...(nothing.length > 0 ? [`nothing to merge: ${list(nothing)}`] : []),
    ...(ready.length > 0 ? [`ready to merge: ${list(ready)}`] : []),
    ...lookLines,
  ];
}

const run = (args: string[], cwd?: string): string => {
  const p = spawnSync('git', args, { encoding: 'utf8', cwd });
  return p.status === 0 ? p.stdout : '';
};

/** Reads worktree-agent-* worktrees from the porcelain worktree list (of the repo at cwd, default the process cwd). An empty list means git succeeded with none; a git failure returns `{ error }`. */
export function collectAgentBranches(cwd?: string): AgentBranch[] | AgentBranchError {
  const wl = spawnSync('git', ['worktree', 'list', '--porcelain'], { encoding: 'utf8', cwd });
  if (wl.status !== 0) {
    const first = (wl.stderr || '').split('\n').find((l) => l.trim() !== '') ?? wl.error?.message ?? `exit ${String(wl.status)}`;
    return { error: first.trim() };
  }
  const rows: AgentBranch[] = [];
  for (const block of wl.stdout.split('\n\n')) {
    const path = /^worktree (.+)$/m.exec(block)?.[1];
    const branch = /^branch refs\/heads\/(worktree-agent-.+)$/m.exec(block)?.[1];
    if (!path || !branch) continue;
    const worktreeExists = existsSync(path);
    rows.push({
      branch,
      worktreeExists,
      clean: worktreeExists && run(['status', '--porcelain'], path).trim() === '',
      ahead: Number(run(['rev-list', '--count', `main..${branch}`], cwd).trim()) || 0,
      hasResult: worktreeExists && existsSync(`${path}/.scratch/builder-result.txt`),
    });
  }
  return rows;
}
