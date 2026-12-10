import { describe, expect, it } from 'vitest';
import { redact, remoteAlias } from '../../tools/ci/redact';

describe('redact', () => {
  it('hides IPv4 addresses but keeps version-like strings', () => {
    expect(redact('connect 192.168.1.20 now')).toBe('connect <addr> now');
    expect(redact('v1.2.3.4x')).toBe('v1.2.3.4x');
    expect(redact('999.1.1.1')).toBe('999.1.1.1');
  });

  it('hides bare home dirs without a trailing slash', () => {
    expect(redact('cd /home/alice')).toBe('cd ~');
    expect(redact('HOME=/Users/bob\n')).toBe('HOME=~\n');
    expect(redact('"/home/alice"')).toBe('"~"');
    expect(redact("'/Users/bob' x")).toBe("'~' x");
    expect(redact('/home/alice: no such file')).toBe('~: no such file');
    expect(redact('/home/alice/x /Users/bob y')).toBe('~/x ~ y');
    expect(redact('/homestead/alice')).toBe('/homestead/alice');
  });

  it('hides user@host', () => {
    expect(redact('ssh bob@box.example.com ok')).toBe('ssh <user@host> ok');
  });

  it('shortens home paths on Linux and macOS', () => {
    expect(redact('/home/alice/repo/x')).toBe('~/repo/x');
    expect(redact('/Users/bob/repo/x')).toBe('~/repo/x');
  });
});

describe('redact api keys', () => {
  // Built at runtime so no key-shaped literal is committed.
  const fake = ['sk', 'ant', 'api03', 'FAKE_abc-123_XYZ'].join('-');

  it('hides sk-ant keys in logs and JSON', () => {
    expect(redact(`auth ${fake} failed`)).toBe('auth <api-key> failed');
    expect(redact(JSON.stringify({ k: fake }))).toBe('{"k":"<api-key>"}');
    expect(redact(`a=${fake}\nb=${fake}`)).not.toContain('sk-ant');
  });

  it('leaves non-key text alone', () => {
    expect(redact('sk-ant is a prefix')).toBe('sk-ant is a prefix');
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
