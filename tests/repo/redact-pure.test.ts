import { describe, expect, it } from 'vitest';
import { redact, remoteAlias } from '../../tools/ci/redact';

describe('redact', () => {
  it('hides IPv4 addresses but keeps version-like strings', () => {
    expect(redact('connect 192.168.1.20 now')).toBe('connect <addr> now');
    expect(redact('v1.2.3.4x')).toBe('v1.2.3.4x');
    expect(redact('999.1.1.1')).toBe('999.1.1.1');
  });

  it('hides user@host', () => {
    expect(redact('ssh bob@box.example.com ok')).toBe('ssh <user@host> ok');
  });

  it('shortens home paths on Linux and macOS', () => {
    expect(redact('/home/alice/repo/x')).toBe('~/repo/x');
    expect(redact('/Users/bob/repo/x')).toBe('~/repo/x');
  });
});

describe('remoteAlias', () => {
  it('prefers a trimmed TTE_REMOTE over git config', () => {
    expect(remoteAlias({ TTE_REMOTE: '  pc  ' })).toBe('pc');
  });

  it('falls back to undefined when no env and cwd has no config', () => {
    expect(remoteAlias({}, '/nonexistent-dir-for-test')).toBeUndefined();
  });
});
