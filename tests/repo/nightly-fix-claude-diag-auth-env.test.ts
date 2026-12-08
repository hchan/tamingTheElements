import { describe, expect, it } from 'vitest';
import { authEnvNames } from '../../tools/ci/nightly-fix-claude-diag';

const DUMMY = 'dummy-secret-value-123';

describe('authEnvNames', () => {
  it('returns names only, never values', () => {
    const out = authEnvNames({ ANTHROPIC_API_KEY: DUMMY, CLAUDE_CODE_OAUTH_TOKEN: DUMMY });
    expect(out).toEqual(['ANTHROPIC_API_KEY', 'CLAUDE_CODE_OAUTH_TOKEN']);
    expect(JSON.stringify(out)).not.toContain(DUMMY);
  });

  it('returns an empty list for an empty env', () => {
    expect(authEnvNames({})).toEqual([]);
  });

  it('lists several auth vars, sorted', () => {
    const out = authEnvNames({ CLAUDE_CODE_USE_BEDROCK: '1', ANTHROPIC_BASE_URL: DUMMY, ANTHROPIC_API_KEY: DUMMY, CLAUDE_CODE_OAUTH_TOKEN: DUMMY });
    expect(out).toEqual(['ANTHROPIC_API_KEY', 'ANTHROPIC_BASE_URL', 'CLAUDE_CODE_OAUTH_TOKEN', 'CLAUDE_CODE_USE_BEDROCK']);
  });

  it('excludes unrelated, unset and empty vars', () => {
    const out = authEnvNames({ PATH: DUMMY, HOME: DUMMY, ANTHROPIC_API_KEY: undefined, ANTHROPIC_AUTH_TOKEN: '', MY_ANTHROPIC_KEY: DUMMY, CLAUDE_CODE_OAUTH_TOKEN: DUMMY });
    expect(out).toEqual(['CLAUDE_CODE_OAUTH_TOKEN']);
  });
});
