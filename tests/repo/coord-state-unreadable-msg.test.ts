import { describe, expect, it } from 'vitest';
import { unreadableMsg } from '../../tools/ci/coord-state';

describe('unreadableMsg', () => {
  it('returns undefined for a missing file (ENOENT)', () => {
    expect(unreadableMsg({ code: 'ENOENT' })).toBeUndefined();
  });
  it('returns undefined for an Error carrying ENOENT', () => {
    expect(unreadableMsg(Object.assign(new Error('gone'), { code: 'ENOENT' }))).toBeUndefined();
  });
  it('flags a non-ENOENT Error with its message', () => {
    expect(unreadableMsg(Object.assign(new Error('denied'), { code: 'EACCES' }))).toBe('UNREADABLE: denied');
  });
  it('flags an Error without a code (corrupt JSON)', () => {
    expect(unreadableMsg(new SyntaxError('bad json'))).toBe('UNREADABLE: bad json');
  });
  it('stringifies a plain string', () => {
    expect(unreadableMsg('boom')).toBe('UNREADABLE: boom');
  });
  it('stringifies null and undefined without throwing', () => {
    expect(unreadableMsg(null)).toBe('UNREADABLE: null');
    expect(unreadableMsg(undefined)).toBe('UNREADABLE: undefined');
  });
  it('does not treat other codes as missing', () => {
    expect(unreadableMsg({ code: 'EISDIR' })).toBe('UNREADABLE: [object Object]');
  });
});
