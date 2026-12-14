/**
 * Re-verify runner (push-deadline t2): `tsx tools/ci/red-reverify-run.ts [--deadline] [--dry-run]` (pnpm reverify:reds).
 * Plans with reverifyPlan, checks S out detached in `<main checkout>/.scratch/reverify-wt`, runs the red spec files through the e2e router
 * `--pc-only` (never the Mac: TTE_ALLOW_MAC_E2E, TTE_E2E_LOCAL and CI are stripped), and appends an `e2e-specs` evidence row.
 * Verdict ok only for a PC run whose headSha is S (runSha is a same-tree snapshot, recorded in logRef) and exit 0; exit 1 on the PC is red (knownRed when the result says so, which is what the
 * evidence rule accepts). Everything else (Mac, exit 99/94, another sha) is a `not-run` row. Status: `<git common dir>/tte-gate/reverify-status.json`.
 * Tests: tests/repo/red-reverify-run.test.ts (fake deps).
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { classify, type E2eResult } from './e2e-result';
import { appendEvidence, defaultEvidencePath, readEvidence, type EvidenceRow } from './evidence';
import { gitCommonDirOrExit } from './git-common-dir';
import { readStatus } from './nightly-e2e';
import { readPcStatus } from './nightly-case-a';
import { osLocalMinutes } from './os-local-clock';
import { reverifyPlan, type ReverifyPlan } from './red-reverify';
import type { Verdict } from './result';

export const REVERIFY_WT_REL = join('.scratch', 'reverify-wt');
export const STRIPPED_ENV = ['TTE_ALLOW_MAC_E2E', 'TTE_E2E_LOCAL', 'CI'] as const;

export interface RunDeps {
  /** Main checkout root (parent of the git common dir). */
  repo: string;
  env: NodeJS.ProcessEnv;
  now: () => Date;
  localMinutes: () => number;
  readNightly: () => { state: string; sha: string; unrecorded: readonly { file: string }[] } | undefined;
  readLastGreen: () => string | null;
  readEvidence: () => EvidenceRow[];
  appendEvidence: (row: EvidenceRow) => void;
  git: (args: string[], cwd: string) => { code: number; stdout: string };
  run: (cmd: string, args: string[], cwd: string, env: NodeJS.ProcessEnv) => number;
  readResult: (wt: string) => Pick<E2eResult, 'runSha' | 'headSha' | 'machine' | 'knownRed' | 'verdict'> | undefined;
  writeStatus: (s: ReverifyStatus) => void;
  out: (s: string) => void;
}

export interface ReverifyStatus {
  schema: 1;
  at: string;
  outcome: 'skipped' | 'dry-run' | 'ok' | 'red' | 'not-run';
  reason: string;
  S?: string;
  B?: string;
  specs?: string[];
  exit?: number;
}

/** The env the router runs with: the three Mac-forcing variables removed. */
export function routerEnv(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const e = { ...env };
  for (const k of STRIPPED_ENV) delete e[k];
  return e;
}

export function gatherPlan(d: RunDeps, deadline: boolean): ReverifyPlan {
  const nightly = d.readNightly();
  const S = d.readLastGreen();
  const ok = (args: string[]): boolean => d.git(args, d.repo).code === 0;
  const have = S !== null && S !== '' && nightly !== undefined;
  return reverifyPlan({
    nightly,
    lastGreenSha: S,
    bIsAncestorOfS: have && ok(['merge-base', '--is-ancestor', nightly.sha, S]),
    sOnMain: have && ok(['merge-base', '--is-ancestor', S, 'main']),
    sAheadOfOrigin: have && ok(['merge-base', '--is-ancestor', 'origin/main', S]) && !ok(['merge-base', '--is-ancestor', S, 'origin/main']),
    evidence: d.readEvidence(),
    localMinutes: d.localMinutes(),
    deadline,
  });
}

export function reverify(d: RunDeps, opts: { deadline: boolean; dryRun: boolean }): number {
  const at = d.now().toISOString();
  const plan = gatherPlan(d, opts.deadline);
  if (!plan.run) {
    d.writeStatus({ schema: 1, at, outcome: 'skipped', reason: plan.reason });
    d.out(`reverify: skipped: ${plan.reason}\n`);
    return 0;
  }
  const { S, B, specs } = plan;
  if (opts.dryRun) {
    d.writeStatus({ schema: 1, at, outcome: 'dry-run', reason: 'plan only', S, B, specs });
    d.out(`reverify: would re-run ${String(specs.length)} spec file(s) at ${S.slice(0, 9)} for ${B.slice(0, 9)}: ${specs.join(' ')}\n`);
    return 0;
  }
  const wt = join(d.repo, REVERIFY_WT_REL);
  d.git(['worktree', 'remove', '--force', wt], d.repo);
  if (d.git(['worktree', 'add', '--detach', wt, S], d.repo).code !== 0) {
    d.writeStatus({ schema: 1, at, outcome: 'not-run', reason: 'git worktree add failed', S, B, specs });
    d.out('reverify: git worktree add failed\n');
    return 1;
  }
  const env = routerEnv(d.env);
  let code = 1;
  let result: ReturnType<RunDeps['readResult']>;
  try {
    d.run('corepack', ['pnpm', 'install', '--frozen-lockfile'], wt, env);
    code = d.run('corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/e2e-route.ts', 'run', '--pc-only', '--', ...specs], wt, env);
    try {
      result = d.readResult(wt);
    } catch {
      result = undefined; // truncated or unreadable result file: treat as no result (not-run row below)
    }
  } finally {
    d.git(['worktree', 'remove', '--force', wt], d.repo);
  }
  // The PC tests a snapshot commit (same tree as HEAD), so runSha is normally not S; e2eResult already turns a real mismatch into not-run.
  const onPc = result?.machine === 'pc' && result.headSha === S && result.verdict !== 'not-run';
  let verdict: Verdict = 'not-run';
  let knownRed = false;
  if (onPc) {
    if (code === 0) verdict = 'ok';
    else if (code === 1) { verdict = 'red'; knownRed = result?.knownRed === true; }
    else verdict = classify(code).verdict === 'ok' ? 'not-run' : classify(code).verdict;
  }
  const tree = d.git(['rev-parse', `${S}^{tree}`], d.repo).stdout.trim();
  const row: EvidenceRow = {
    sha: S, tree, check: 'e2e-specs', verdict, coverage: 'partial', ranOn: onPc ? 'pc' : (result?.machine ?? 'unknown'),
    at, logRef: `${join(REVERIFY_WT_REL, '.scratch', 'e2e-result.json')} runSha=${result?.runSha ?? 'none'}`, reverifyOf: B, specs,
    ...(verdict === 'red' && knownRed ? { knownRed: true } : {}),
  };
  d.appendEvidence(row);
  const outcome = verdict === 'ok' ? 'ok' : verdict === 'red' ? 'red' : 'not-run';
  d.writeStatus({ schema: 1, at, outcome, reason: `exit ${String(code)}, ran on ${row.ranOn}, verdict ${verdict}`, S, B, specs, exit: code });
  d.out(`reverify: ${verdict} (exit ${String(code)}, ${row.ranOn}) for ${B.slice(0, 9)} at ${S.slice(0, 9)}\n`);
  return verdict === 'ok' ? 0 : 1;
}

function realDeps(): RunDeps {
  const common = gitCommonDirOrExit(process.cwd());
  const statusDir = join(common, 'tte-gate');
  const evidencePath = defaultEvidencePath(common);
  return {
    repo: dirname(common), env: process.env,
    now: () => new Date(), localMinutes: () => osLocalMinutes(),
    readNightly: () => readStatus(statusDir),
    readLastGreen: () => readPcStatus(statusDir)?.lastGreenSha ?? null,
    readEvidence: () => readEvidence(evidencePath),
    appendEvidence: (r) => appendEvidence(r, evidencePath),
    git: (args, cwd) => { const r = spawnSync('git', args, { cwd, encoding: 'utf8' }); return { code: r.status ?? 1, stdout: r.stdout ?? '' }; },
    run: (cmd, args, cwd, env) => spawnSync(cmd, args, { cwd, env, stdio: 'inherit' }).status ?? 1,
    readResult: (wt) => {
      const f = join(wt, '.scratch', 'e2e-result.json');
      return existsSync(f) ? (JSON.parse(readFileSync(f, 'utf8')) as E2eResult) : undefined;
    },
    writeStatus: (s) => { mkdirSync(statusDir, { recursive: true }); writeFileSync(join(statusDir, 'reverify-status.json'), `${JSON.stringify(s, null, 2)}\n`); },
    out: (s) => process.stdout.write(s),
  };
}

export const REVERIFY_USAGE = 'usage: red-reverify-run.ts [--deadline] [--dry-run]';

/** Strict CLI parsing: only --deadline, --dry-run and a bare `--` are accepted. */
export function parseReverifyArgs(argv: readonly string[]): { ok: true; deadline: boolean; dryRun: boolean } | { ok: false; error: string } {
  let deadline = false;
  let dryRun = false;
  for (const a of argv) {
    if (a === '--deadline') deadline = true;
    else if (a === '--dry-run') dryRun = true;
    else if (a !== '--') return { ok: false, error: REVERIFY_USAGE };
  }
  return { ok: true, deadline, dryRun };
}

if (process.argv[1]?.endsWith('red-reverify-run.ts')) {
  const p = parseReverifyArgs(process.argv.slice(2));
  if (!p.ok) {
    process.stderr.write(`${p.error}\n`);
    process.exit(2);
  }
  process.exit(reverify(realDeps(), { deadline: p.deadline, dryRun: p.dryRun }));
}
