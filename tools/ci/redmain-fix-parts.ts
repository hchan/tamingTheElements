/**
 * Helpers split out of redmain-fix.ts (no behaviour change): redmain-status.json read/write, the suspect list since the last green,
 * and the culprit bisect. All take injected `git`/`run`, so tests stay pure. Re-exported from redmain-fix.ts.
 */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { LandDeps } from './nightly-fix-land';
import { noPushEnv, RERUN_TIMEOUT_MS } from './nightly-fix-logic';
import { bisectRedMain } from './redmain-bisect';
import type { Suspect } from './red-triage';
import { EMPTY_REDMAIN, isAutomationSubject, parseRedmainStatus, probeArgv, STATUS_NAME, type RedmainStatus } from './redmain-fix-logic';
import { MAX_ROUNDS, type Culprit } from './redmain-state';

export type Git = (cwd: string, ...a: string[]) => { code: number; stdout: string; stderr: string };
export type RunFn = (cmd: string, args: readonly string[], cwd: string, env: LandDeps['env'], timeoutMs?: number) => { code: number; stdout: string; stderr: string; signal?: string | undefined; timedOut?: boolean };
export type BisectDeps = { repo: string; env: LandDeps['env']; run: RunFn };

export const readRedmainStatus = (dir: string): RedmainStatus => {
  const file = join(dir, STATUS_NAME);
  let raw: string;
  try {
    raw = readFileSync(file, 'utf8');
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return { ...EMPTY_REDMAIN };
    return unreadable(file, (e as Error).message);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (e) {
    return unreadable(file, (e as Error).message);
  }
  if (!parsed || typeof parsed !== 'object' || (parsed as { schema?: unknown }).schema !== 1) return unreadable(file, 'wrong schema');
  return parseRedmainStatus(parsed);
};
/** A status that exists but cannot be read is NEVER idle round 0 (that bypassed the round cap): loud, needs-human, rounds at the cap. */
const unreadable = (file: string, msg: string): RedmainStatus => {
  const reason = `redmain-status.json unreadable: ${msg}`;
  process.stderr.write(`RED redmain:fix ${reason} (${file})\n`);
  return { ...EMPTY_REDMAIN, state: 'needs-human', rounds: MAX_ROUNDS, reason };
};
export function writeRedmainStatus(dir: string, s: RedmainStatus): void {
  mkdirSync(dir, { recursive: true });
  const tmp = join(dir, `${STATUS_NAME}.tmp`);
  writeFileSync(tmp, `${JSON.stringify(s, null, 2)}\n`);
  renameSync(tmp, join(dir, STATUS_NAME));
}

/** Commits lastGreen..sha with the files each touched (first-parent merges included). */
export function suspectsSince(repo: string, lastGreen: string | null, sha: string, git: Git): Suspect[] {
  if (!lastGreen || !sha) return [];
  const out = git(repo, 'log', '--first-parent', '-m', '--name-only', '--format=@@%H%x09%s', `${lastGreen}..${sha}`).stdout;
  const res: Suspect[] = [];
  for (const l of out.split('\n').map((x) => x.trim()).filter(Boolean)) {
    if (l.startsWith('@@')) {
      const [h = '', ...subj] = l.slice(2).split('\t');
      res.push({ sha: h, subject: subj.join('\t'), files: [] });
    } else (res[res.length - 1]?.files as string[] | undefined)?.push(l);
  }
  return res;
}


/** Culprit search; a string result is a reason to stop (`flaky...` or a needs-human reason). */
export function bisect(d: BisectDeps, lastGreen: string, red: string, files: readonly string[], git: Git): Culprit | string {
  if (!lastGreen) return 'no last-green sha to bisect from';
  const probeEnv = noPushEnv(d.env);
  const r = bisectRedMain({
    repo: d.repo, worktree: join(d.repo, '.claude', 'worktrees', 'redmain-bisect'), lastGreen, red, failingFiles: files,
    run: (args, cwd) => {
      const x = d.run('git', ['--no-optional-locks', ...args], cwd, d.env);
      return { code: x.code, stdout: x.stdout };
    },
    probe: (_sha, wtp) => {
      d.run('corepack', ['pnpm', 'install', '--frozen-lockfile', '--prefer-offline'], wtp, probeEnv, RERUN_TIMEOUT_MS);
      let any: 'pass' | 'fail' | 'skip' = 'pass';
      for (const f of files) {
        const p = probeArgv(f);
        if (!p) return 'skip';
        const x = d.run(p.argv[0] ?? '', p.argv.slice(1), wtp, { ...probeEnv, ...p.env }, RERUN_TIMEOUT_MS);
        if (x.code === 1) any = 'fail';
        else if (x.code !== 0) return 'skip';
      }
      return any;
    },
  });
  if (r.kind === 'flaky') return `flaky: ${r.reason}`;
  if (r.kind === 'inconclusive') return `bisect inconclusive: ${r.reason}`;
  const mt = git(d.repo, 'merge-tree', '--write-tree', `--merge-base=${r.culprit}`, red, `${r.culprit}^1`);
  return {
    sha: r.culprit, subject: r.subject, paths: r.paths, isRevert: /^Revert /.test(r.subject), fromAutomation: isAutomationSubject(r.subject),
    singleMerge: r.singleMerge, interacting: r.interacting, revertApplies: mt.code === 0,
  };
}

