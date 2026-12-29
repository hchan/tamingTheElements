/**
 * Skips the post-merge tests/repo run of `merge:queue` when the merge's git tree already passed the full gate on the PC
 * (merge-queue-reuses-pc-pass-1228). Two records count: a `gate-commit`, `pc`, `ok`, `full` row of the evidence ledger, and the branch
 * worktree's check:builder result of a PC `gate:commit`. Trees are compared by `git rev-parse <sha>^{tree}`. Fails closed: anything
 * missing, unreadable, red or ambiguous gives no pass, and the tests run.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CHECK_BUILDER_RESULT_FILE, type CheckBuilderResult } from './check-builder-result';
import { defaultEvidencePath, readEvidenceCounted } from './evidence';
import { worktreePath } from './merge-queue-worktree';

export interface PcPass { sha: string; tree: string; at: string; record: string }

export interface PcPassInput {
  gitCommonDir: string;
  mergeSha: string;
  /** The merged branch's worktree; undefined when it has none. */
  worktree: string | undefined;
  /** Tree of a commit; undefined when git cannot say. */
  treeOf: (sha: string) => string | undefined;
}

const FULL_SHA = /^[0-9a-f]{40}$/;
const PC_RAN = /^gate ran on: PC \(job [^,)]+, [^)]*\) -> exit (\d+)$/;

/** The check:builder record: `ok` for a PC pass of the commit it submitted, `red` for a PC failure; undefined for anything else. */
function builderRun(worktree: string): { sha: string; at: string; ok: boolean } | undefined {
  let r: Partial<CheckBuilderResult>;
  try {
    r = JSON.parse(readFileSync(join(worktree, CHECK_BUILDER_RESULT_FILE), 'utf8')) as Partial<CheckBuilderResult>;
  } catch {
    return undefined;
  }
  const { sha, jobSha, finishedAt, gateRanOn } = r;
  if (typeof sha !== 'string' || !FULL_SHA.test(sha) || typeof finishedAt !== 'string' || Number.isNaN(Date.parse(finishedAt))) return undefined;
  const rc = typeof gateRanOn === 'string' ? PC_RAN.exec(gateRanOn)?.[1] : undefined;
  // `sha` is HEAD when the run ended, `jobSha` what the PC job was given: a commit made during the wait makes them differ.
  if (rc === undefined || typeof jobSha !== 'string' || jobSha.length < 7 || !sha.startsWith(jobSha)) return undefined;
  return { sha, at: finishedAt, ok: rc === '0' && r.exit === 0 };
}

/** The newest recorded PC pass of the full gate on the merge's exact tree, or undefined (run the tests). */
export function findPcPass(i: PcPassInput): PcPass | undefined {
  const tree = i.treeOf(i.mergeSha);
  if (!tree) return undefined;
  const { rows, torn } = readEvidenceCounted(defaultEvidencePath(i.gitCommonDir));
  if (torn) return undefined; // a lost row may have been the red one
  const gate = rows.filter((r) => r.check === 'gate-commit' && r.ranOn === 'pc' && r.tree === tree);
  if (gate.some((r) => r.verdict === 'red')) return undefined;
  const built = i.worktree === undefined ? undefined : builderRun(i.worktree);
  const sameTree = (sha: string): boolean => FULL_SHA.test(sha) && i.treeOf(sha) === tree;
  if (built && !built.ok && sameTree(built.sha)) return undefined;
  const passes: PcPass[] = gate
    .filter((r) => r.verdict === 'ok' && r.coverage === 'full' && sameTree(r.sha))
    .map((r) => ({ sha: r.sha, tree, at: r.at, record: `evidence ledger, ${r.logRef}` }));
  if (built?.ok && sameTree(built.sha)) passes.push({ sha: built.sha, tree, at: built.at, record: 'check:builder result of the branch worktree' });
  return passes.sort((a, b) => a.at.localeCompare(b.at)).at(-1);
}

export const pcPassLine = (p: PcPass): string =>
  `tests/repo skipped: tree ${p.tree} already passed the full gate:commit on the PC (commit ${p.sha}, ${p.at}; ${p.record})`;

/** findPcPass wired to the repo at `root`; any error means no pass. */
export function pcPassForMerge(root: string, gitCommonDir: string, mergeSha: string, branch: string): PcPass | undefined {
  try {
    const treeOf = (sha: string): string | undefined => {
      try {
        return execFileSync('git', ['rev-parse', '--verify', `${sha}^{tree}`], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 30_000 }).trim();
      } catch {
        return undefined;
      }
    };
    return findPcPass({ gitCommonDir, mergeSha, worktree: worktreePath(branch, root), treeOf });
  } catch (e) {
    console.error(`merge:queue: could not read the PC pass records, running tests/repo: ${e instanceof Error ? e.message : String(e)}`);
    return undefined;
  }
}
