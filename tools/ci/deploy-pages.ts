// `pnpm deploy:pages [--dry-run] [--ignore-long-gate]`: publish the Pages build to the `gh-pages` branch without GitHub Actions.
// Force-push is allowed for this one branch only; the target is hard-coded and anything else is refused.
// See docs/DEPLOYMENT.md "Deploying without GitHub Actions".
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const PAGES_BRANCH = 'gh-pages';
export const BUILD_DIR = 'dist-pages';
export const SCRATCH_ENV = 'TTE_DEPLOY_SCRATCH';

/** Parent dir of the throwaway `gh-pages-*` commit: `$TTE_DEPLOY_SCRATCH` when set and non-empty, else `~/claudetmp`. */
export const scratchDir = (env: NodeJS.ProcessEnv = process.env, home: string = homedir()): string => {
  const override = env[SCRATCH_ENV];
  return override !== undefined && override.trim() !== '' ? override : join(home, 'claudetmp');
};

export interface Options {
  readonly dryRun: boolean;
  readonly branch: string;
  /** Present (true) only with `--ignore-long-gate`. */
  readonly ignoreLongGate?: true;
}

export const STATUS_FILE = 'tools/ci/long-gate-status.json';

/** Flags: `--dry-run`, `--ignore-long-gate`; `--branch` (or `--branch=`) is meaningful only as `gh-pages`; `--branch` exists so that any target other than gh-pages is refused loudly. */
export function parseCliArgs(argv: readonly string[]): Options {
  let dryRun = false;
  let branch = PAGES_BRANCH;
  let ignoreLongGate = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry-run') dryRun = true;
    else if (a === '--ignore-long-gate') ignoreLongGate = true;
    else if (a === '--branch') branch = argv[++i] ?? '';
    else if (a?.startsWith('--branch=')) branch = a.slice('--branch='.length);
    else throw new Error(`Unknown argument: ${String(a)} (usage: deploy:pages [--dry-run] [--ignore-long-gate])`);
  }
  assertPagesBranch(branch);
  return ignoreLongGate ? { dryRun, branch, ignoreLongGate } : { dryRun, branch };
}

export function assertPagesBranch(branch: string): void {
  if (branch !== PAGES_BRANCH) throw new Error(`Refusing to deploy to "${branch}": only "${PAGES_BRANCH}" may be force-pushed.`);
}

/** `git status --porcelain` output; any content means a dirty tree. */
export function assertCleanTree(porcelain: string): void {
  if (porcelain.trim() !== '') throw new Error('Refusing to deploy: working tree is dirty. Commit or discard changes first.');
}

/** `isAncestor` is the result of `git merge-base --is-ancestor HEAD origin/main`. */
export function assertPushed(isAncestor: boolean): void {
  if (!isAncestor) throw new Error('Refusing to deploy: HEAD is not pushed to origin/main.');
}

/** Files that may change after the commit the long gate passed without invalidating it: the status file and ideas. */
export const isGateNeutralPath = (f: string): boolean => f === STATUS_FILE || f.startsWith('ideas/');

/**
 * `changed` is `git diff --name-only <lastGood> HEAD`. Returns the paths that make HEAD differ from the long-gate-passed
 * commit; an empty list means HEAD is covered by the gate.
 */
export const pathsBeyondLongGate = (changed: readonly string[]): string[] => changed.filter((f) => f !== '' && !isGateNeutralPath(f));

/**
 * `vite build` argv for the local rebuild that deploy:pages publishes. `e2e:pages` may run on the PC (tools/ci/e2e-route.ts), so the
 * local `dist-pages` is not guaranteed to come from this checkout; deploy always rebuilds it here and ignores the routed build.
 */
export const localBuildArgs = (viteBin: string): string[] => [viteBin, 'build', '--mode', 'production', '--outDir', BUILD_DIR, '--base', '/tamingTheElements/', '--emptyOutDir'];

export const commitMessage = (sha: string, version: string): string => `Deploy ${sha} (${version})`;

export function pushArgs(branch: string): string[] {
  assertPagesBranch(branch);
  return ['push', '--force', 'origin', `HEAD:${PAGES_BRANCH}`];
}

function git(args: string[], cwd?: string): string {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${r.stderr.trim()}`);
  return r.stdout.trim();
}

function run(cmd: string[], cwd?: string): void {
  const r = spawnSync(cmd[0] as string, cmd.slice(1), { cwd, stdio: 'inherit' });
  if (r.status !== 0) throw new Error(`${cmd.join(' ')} failed (exit ${String(r.status)})`);
}

/** Enforced: refuse unless HEAD differs from lastGood only by gate-neutral paths. Shadow mode (enforce false): warn only. */
/** Paths that differ between `good` and HEAD, listed NUL-separated so non-ASCII and spaced names stay raw. */
export function pathsChangedSince(good: string, cwd?: string): string[] {
  return git(['diff', '-z', '--name-only', good, 'HEAD'], cwd).split('\0');
}

export function checkLongGate(opts: Options, statusFile: string = STATUS_FILE): void {
  if (opts.ignoreLongGate === true) return void console.warn('warning: --ignore-long-gate set, skipping the long gate check.');
  let status: { enforce?: unknown; lastGood?: { sha?: unknown } } = {};
  let raw: string | undefined;
  try {
    raw = readFileSync(statusFile, 'utf8');
  } catch {
    /* missing or unreadable: treated as no lastGood */
  }
  if (raw !== undefined) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new Error(`Refusing to deploy: the long-gate status file is unparsable (${statusFile}). Fix or remove it, or use --ignore-long-gate to override.`);
    }
    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) status = parsed as typeof status;
  }
  const enforce = status.enforce === true;
  const good = status.lastGood?.sha;
  let problem = '';
  if (typeof good !== 'string' || !/^[0-9a-f]{40}$/.test(good)) problem = 'the long gate has no lastGood recorded';
  else {
    const beyond = pathsBeyondLongGate(pathsChangedSince(good));
    if (beyond.length > 0) problem = `HEAD differs from the long-gate-passed commit ${good.slice(0, 7)} in ${beyond.length} file(s), e.g. ${beyond[0] ?? ''}`;
  }
  if (problem === '') return;
  if (enforce) throw new Error(`Refusing to deploy: ${problem}. Use --ignore-long-gate to override.`);
  console.warn(`warning (shadow mode, enforce is false): would refuse to deploy: ${problem}.`);
}

function main(): void {
  const opts = parseCliArgs(process.argv.slice(2));
  assertCleanTree(git(['status', '--porcelain']));
  git(['fetch', 'origin', 'main']);
  assertPushed(spawnSync('git', ['merge-base', '--is-ancestor', 'HEAD', 'origin/main']).status === 0);
  checkLongGate(opts);
  const sha = git(['rev-parse', '--short', 'HEAD']);
  const version = (JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }).version;

  // e2e:pages smoke-tests the subpath layout (possibly on the PC); the published files are always rebuilt locally below.
  run(['corepack', 'pnpm', 'e2e:pages']);
  run([process.execPath, ...localBuildArgs(join('node_modules', 'vite', 'bin', 'vite.js'))]);
  if (!existsSync(join(BUILD_DIR, 'index.html'))) throw new Error(`${BUILD_DIR}/index.html missing after build.`);

  const scratch = scratchDir();
  mkdirSync(scratch, { recursive: true });
  const tmp = mkdtempSync(join(scratch, 'gh-pages-'));
  try {
    cpSync(BUILD_DIR, tmp, { recursive: true });
    writeFileSync(join(tmp, '.nojekyll'), '');
    git(['init', '-q', '-b', PAGES_BRANCH], tmp);
    git(['add', '-A', '-f'], tmp);
    git(['-c', 'user.name=Pages deploy', '-c', 'user.email=noreply@users.noreply.github.com', 'commit', '-q', '-m', commitMessage(sha, version)], tmp);
    console.log(git(['show', '--stat', '--format=%s', 'HEAD'], tmp).split('\n').slice(0, 15).join('\n'));
    const origin = git(['remote', 'get-url', 'origin']);
    if (opts.dryRun) {
      console.log(`\ndeploy:pages --dry-run: would run \`git ${pushArgs(opts.branch).join(' ')}\` against ${origin}. Nothing pushed.`);
      return;
    }
    git(['remote', 'add', 'origin', origin], tmp);
    run(['git', ...pushArgs(opts.branch)], tmp);
    console.log(`\nPublished ${commitMessage(sha, version)} to origin/${PAGES_BRANCH}.`);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main();
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  }
}
