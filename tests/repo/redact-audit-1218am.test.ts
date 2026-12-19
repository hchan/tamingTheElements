import { describe, expect, it } from 'vitest';
import { redact } from '../../tools/ci/redact';

describe('redact mutation audit', () => {
  it('hides secrets, tokens and key assignments', () => {
    expect(redact('k sk-ant-abc123-xyz')).toBe('k <api-key>');
    expect(redact('sk-ant-abc')).toBe('sk-ant-abc');
    expect(redact('Authorization: Bearer abc.def-123')).toBe('Authorization: Bearer <token>');
    expect(redact('bearer abcdef')).toBe('Bearer <token>');
    expect(redact('Bearer abcde')).toBe('Bearer abcde');
    expect(redact('KEY=abc')).toBe('KEY=<redacted>');
    expect(redact('API_KEY=hunter2 x')).toBe('API_KEY=<redacted> x');
    expect(redact('my_token: zzz')).toBe('my_token: zzz');
    expect(redact('GH_TOKEN: zzz')).toBe('GH_TOKEN=<redacted>');
  });

  it('hides addresses, user@addr, user@host', () => {
    expect(redact(['ssh bob', '10.0.0.5 ls'].join('@'))).toBe('ssh <user>@<addr> ls');
    expect(redact('at 192.168.1.20:22')).toBe('at <addr>:22');
    expect(redact('v1.2.3.4.5')).toBe('v1.2.3.4.5');
    expect(redact('300.1.1.1')).toBe('300.1.1.1');
    expect(redact('255.255.255.255')).toBe('<addr>');
    expect(redact(['mail a.b', 'ex.example.org now'].join('@'))).toBe('mail <user@host> now');
  });

  it('hides home paths', () => {
    expect(redact('/Users/someone/repo/x')).toBe('~/repo/x');
    expect(redact('/home/some.one/x')).toBe('~/x');
    expect(redact('dir "/Users/someone"')).toBe('dir "~"');
    expect(redact('/Users/someone')).toBe('~');
    expect(redact('/Usersx/a/b')).toBe('/Usersx/a/b');
  });
});
