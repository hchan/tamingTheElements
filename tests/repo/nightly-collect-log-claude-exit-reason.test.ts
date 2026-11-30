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
});
