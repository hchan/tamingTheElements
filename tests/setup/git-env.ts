import { AMBIENT_GIT_VARS } from '../../tools/ci/pc-snapshot';

/**
 * Vitest setup for the repo project. A git hook or wrapper that runs the gate exports GIT_DIR / GIT_WORK_TREE /
 * GIT_INDEX_FILE; every fixture `git init|commit|push` in tests/repo then hits the REAL repository instead of its temp
 * dir (nightly precheck 2026-11-29: ~15 worktree-prune tests red and a fixture ran `git push origin main`).
 * Strip those variables, and rewrite pushes to the real origin URL so no test can ever reach it.
 */
export function stripAmbientGitEnv(env: NodeJS.ProcessEnv, realOriginUrl: string | undefined): void {
  for (const k of AMBIENT_GIT_VARS) Reflect.deleteProperty(env, k);
  // Config injected by a parent git (hooks, `-c`) or the runner could re-point hooks or remotes; start from an empty block.
  for (const k of Object.keys(env)) if (/^GIT_CONFIG_(KEY|VALUE)_\d+$/.test(k) || k === 'GIT_CONFIG_COUNT') Reflect.deleteProperty(env, k);
  // No user/system git config (a global pushurl or insteadOf could re-point a fixture remote); fixtures set their own identity.
  env['GIT_CONFIG_GLOBAL'] = '/dev/null';
  env['GIT_CONFIG_NOSYSTEM'] = '1';
  // With no global config git auto-detects an identity: fine on a Mac (hostname has a domain), "Committer identity
  // unknown" on the Linux PC, so code under test that commits (merge-queue worktree merges) was red only there (2026-12-22).
  for (const k of ['GIT_AUTHOR_NAME', 'GIT_COMMITTER_NAME']) env[k] = 'tte-test';
  for (const k of ['GIT_AUTHOR_EMAIL', 'GIT_COMMITTER_EMAIL']) env[k] = 'tte-test@example.invalid';
  if (!realOriginUrl) return;
  const n = 0;
  env[`GIT_CONFIG_KEY_${String(n)}`] = 'url.file:///tte-test-push-blocked/.pushInsteadOf';
  env[`GIT_CONFIG_VALUE_${String(n)}`] = realOriginUrl;
  env['GIT_CONFIG_COUNT'] = String(n + 1);
}
