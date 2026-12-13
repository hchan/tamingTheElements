// Nightly fix loop, failure extraction, the headless claude call, prompt and per-round triage. Pure move out of nightly-fix-logic.ts (which re-exports it); no git, clock or claude here (the one fs read is the optional claude-env file).
import { existsSync, readFileSync } from 'node:fs';
import { redact } from './redact';
import type { TestRef } from './nightly-status';
import { specPath } from './nightly-fix-logic-paths';
import { ROUND_BUDGET_USD } from './nightly-fix-logic-schedule';
import type { Failure, Outcome } from './nightly-fix-logic-types';

// ---- failure extraction from the collected Playwright JSON ----
interface PwRes {
  status?: string;
  errors?: { message?: string }[];
  error?: { message?: string };
  attachments?: { name?: string; path?: string }[];
}
interface PwNode {
  file?: string;
  specs?: { title?: string; file?: string; tests?: { results?: PwRes[] }[] }[];
  suites?: PwNode[];
}
// eslint-disable-next-line no-control-regex
const ANSI = /\u001b\[[0-9;]*m/g;
/** Error text goes into the prompt and the report: no ANSI, no hosts or home paths (redact), no absolute paths. */
export function scrub(s: string): string {
  return redact(s.replace(ANSI, ''))
    .replace(/(?<![\w.:/~-])\/(?:[\w.@+-]+\/)+[\w.@+-]*/g, '<path>')
    .replace(/(?<![\w])[A-Za-z]:\\(?:[^\\\s]+\\)*[^\\\s]*/g, '<path>');
}

export function extractFailures(json: unknown, wanted: readonly TestRef[]): Failure[] {
  const found = new Map<string, Failure>();
  const walk = (n: PwNode, file: string): void => {
    const f = n.file ?? file;
    for (const sp of n.specs ?? []) {
      const res = (sp.tests ?? []).flatMap((t) => t.results ?? []).filter((r) => r.status === 'failed' || r.status === 'timedOut');
      const last = res[res.length - 1];
      if (!last) continue;
      const msg = scrub(last.errors?.[0]?.message ?? last.error?.message ?? '').slice(0, 1500);
      const trace = (last.attachments?.find((a) => a.name === 'trace')?.path ?? '').split(/[\\/]/).pop() ?? '';
      found.set(`${sp.file ?? f}\0${sp.title ?? ''}`, { file: sp.file ?? f, title: sp.title ?? '', message: msg, tracePath: trace });
    }
    for (const c of n.suites ?? []) walk(c, f);
  };
  for (const s of ((json ?? {}) as { suites?: PwNode[] }).suites ?? []) walk(s, s.file ?? '');
  return wanted.map((w) => found.get(`${w.file}\0${w.title}`) ?? { ...w, message: '(no error text in the collected results)', tracePath: '' });
}

// ---- the headless claude call ----
// Sandbox: the repo's .claude/settings.json allows Bash(*) and user settings load by default, so an allowlist alone is not a fence.
// Load no user or project settings, no MCP, no hooks (--safe-mode), and give the model only file tools (no Bash at all: the harness
// runs lint, tests and the re-run). Spend is capped.
export const TOOLS = ['Read', 'Edit', 'Write', 'Glob', 'Grep'];
export const DENIED_TOOLS = ['Bash', 'WebFetch', 'WebSearch', 'Task'];
export const MAX_BUDGET_USD = String(ROUND_BUDGET_USD);
export const DENY_RULES = ['Edit(node_modules/**)', 'Write(node_modules/**)', 'Edit(.claude/**)', 'Write(.claude/**)', 'Edit(.git/**)', 'Write(.git/**)'];

const AUTH_ENV_KEY = /^(ANTHROPIC_|CLAUDE_CODE_USE_)/;
/** Auth-only slice of ~/.claude/settings.json (apiKeyHelper, its TTL, and provider env keys): --restricted ignores that file, and launchd has no other sign-in. Never hooks, plugins or permissions. Missing or unparsable adds nothing; values are never logged. */
export function userAuthSettings(home: string | undefined, read: (p: string) => string = (p) => readFileSync(p, 'utf8')): Record<string, unknown> {
  if (!home) return {};
  let o: unknown;
  try {
    o = JSON.parse(read(`${home}/.claude/settings.json`));
  } catch {
    return {};
  }
  if (typeof o !== 'object' || o === null) return {};
  const src = o as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  if (typeof src['apiKeyHelper'] === 'string') out['apiKeyHelper'] = src['apiKeyHelper'];
  const ttl = src['apiKeyHelperTTLMs'];
  if (typeof ttl === 'number' || typeof ttl === 'string') out['apiKeyHelperTTLMs'] = ttl;
  const env: Record<string, string> = {};
  const e = src['env'];
  if (typeof e === 'object' && e !== null) {
    for (const [k, v] of Object.entries(e as Record<string, unknown>)) if ((AUTH_ENV_KEY.test(k) || k === 'AZURE_CONFIG_DIR') && typeof v === 'string') env[k] = v;
  }
  if (Object.keys(env).length) out['env'] = env;
  return out;
}

/** `home` (when given) adds the user's auth fields to the --settings JSON. */
export function claudeArgs(prompt: string, home?: string, read?: (p: string) => string): string[] {
  return [
    '-p', prompt, '--model', 'sonnet',
    // --restricted ignores user, project AND local settings (settings.local.json is gitignored and would escape the diff checks),
    // confines the file tools to the cwd and drops the command-running tools; --settings only adds the deny rules below.
    '--restricted', '--strict-mcp-config', '--safe-mode', '--settings', JSON.stringify({ ...userAuthSettings(home, read), permissions: { deny: DENY_RULES } }),
    '--tools', TOOLS.join(','), '--disallowedTools', DENIED_TOOLS.join(','),
    '--permission-mode', 'acceptEdits', '--permission-prompts', 'none', '--max-turns', '40', '--max-budget-usd', MAX_BUDGET_USD, '--no-session-persistence',
  ];
}

/** Env vars that would let a run touch the Mac lanes; the nightly jobs refuse to push with any of them set. */
export const BLOCKING_ENV: readonly string[] = ['CI', 'TTE_E2E_LOCAL', 'TTE_ALLOW_MAC_E2E'];
/** The only push the nightly jobs make: plain, never forced, only HEAD to main. Shared by the fix push and the clean-night push. */
export const PUSH_ARGS: readonly string[] = ['push', 'origin', 'HEAD:main'];

const ENV_KEEP = /^(PATH|HOME|USER|LOGNAME|SHELL|LANG|LC_[A-Z]+|TERM|TMPDIR|XDG_[A-Z_]+|ANTHROPIC_[A-Z_]+|CLAUDE_CODE_USE_[A-Z_]+|CLAUDE_CODE_OAUTH_TOKEN|NODE_OPTIONS)$/;
/** Env for the re-run and gate:push children: no credentials, pushes disabled, and TTE_CPU_SLOT_SKIP=1 so an unattended gate:commit never exits 75 behind builders (cpu-slot.ts). Only the final push gets the real env. */
export function noPushEnv(env: Readonly<Record<string, string | undefined>>, originUrl?: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(env)) if (v !== undefined && !/^(SSH_AUTH_SOCK|GITHUB_TOKEN|GH_TOKEN|GIT_.*)$/.test(k)) out[k] = v;
  // A blanket remote.origin.pushurl leaks into every temp repo a gate test creates (their `git push origin main` then fails; precheck 2026-11-30,
  // on a tree older than the test-side strip). With the real origin URL known, rewrite only pushes to THAT url; the blanket form is the fallback.
  const url = originUrl?.trim();
  const block = url
    ? { GIT_CONFIG_KEY_0: 'url.file:///tte-nightly-push-blocked/.pushInsteadOf', GIT_CONFIG_VALUE_0: url }
    : { GIT_CONFIG_KEY_0: 'remote.origin.pushurl', GIT_CONFIG_VALUE_0: 'disabled:' };
  return { ...out, GIT_CONFIG_COUNT: '1', ...block, TTE_CPU_SLOT_SKIP: '1' };
}
// AZURE_CONFIG_DIR is a directory path, not a secret: Foundry sign-in reads the az login from it, and launchd has no such variable (a bare launchd env looks in ~/.azure, which holds no login).
const FILE_KEY = /^(ANTHROPIC_[A-Z_]+|CLAUDE_CODE_USE_[A-Z_]+|AZURE_CONFIG_DIR)$/;
/** Provider settings launchd does not have: an optional KEY=VALUE file (TTE_CLAUDE_ENV_FILE, else ~/.config/tte/claude-env, outside the repo). Only provider keys are taken; missing or unreadable means none. Values are never logged. */
export function readClaudeEnvFile(env: Readonly<Record<string, string | undefined>>, read: (p: string) => string = (p) => readFileSync(p, 'utf8')): Record<string, string> {
  const path = env['TTE_CLAUDE_ENV_FILE'] ?? (env['HOME'] ? `${env['HOME']}/.config/tte/claude-env` : '');
  const out: Record<string, string> = {};
  if (!path) return out;
  let text = '';
  try {
    text = read(path);
  } catch {
    return out;
  }
  for (const raw of text.split('\n')) {
    const m = /^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(raw);
    const k = m?.[1];
    if (!m || !k || !FILE_KEY.test(k)) continue;
    out[k] = (m[2] ?? '').replace(/^(["'])(.*)\1$/, '$2');
  }
  return out;
}
/** Clean child env: an allowlist (no SSH_AUTH_SOCK, GITHUB_TOKEN, GIT_*), file keys fill only what env lacks, and pushes disabled for any git the child runs. */
export function claudeEnv(env: Readonly<Record<string, string | undefined>>, read?: (p: string) => string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(env)) if (v !== undefined && ENV_KEEP.test(k)) out[k] = v;
  for (const [k, v] of Object.entries(readClaudeEnvFile(env, read))) if (!(k in out)) out[k] = v;
  return { ...out, GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'remote.origin.pushurl', GIT_CONFIG_VALUE_0: 'disabled:' };
}

/** Cheap auth check before round 1 (one turn, no tools beyond Read). */
export function preflightArgs(home?: string, read?: (p: string) => string): string[] {
  const auth = userAuthSettings(home, read);
  return ['-p', 'reply ok', '--max-turns', '3', '--no-session-persistence', '--restricted', '--safe-mode', '--tools', 'Read', ...(Object.keys(auth).length ? ['--settings', JSON.stringify(auth)] : [])];
}
export const PREFLIGHT_ARGS: readonly string[] = preflightArgs();
/** What the claude-env file gave the child, as names and booleans only (never a value or a path). */
export interface ClaudeEnvDiagnosis {
  keys: readonly string[];
  azureConfigDirSet: boolean;
  azureConfigDirExists?: boolean | undefined;
}
export function claudeEnvDiagnosis(
  env: Readonly<Record<string, string | undefined>>,
  read?: (p: string) => string,
  exists: (p: string) => boolean = (p) => existsSync(p),
): ClaudeEnvDiagnosis {
  const file = readClaudeEnvFile(env, read);
  const dir = file['AZURE_CONFIG_DIR'];
  return { keys: Object.keys(file).sort(), azureConfigDirSet: dir !== undefined, azureConfigDirExists: dir === undefined ? undefined : exists(dir) };
}
const diagnosisSuffix = (d: ClaudeEnvDiagnosis): string =>
  ` [claude-env keys: ${d.keys.join(', ') || 'none'}; AZURE_CONFIG_DIR: ${d.azureConfigDirSet ? `set, dir exists: ${d.azureConfigDirExists ? 'yes' : 'no'}` : 'not set'}]`;
/** azureADTokenProvider errors: the head plus the LAST credential-error clause (the one naming the real cause), about 300 chars. */
function azureClause(flat: string): string {
  const clauses = flat.match(/\b(?:CredentialUnavailableError|AuthenticationRequiredError|AuthenticationRequired)\b.*?(?=\b(?:CredentialUnavailableError|AuthenticationRequiredError)\b|$)/g);
  const last = clauses?.[clauses.length - 1];
  if (!last || flat.length <= 160) return flat.slice(0, 160);
  return `${flat.slice(0, 110)} ... ${last.slice(0, 185)}`;
}
/** '' when the preflight passed, else the blocker text with the first 160 chars of the (redacted, path-scrubbed) output (azureADTokenProvider errors keep their last credential clause, cap about 300) and, when given, the claude-env diagnosis. */
export function preflightBlocker(r: { code: number; stdout: string; stderr: string; timedOut?: boolean | undefined }, diagnosis?: ClaudeEnvDiagnosis): string {
  const text = `${r.stdout}\n${r.stderr}`;
  if (r.code === 0 && !r.timedOut && /\bok\b/i.test(r.stdout)) return '';
  // The CLI reached the model and spent its turns: it is logged in (a login failure never gets that far).
  if (!r.timedOut && /Reached max turns/i.test(text) && !/not logged in|\/login/i.test(text)) return '';
  const flat = scrub(text.replace(/\s+/g, ' ').trim());
  if (/managed settings/i.test(flat) && /forceLoginOrgUUID|apiKeyHelper|first-party login/i.test(flat)) {
    return `claude blocked by managed settings (forceLoginOrgUUID needs a first-party login, the nightly env uses an apiKeyHelper): remove apiKeyHelper from the nightly claude settings (~/.config/tte/claude-env)${diagnosis ? diagnosisSuffix(diagnosis) : ''}`;
  }
  const shown = /azureADTokenProvider/.test(flat) ? azureClause(flat) : flat.slice(0, 160);
  return `claude not authenticated in the nightly env (see ~/.config/tte/claude-env): ${shown}${diagnosis ? diagnosisSuffix(diagnosis) : ''}`;
}

// ---- a failed claude call explains itself ----
const DENY_NOISE = /^Permission deny rule /;
/** The args without the prompt (the value after -p), for logs. */
const argsNoPrompt = (args: readonly string[]): string => args.map((a, i) => (i > 0 && args[i - 1] === '--settings' ? '<settings>' : a)).filter((_, i) => !(i > 0 && args[i - 1] === '-p')).join(' ');
type FailedCall = { code: number; signal?: string | undefined; timedOut?: boolean | undefined; stdout: string; stderr: string };
/** One-line reason for a failed claude call: the last 2 non-empty output lines (CLI deny-rule warnings skipped), else the facts (exit, empty streams, args, binary path). Redacted. */
export function claudeFailureWhy(r: FailedCall, args: readonly string[], whichClaude: string): string {
  const lines = `${r.stderr}\n${r.stdout}`.split('\n').map((l) => l.trim()).filter((l) => l && !DENY_NOISE.test(l));
  if (lines.length) return redact(lines.slice(-2).join(' | ')).slice(0, 160);
  const flags = argsNoPrompt(args).replace(/--settings <settings> ?/, '');
  return redact(`no output (stdout ${r.stdout.trim() ? 'not ' : ''}empty, stderr ${r.stderr.trim() ? 'only CLI warnings' : 'empty'}; args ${flags}; claude at ${whichClaude || 'not found on PATH'}; full text in nightly-fix-claude-fail-*.txt)`).slice(0, 500);
}
/** Full text of a failed call for the file next to the status json: facts, then stderr and stdout, redacted and path-scrubbed. The prompt is left out. */
export function claudeFailureFile(r: FailedCall, args: readonly string[], whichClaude: string, attempt: number): string {
  return `${[
    `attempt: ${String(attempt)}`, `exit: ${String(r.code)}`, `signal: ${r.signal ?? 'none'}`, `timedOut: ${String(Boolean(r.timedOut))}`,
    `claude: ${whichClaude || 'not found on PATH'}`, `args (prompt omitted): ${argsNoPrompt(args)}`, '--- stderr ---', scrub(r.stderr), '--- stdout ---', scrub(r.stdout),
  ].join('\n')}\n`;
}

export function buildPrompt(f: Failure, round: number, previous: string, gateNote = ''): string {
  return [
    `You are fixing one red nightly e2e test of tamingTheElements (Phaser 4 + TypeScript). Round ${String(round)} (the harness stops a failure that repeats an earlier attempt: take a different approach each round).`,
    `Spec: ${specPath(f.file)}`,
    `Title: ${f.title}`,
    `Error:\n${f.message}`,
    f.tracePath ? `Playwright trace (on the PC run, may not be readable here): ${f.tracePath}` : '',
    gateNote ? `Also red at this commit: ${gateNote}. Fix it too when it is in your allowed area; otherwise say needs-human.` : '',
    previous ? `Your previous attempt did not turn it green. Router output of the re-run:\n${previous}` : '',
    'Find the cause (test timing or a missing wait, an app race, or a real regression) and make the smallest fix in the test or in src/ outside src/core.',
    'Hard stops: never edit src/core, tests/fixtures (goldens, baselines), SIM_VERSION, tools/**, tests/repo/**, eslint/tsconfig/playwright/vitest/depcruise config, docs/REPO-MAP.md, the asset manifest, package.json, lockfiles, .claude, .github or anything credential-like. If the fix needs one of those, change nothing and answer needs-human.',
    'Verify protocol (docs/TESTING.md "Verifying a red e2e fix"): state a one-line root cause before editing, and remove the cause (no waitForTimeout, no raw sleeps); the harness does the re-runs.',
    'You have file tools only (no shell). Do not edit known-red.json or add .skip/.fixme/.only/test.fail/retries; the harness commits, runs the checks and re-runs the spec on the PC.',
    'If you judge it a one-off environment flake (no code change is justified), change nothing and say so.',
    'End your answer with exactly one line: TRIAGE: {"verdict":"fixed|flaky|needs-human","reason":"<one sentence>"}',
  ]
    .filter(Boolean)
    .join('\n\n');
}

export function parseTriage(text: string): { verdict: 'fixed' | 'flaky' | 'needs-human' | 'none'; reason: string } {
  const m = /^TRIAGE:\s*(\{.*\})\s*$/m.exec(text);
  try {
    const o = JSON.parse(m?.[1] ?? '') as { verdict?: unknown; reason?: unknown };
    if (o.verdict === 'fixed' || o.verdict === 'flaky' || o.verdict === 'needs-human') return { verdict: o.verdict, reason: typeof o.reason === 'string' ? o.reason : '' };
  } catch {
    /* fall through */
  }
  return { verdict: 'none', reason: '' };
}

// ---- triage of one round ----
export interface RoundInput {
  readonly round: number;
  readonly forbidden: readonly string[];
  readonly agent: 'fixed' | 'flaky' | 'needs-human' | 'none';
  readonly diffEmpty: boolean;
  /** Re-run of the failed spec: 0 green, 1 red. */
  readonly rerunExit: number;
  /** Same normalised diff or same first error as an earlier round of this failure. */
  readonly noProgress?: boolean;
}
/** 'retry' means run another round. A green re-run with an empty diff is noise (recorded known-red), with a diff it is a fix. */
export function triage(i: RoundInput): { outcome: Outcome | 'retry'; reason: string } {
  if (i.forbidden.length) return { outcome: 'needs-human', reason: `diff touched forbidden paths: ${i.forbidden.join(', ')}` };
  if (i.agent === 'needs-human') return { outcome: 'needs-human', reason: 'the agent judged it needs a human' };
  if (i.rerunExit === 0) return i.diffEmpty ? { outcome: 'flaky', reason: 'green on re-run with no code change (candidate known-red; the coordinator acks it)' } : { outcome: 'fixed', reason: 'green on re-run after the fix' };
  if (i.noProgress) return { outcome: 'needs-human', reason: `no progress: round ${String(i.round)} left the same diff or the same first error as the round before` };
  return { outcome: 'retry', reason: 'still red' };
}

/** The origin URL from a `git remote get-url origin` result, or undefined when it failed or printed nothing. */
export function originUrl(r: { code: number | null; stdout: string }): string | undefined {
  return r.code === 0 && r.stdout.trim() ? r.stdout.trim() : undefined;
}
