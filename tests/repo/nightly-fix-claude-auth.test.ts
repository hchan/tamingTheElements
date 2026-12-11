import { describe, expect, it } from 'vitest';
import { claudeArgs, claudeEnv, claudeEnvDiagnosis, claudeFailureFile, claudeFailureWhy, DENY_RULES, preflightArgs, preflightBlocker, PREFLIGHT_ARGS, readClaudeEnvFile, userAuthSettings } from '../../tools/ci/nightly-fix-logic';
import { claudeCalls, go, out, status, useHarness } from './nightly-fix-harness';

const FILE = 'ANTHROPIC_BASE_URL=https://secret.example/v1\nexport CLAUDE_CODE_USE_BEDROCK="1"\nANTHROPIC_API_KEY=filekey\nGITHUB_TOKEN=nope\nPATH=/evil\n# ANTHROPIC_X=c\n';
const reader = (t: string) => (): string => t;

describe('claude env file', () => {
  it('fills only provider keys, never overrides env, ignores other keys', () => {
    const e = claudeEnv({ HOME: '/h', ANTHROPIC_API_KEY: 'envkey', CLAUDE_CODE_USE_VERTEX: '1' }, reader(FILE));
    expect(e['ANTHROPIC_API_KEY']).toBe('envkey');
    expect(e['ANTHROPIC_BASE_URL']).toBe('https://secret.example/v1');
    expect(e['CLAUDE_CODE_USE_BEDROCK']).toBe('1');
    expect(e['CLAUDE_CODE_USE_VERTEX']).toBe('1');
    expect(e).not.toHaveProperty('GITHUB_TOKEN');
    expect(e).not.toHaveProperty('ANTHROPIC_X');
    expect(e['PATH']).toBeUndefined();
  });
  it('a missing or unreadable file is fine; TTE_CLAUDE_ENV_FILE picks the path', () => {
    const boom = (): string => {
      throw new Error('ENOENT');
    };
    expect(readClaudeEnvFile({ HOME: '/h' }, boom)).toEqual({});
    expect(readClaudeEnvFile({}, boom)).toEqual({});
    let seen = '';
    readClaudeEnvFile({ HOME: '/h', TTE_CLAUDE_ENV_FILE: '/x/y' }, (p) => ((seen = p), ''));
    expect(seen).toBe('/x/y');
    readClaudeEnvFile({ HOME: '/h' }, (p) => ((seen = p), ''));
    expect(seen).toBe('/h/.config/tte/claude-env');
  });
  it('takes AZURE_CONFIG_DIR (the az login location for Foundry) from the file, but no other Azure key', () => {
    const e = claudeEnv({ HOME: '/h' }, reader('AZURE_CONFIG_DIR=/h/.az\nAZURE_CLIENT_SECRET=nope\nCLAUDE_CODE_USE_FOUNDRY=1\n'));
    expect(e['AZURE_CONFIG_DIR']).toBe('/h/.az');
    expect(e['CLAUDE_CODE_USE_FOUNDRY']).toBe('1');
    expect(e).not.toHaveProperty('AZURE_CLIENT_SECRET');
  });
  it('keeps CLAUDE_CODE_USE_* from the process env', () => {
    expect(claudeEnv({ CLAUDE_CODE_USE_BEDROCK: '1' }, reader(''))['CLAUDE_CODE_USE_BEDROCK']).toBe('1');
  });
});

describe('preflight', () => {
  it('args are the cheap one-turn call', () => {
    expect(PREFLIGHT_ARGS).toContain('--max-turns');
    expect(PREFLIGHT_ARGS).toContain('--restricted');
  });
  it('passes on ok, blocks otherwise with a short redacted message', () => {
    expect(preflightBlocker({ code: 0, stdout: 'ok', stderr: '' })).toBe('');
    expect(preflightBlocker({ code: 1, stdout: 'Error: Reached max turns (3)', stderr: '' })).toBe('');
    expect(preflightBlocker({ code: 1, stdout: 'Not logged in · Please run /login', stderr: '' })).not.toBe('');
    const b = preflightBlocker({ code: 1, stdout: `Not logged in · Please run /login ${'x'.repeat(300)}`, stderr: '' });
    expect(b).toContain('claude not authenticated in the nightly env (see ~/.config/tte/claude-env)');
    expect(b).toContain('Not logged in');
    expect(b.length).toBeLessThan(260);
  });
});

describe('preflight azure diagnosis', () => {
  const HEAD = 'Failed to get token from azureADTokenProvider: ChainedTokenCredential authentication failed.';
  const fail = (stderr: string) => ({ code: 1, stdout: '', stderr });
  const diag = (file: string, dirExists: boolean) => claudeEnvDiagnosis({ HOME: '/h' }, reader(file), () => dirExists);
  const SECRET = 'SECRETVAL-9f3a';

  it('env-only: keeps the last credential clause past 160 chars and reports key names plus dir presence', () => {
    const err = `${HEAD} CredentialUnavailableError: EnvironmentCredential is unavailable. Environment variables are not fully configured. ${'pad '.repeat(20)}CredentialUnavailableError: AzureCliCredential: Please run 'az login' to set up an account`;
    const b = preflightBlocker(fail(err), diag(`ANTHROPIC_API_KEY=${SECRET}\nAZURE_CONFIG_DIR=/h/${SECRET}\n`, true));
    expect(b).toContain("run 'az login'");
    expect(b).toContain('ANTHROPIC_API_KEY');
    expect(b).toContain('AZURE_CONFIG_DIR: set, dir exists: yes');
    expect(b.indexOf('claude-env keys')).toBeGreaterThan(0);
    expect(b.slice(0, b.indexOf(' [claude-env')).length).toBeLessThanOrEqual(300 + 80);
  });
  it('cli-expired: the AuthenticationRequired clause survives and a missing dir is reported', () => {
    const err = `${HEAD} ${'x '.repeat(80)}AuthenticationRequiredError: AzureCliCredential: the az login session expired`;
    const b = preflightBlocker(fail(err), diag('AZURE_CONFIG_DIR=/h/.az\n', false));
    expect(b).toContain('session expired');
    expect(b).toContain('dir exists: no');
  });
  it('no-config-dir: says AZURE_CONFIG_DIR is not in claude-env', () => {
    const b = preflightBlocker(fail(`${HEAD} CredentialUnavailableError: x`), diag('CLAUDE_CODE_USE_FOUNDRY=1\n', true));
    expect(b).toContain('CLAUDE_CODE_USE_FOUNDRY');
    expect(b).toContain('AZURE_CONFIG_DIR: not set');
    expect(b).not.toContain('dir exists');
  });
  it('never prints a stub secret value or the dir path', () => {
    const d = diag(`ANTHROPIC_API_KEY=${SECRET}\nAZURE_CONFIG_DIR=/h/${SECRET}\n`, true);
    expect(JSON.stringify(d)).not.toContain(SECRET);
    expect(preflightBlocker(fail(HEAD), d)).not.toMatch(/SECRETVAL|\/h\//);
  });
  it('without a diagnosis the message is unchanged', () => {
    expect(preflightBlocker(fail(HEAD))).not.toContain('claude-env keys');
  });
});

describe('nightly-fix preflight in the loop', () => {
  useHarness();
  it('a failing preflight stops with the blocker, burns no round and leaks no env value', () => {
    go({ env: { ANTHROPIC_API_KEY: 'sk-secret-value-123' }, preflight: { code: 1, stdout: 'Not logged in', stderr: '' } });
    expect(claudeCalls()).toEqual([]);
    const text = `${out}\n${JSON.stringify(status())}`;
    expect(text).toContain('claude not authenticated in the nightly env');
    expect(text).not.toContain('sk-secret-value-123');
  });
  it('a failing preflight writes a redacted stderr tail to the status file', () => {
    go({ preflight: { code: 1, stdout: '', stderr: 'line1\nconnect 10.1.2.3 from /Users/someone/.claude/x\nline3' } });
    const tail = (status() as { preflightTail?: string[] }).preflightTail ?? [];
    expect(tail).toContain('line1');
    expect(tail.join('\n')).not.toMatch(/10\.1\.2\.3|someone/);
  });
});

describe('user auth settings (--restricted ignores ~/.claude/settings.json)', () => {
  const SETTINGS = JSON.stringify({
    apiKeyHelper: '/stub/helper.sh', apiKeyHelperTTLMs: 3000,
    env: { CLAUDE_CODE_USE_FOUNDRY: '1', ANTHROPIC_FOUNDRY_BASE_URL: 'https://stub-secret.example', AZURE_CONFIG_DIR: '/stub/az', AZURE_CLIENT_SECRET: 'stub-nope', GITHUB_TOKEN: 'stub-gh' },
    hooks: { Stop: [{ command: 'stub-hook' }] }, enabledPlugins: { x: true }, permissions: { allow: ['Bash(*)'] }, model: 'opus',
  });
  const home = (t: string) => (p: string): string => {
    expect(p).toBe('/h/.claude/settings.json');
    return t;
  };
  const settingsOf = (a: readonly string[]): Record<string, unknown> => JSON.parse(a[a.indexOf('--settings') + 1] ?? '{}') as Record<string, unknown>;

  it('copies only the auth fields', () => {
    expect(userAuthSettings('/h', home(SETTINGS))).toEqual({
      apiKeyHelper: '/stub/helper.sh', apiKeyHelperTTLMs: 3000,
      env: { CLAUDE_CODE_USE_FOUNDRY: '1', ANTHROPIC_FOUNDRY_BASE_URL: 'https://stub-secret.example', AZURE_CONFIG_DIR: '/stub/az' },
    });
  });
  it('claudeArgs and the preflight carry them, claudeArgs keeps the deny rules, --restricted stays', () => {
    const a = claudeArgs('p', '/h', home(SETTINGS));
    const s = settingsOf(a);
    expect(s['apiKeyHelper']).toBe('/stub/helper.sh');
    expect(s).toHaveProperty('permissions.deny');
    expect(s).not.toHaveProperty('hooks');
    expect(s).not.toHaveProperty('enabledPlugins');
    expect(s).not.toHaveProperty('model');
    expect((s['permissions'] as Record<string, unknown>)['allow']).toBeUndefined();
    expect(a).toContain('--restricted');
    const pf = preflightArgs('/h', home(SETTINGS));
    expect(settingsOf(pf)['apiKeyHelper']).toBe('/stub/helper.sh');
    expect(pf).toContain('--restricted');
  });
  it('a missing, unparsable or empty settings file adds nothing', () => {
    const boom = (): string => {
      throw new Error('ENOENT');
    };
    expect(userAuthSettings('/h', boom)).toEqual({});
    expect(userAuthSettings('/h', () => 'not json')).toEqual({});
    expect(userAuthSettings(undefined, boom)).toEqual({});
    expect(preflightArgs('/h', boom)).toEqual([...PREFLIGHT_ARGS]);
    expect(PREFLIGHT_ARGS).not.toContain('--settings');
    expect(settingsOf(claudeArgs('p', '/h', boom))).toEqual({ permissions: { deny: DENY_RULES } });
  });
  it('no stub value appears in the failure log text', () => {
    const args = claudeArgs('SECRET PROMPT', '/h', home(SETTINGS));
    const r = { code: 1, stdout: '', stderr: '' };
    const text = claudeFailureWhy(r, args, '/bin/claude') + claudeFailureFile(r, args, '/bin/claude', 1);
    for (const v of ['stub-secret', '/stub/helper.sh', '/stub/az', 'SECRET PROMPT']) expect(text).not.toContain(v);
  });
});
