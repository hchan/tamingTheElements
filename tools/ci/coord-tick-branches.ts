// Finished-agent noise filter for coord:tick: classifies worktree-agent-* branches so the coordinator stops hand-checking
// `git rev-list --count main..branch`. Pure helper (agentBranchLines) plus a git-backed collector.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

export interface AgentBranch {
  branch: string;
  worktreeExists: boolean;
  clean: boolean;
  /** Commits ahead of main (`git rev-list --count main..branch`). */
  ahead: number;
  /** `.scratch/builder-result.txt` exists in the worktree. */
  hasResult: boolean;
  /** The result file says `failing first: MISSING` (no failing-first proof recorded). */
  failingFirstMissing?: boolean;
  /** The first command that failed while reading this branch (its state is unknown); absent when all succeeded. */
  gitFailed?: string;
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
  const why = [...(b.gitFailed ? [`git failed: ${b.gitFailed}`] : []), ...(!b.clean ? ['dirty'] : []), ...(b.ahead > 0 && !b.hasResult ? [`${String(b.ahead)} ahead, no builder-result.txt`] : []), ...(b.failingFirstMissing ? ['failing first MISSING'] : [])];
  return why.join(', ');
}

/** `nothing to merge: a, b`, `ready to merge: a (2 ahead)`, then one `needs look: <branch> (<reason>)` line per dirty or unreported worktree (first BRANCH_LIST_MAX, then a +N more line). */
export function agentBranchLines(input: AgentBranch[] | AgentBranchError): string[] {
  if (!Array.isArray(input)) return [`RED agent branches: git worktree list failed: ${input.error}`];
  const rows = input;
  const agents = rows.filter((b) => b.branch.startsWith('worktree-agent-') && b.worktreeExists);
  const nothing = agents.filter((b) => b.clean && b.ahead === 0 && !b.gitFailed).map((b) => b.branch);
  const ready = agents.filter((b) => b.ahead > 0 && b.hasResult && !b.failingFirstMissing).map((b) => `${b.branch} (${String(b.ahead)} ahead)`);
  const look = agents.filter((b) => needsLookReason(b) !== '').map((b) => `needs look: ${b.branch} (${needsLookReason(b)})`);
  const lookLines = look.length <= BRANCH_LIST_MAX ? look : [...look.slice(0, BRANCH_LIST_MAX), `needs look: +${String(look.length - BRANCH_LIST_MAX)} more`];
  return [
    ...(nothing.length > 0 ? [`nothing to merge: ${list(nothing)}`] : []),
    ...(ready.length > 0 ? [`ready to merge: ${list(ready)}`] : []),
    ...lookLines,
  ];
}

/** Runs a command; `ok` is false when it exits non-zero or cannot start. */
export type GitRunner = (args: string[], cwd?: string) => { ok: boolean; out: string; err?: string };

const run: GitRunner = (args, cwd) => {
  const p = spawnSync('git', args, { encoding: 'utf8', cwd });
  if (p.status === 0) return { ok: true, out: p.stdout };
  const first = (p.stderr || '').split('\n').find((l) => l.trim() !== '') ?? p.error?.message ?? `exit ${String(p.status)}`;
  return { ok: false, out: '', err: first };
};

const readResult = (p: string): string => {
  try {
    return readFileSync(p, 'utf8');
  } catch {
    return '';
  }
};

/** Reads worktree-agent-* worktrees from the porcelain worktree list (of the repo at cwd, default the process cwd). An empty list means git succeeded with none; a git failure returns `{ error }`. A failed per-branch call marks the branch gitFailed, never clean or 0 ahead. */
export function collectAgentBranches(cwd?: string, runner: GitRunner = run): AgentBranch[] | AgentBranchError {
  const wl = runner(['worktree', 'list', '--porcelain'], cwd);
  if (!wl.ok) return { error: wl.err?.trim() || 'git worktree list failed' };
  const rows: AgentBranch[] = [];
  for (const block of wl.out.split('\n\n')) {
    const path = /^worktree (.+)$/m.exec(block)?.[1];
    const branch = /^branch refs\/heads\/(worktree-agent-.+)$/m.exec(block)?.[1];
    if (!path || !branch) continue;
    const worktreeExists = existsSync(path);
    let gitFailed: string | undefined;
    const tryRun = (args: string[], at?: string): string => {
      const r = runner(args, at);
      if (!r.ok) gitFailed ??= `git ${args.join(' ')}`;
      return r.out;
    };
    const status = worktreeExists ? tryRun(['status', '--porcelain'], path) : '';
    const count = tryRun(['rev-list', '--count', `main..${branch}`], cwd);
    const resultPath = `${path}/.scratch/builder-result.txt`;
    const hasResult = worktreeExists && existsSync(resultPath);
    const failingFirstMissing = hasResult && /^failing first:\s*MISSING\b/im.test(readResult(resultPath));
    rows.push({
      branch,
      worktreeExists,
      clean: worktreeExists && status.trim() === '',
      ahead: Number(count.trim()) || 0,
      hasResult,
      ...(failingFirstMissing ? { failingFirstMissing } : {}),
      ...(gitFailed ? { gitFailed } : {}),
    });
  }
  return rows;
}
