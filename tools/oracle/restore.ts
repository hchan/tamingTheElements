// Opt-in: extract the frozen legacy game (war/) from the git tag into the gitignored .oracle/ directory.
// Run: pnpm oracle:restore. The credentials file war/WEB-INF/user.properties is excluded, so it is never written to disk.
// Arguments are validated before anything is touched: --help/-h prints usage (exit 0), any other argument exits 2.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { repoRoot as root } from '../repo-root';
import { rejectArgs } from '../assets/bake-rig-args';
import { restorePlan } from './restore-plan';

interface SpawnResult {
  readonly status: number | null;
  readonly stdout?: Buffer | null;
  readonly stderr?: Buffer | null;
  readonly error?: Error;
}

export interface RestoreDeps {
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly verifyTag: (tag: string) => boolean;
  readonly spawn: (cmd: string, args: readonly string[], input?: Buffer) => SpawnResult;
  readonly exists: (p: string) => boolean;
  readonly rm: (p: string) => void;
  readonly mkdir: (p: string) => void;
}

const USAGE = 'pnpm oracle:restore';

const realDeps: RestoreDeps = {
  env: process.env,
  verifyTag: (tag) => {
    try {
      execFileSync('git', ['rev-parse', '--verify', '--quiet', `refs/tags/${tag}^{commit}`], { cwd: root, stdio: 'ignore' });
      return true;
    } catch {
      return false;
    }
  },
  spawn: (cmd, args, input) =>
    cmd === 'git' ? spawnSync(cmd, [...args], { cwd: root, maxBuffer: 1 << 30 }) : spawnSync(cmd, [...args], { input }),
  exists: existsSync,
  rm: (p) => rmSync(p, { recursive: true, force: true }),
  mkdir: (p) => void mkdirSync(p, { recursive: true }),
};

function failMessage(what: string, r: SpawnResult): string {
  if (r.error) return `${what} failed to run: ${r.error.message}`;
  const err = r.stderr?.toString().trim();
  return err ? err : `${what} exited with status ${String(r.status)}`;
}

/** Returns the exit code; never throws on a failed spawn. argv is process.argv.slice(2). */
export function main(argv: readonly string[], deps: RestoreDeps = realDeps): number {
  rejectArgs(argv, USAGE);
  const plan = restorePlan(deps.env, root);
  if (!deps.verifyTag(plan.tag)) {
    console.error(`tag ${plan.tag} not found locally. Run: git fetch origin tag ${plan.tag}`);
    return 1;
  }
  deps.rm(plan.out);
  deps.mkdir(plan.out);
  const archive = deps.spawn('git', plan.archiveArgs);
  if (archive.error || archive.status !== 0) {
    console.error(failMessage('git archive', archive));
    return 1;
  }
  const tar = deps.spawn('tar', plan.tarArgs, archive.stdout ?? undefined);
  if (tar.error || tar.status !== 0) {
    console.error(failMessage('tar', tar));
    return 1;
  }
  if (deps.exists(resolve(plan.out, plan.exclude))) {
    deps.rm(resolve(plan.out, plan.exclude));
    console.error(`removed ${plan.exclude} (must never be extracted)`);
    return 1;
  }
  console.log(`restored ${plan.tag}:war to ${resolve(plan.out, 'war')} (excluding ${plan.exclude}). Run: pnpm test:oracle`);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exit(main(process.argv.slice(2)));
}
