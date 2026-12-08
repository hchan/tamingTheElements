// Extra diagnostics for a failed fix-round claude call: first stderr line plus the auth probe verdict, both redacted (no secrets reach the log).
import { preflightBlocker, scrub } from './nightly-fix-logic';
import type { FixRun } from './nightly-fix-types';

/** `; stderr1: <first non-empty stderr line>; auth: ok|FAILED` for the blocker text. `probe` runs the cheap auth call. */
export function claudeExitDiag(r: Pick<FixRun, 'stderr'>, probe: () => FixRun, env?: { version: () => string; path: () => string; vars: Readonly<Record<string, string | undefined>> }): string {
  const first = scrub(r.stderr.split('\n').map((l) => l.trim()).find(Boolean) ?? '').slice(0, 160);
  const auth = preflightBlocker(probe()) === '' ? 'ok' : 'FAILED (re-authenticate claude)';
  // Empty stderr (the 2026-11-28 `exit 1` night): name the binary, its version and which auth env vars are set (names only, never values).
  const facts = first || !env ? '' : `; claude ${scrub(env.version()).slice(0, 60) || 'version unknown'} at ${scrub(env.path()) || 'not found on PATH'}; auth env set: ${authEnvNames(env.vars).join(',') || 'none'}`;
  return `${first ? `; stderr1: ${first}` : ''}; auth: ${auth}${facts}`;
}

/** Names (never values) of the auth-related env vars that are set. */
export function authEnvNames(env: Readonly<Record<string, string | undefined>>): string[] {
  return Object.keys(env).filter((k) => env[k] && /^(ANTHROPIC_[A-Z_]+|CLAUDE_CODE_USE_[A-Z_]+|CLAUDE_CODE_OAUTH_TOKEN)$/.test(k)).sort();
}
