// One-shot claude auth check under a launchd-like minimal env (no shell profile, no login env), so env drift shows by day.
// Run: node --import tsx tools/ci/nightly-claude-check.ts   (a pnpm script `nightly:claude-check` is a follow-up: package.json is shared).
// Prints only the verdict line (the blocker text is already redacted); never prints env values.
import { spawnSync } from 'node:child_process';
import { claudeEnv, claudeEnvDiagnosis, preflightBlocker, preflightArgs } from './nightly-fix-logic';

/** What launchd gives a job: HOME, USER, LOGNAME, TMPDIR, a short fixed PATH and the shell, nothing else (plus the optional claude-env file location). */
export function launchdEnv(real: Readonly<Record<string, string | undefined>>): Record<string, string | undefined> {
  // The installed plist carries the installer's PATH, which includes ~/.local/bin where the claude CLI lives; without it the check said ENOENT.
  const home = real['HOME'];
  const path = ['/usr/bin', '/bin', '/usr/sbin', '/sbin', '/opt/homebrew/bin', '/usr/local/bin', ...(home ? [`${home}/.local/bin`] : [])].join(':');
  const out: Record<string, string | undefined> = { PATH: path, SHELL: '/bin/sh' };
  for (const k of ['HOME', 'USER', 'LOGNAME', 'TMPDIR'] as const) out[k] = real[k];
  if (real['TTE_CLAUDE_ENV_FILE']) out['TTE_CLAUDE_ENV_FILE'] = real['TTE_CLAUDE_ENV_FILE'];
  return out;
}

if (process.argv[1]?.endsWith('nightly-claude-check.ts')) {
  const env = claudeEnv(launchdEnv(process.env));
  const r = spawnSync('claude', preflightArgs(env['HOME']), { env, encoding: 'utf8', timeout: 120_000, cwd: process.cwd() });
  const blocker = preflightBlocker(
    {
      code: r.status ?? 1,
      stdout: r.stdout ?? '',
      stderr: `${r.stderr ?? ''}${r.error ? `\n${r.error.message}` : ''}`,
      timedOut: r.error?.message.includes('ETIMEDOUT') ?? false,
    },
    claudeEnvDiagnosis(launchdEnv(process.env)),
  );
  process.stdout.write(blocker ? `FAIL ${blocker}\n` : 'OK claude authenticated under the launchd-like env\n');
  process.exit(blocker ? 1 : 0);
}
