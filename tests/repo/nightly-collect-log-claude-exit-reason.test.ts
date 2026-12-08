import { describe, expect, it } from 'vitest';
import { claudeExitDiag } from '../../tools/ci/nightly-fix-claude-diag';
import { go, out, status, useHarness } from './nightly-fix-harness';

useHarness();

describe('a failed claude call logs why, without secrets', () => {
  const stderr = 'Error: quota exceeded for ANTHROPIC_API_KEY=fakeSecretValue123 and Bearer fakeBearerTok9999\nsecond line';
  it('blocker has the stderr line and the auth probe verdict, not the secrets', () => {
    go({ claude: { code: 1, stdout: '', stderr } });
    const b = status().blockers.join(' ');
    expect(b).toContain('stderr1: Error: quota exceeded');
    expect(b).toContain('auth: ok');
    for (const s of [b, out]) {
      expect(s).not.toContain('fakeSecretValue123');
      expect(s).not.toContain('fakeBearerTok9999');
    }
  });
  it('a failed probe is reported as auth: FAILED', () => {
    const d = claudeExitDiag({ stderr: 'boom' }, () => ({ code: 1, stdout: 'Not logged in', stderr: '' }));
    expect(d).toBe('; stderr1: boom; auth: FAILED (re-authenticate claude)');
  });
  it('exit 1 with empty stderr names the claude version, path and auth env var names, never values', () => {
    const d = claudeExitDiag({ stderr: '' }, () => ({ code: 0, stdout: 'ok', stderr: '' }), { version: () => '2.1.0 (Claude Code)', path: () => '/Users/x/.local/bin/claude', vars: { ANTHROPIC_API_KEY: 'sk-secretvalue12345', PATH: '/bin' } });
    expect(d).toContain('claude 2.1.0 (Claude Code) at ~/.local/bin/claude');
    expect(d).toContain('auth env set: ANTHROPIC_API_KEY');
    expect(d).not.toContain('secretvalue');
  });
  it('the blocker of a silent exit 1 carries those facts', () => {
    go({ claude: { code: 1, stdout: '', stderr: '' }, env: { ANTHROPIC_API_KEY: 'sk-secretvalue12345' } });
    const b = status().blockers.join(' ');
    expect(b).toContain('auth env set: ANTHROPIC_API_KEY');
    expect(b).toMatch(/claude .* at /);
    expect(b).not.toContain('secretvalue');
  });
});
