import { describe, expect, it } from 'vitest';
import { claudeEnv, preflightBlocker, PREFLIGHT_ARGS, readClaudeEnvFile } from '../../tools/ci/nightly-fix-logic';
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
