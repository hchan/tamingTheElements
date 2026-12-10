import { describe, expect, it } from 'vitest';
import { NOT_CONFIGURED, onlineConfig, parseOnlineUrl } from './config';

describe('parseOnlineUrl', () => {
  it('accepts an https host and returns the http base', () => {
    expect(parseOnlineUrl('https://relay.example.invalid')).toEqual({ configured: true, httpUrl: 'https://relay.example.invalid' });
  });
  it('trims whitespace and one trailing slash', () => {
    expect(parseOnlineUrl('  https://relay.example.invalid/ ')).toEqual({ configured: true, httpUrl: 'https://relay.example.invalid' });
  });
  it('keeps a port in the host', () => {
    expect(parseOnlineUrl('https://relay.example.invalid:8443')).toEqual({ configured: true, httpUrl: 'https://relay.example.invalid:8443' });
  });
  it('rejects http, paths, queries and non-strings', () => {
    for (const v of ['http://a.invalid', 'https://a.invalid/x', 'https://a.invalid?q=1', '', 'ws://a.invalid', undefined, 42, null]) {
      expect(parseOnlineUrl(v)).toBe(NOT_CONFIGURED);
    }
  });
});

describe('parseOnlineUrl credentials', () => {
  it('rejects a login in the host part', () => {
    expect(parseOnlineUrl('https://u:p@a.invalid')).toBe(NOT_CONFIGURED);
    expect(parseOnlineUrl('https://u@a.invalid')).toBe(NOT_CONFIGURED);
  });
});

describe('onlineConfig', () => {
  it('parses the value it is given', () => {
    expect(onlineConfig('https://b.invalid')).toEqual({ configured: true, httpUrl: 'https://b.invalid' });
    expect(onlineConfig('nope')).toBe(NOT_CONFIGURED);
  });
});
