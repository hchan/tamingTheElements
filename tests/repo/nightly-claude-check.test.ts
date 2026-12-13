import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { launchdEnv } from '../../tools/ci/nightly-claude-check';
import { preflightBlocker } from '../../tools/ci/nightly-fix-logic';

describe('nightly claude-check env', () => {
  it('keeps only launchd-like vars and drops provider keys and tokens', () => {
    const e = launchdEnv({ HOME: '/h', USER: 'u', ANTHROPIC_API_KEY: 'k', GITHUB_TOKEN: 't', SSH_AUTH_SOCK: 's', PATH: '/custom', TTE_CLAUDE_ENV_FILE: '/f' });
    expect(e['HOME']).toBe('/h');
    expect(e['PATH']).not.toContain('/custom');
    expect(e).not.toHaveProperty('ANTHROPIC_API_KEY');
    expect(e).not.toHaveProperty('GITHUB_TOKEN');
    expect(e).not.toHaveProperty('SSH_AUTH_SOCK');
    expect(e['TTE_CLAUDE_ENV_FILE']).toBe('/f');
  });
  it('puts ~/.local/bin (where claude lives) on the PATH, so the check does not report ENOENT', () => {
    expect(launchdEnv({ HOME: '/h' })['PATH']?.split(':')).toContain('/h/.local/bin');
    expect(launchdEnv({})['PATH']).not.toContain('undefined');
  });
  it('is wired as the nightly:claude-check script in package.json', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['nightly:claude-check']).toBe('tsx tools/ci/nightly-claude-check.ts');
  });
  it('names the managed-settings first-party login conflict in one line with the next step', () => {
    const text = "This machine's managed settings require a first-party login: they pin Anthropic sign-ins to your organization (forceLoginOrgUUID), and this session is configured with an apiKeyHelper that cannot satisfy it.";
    const b = preflightBlocker({ code: 1, stdout: '', stderr: text });
    expect(b).toContain('apiKeyHelper');
    expect(b).toContain('forceLoginOrgUUID');
    expect(b).toMatch(/remove apiKeyHelper/i);
    expect(b).not.toContain('\n');
    expect(b.length).toBeLessThan(260);
  });
});
