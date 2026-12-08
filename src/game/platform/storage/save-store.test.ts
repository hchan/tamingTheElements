import { describe, expect, it } from 'vitest';
import { BACKUP_KEY, SAVE_KEY, createMemoryStorage, errorMessage, isRecord } from './save-store';

describe('createMemoryStorage', () => {
  it('returns null for a missing key', () => {
    expect(createMemoryStorage().getItem('nope')).toBeNull();
  });
  it('seeds from the initial record', () => {
    expect(createMemoryStorage({ [SAVE_KEY]: '{"v":1}' }).getItem(SAVE_KEY)).toBe('{"v":1}');
  });
  it('round-trips setItem and overwrites an existing value', () => {
    const s = createMemoryStorage();
    s.setItem('a', '1');
    s.setItem('a', '2');
    expect(s.getItem('a')).toBe('2');
  });
  it('removeItem deletes only that key', () => {
    const s = createMemoryStorage({ a: '1', b: '2' });
    s.removeItem('a');
    expect(s.getItem('a')).toBeNull();
    expect(s.getItem('b')).toBe('2');
  });
  it('keeps separate instances independent', () => {
    const a = createMemoryStorage();
    const b = createMemoryStorage();
    a.setItem('k', 'v');
    expect(b.getItem('k')).toBeNull();
  });
  it('uses distinct save and backup keys', () => {
    expect(BACKUP_KEY).not.toBe(SAVE_KEY);
  });
});

describe('isRecord', () => {
  it('accepts a plain object', () => {
    expect(isRecord({})).toBe(true);
  });
  it('rejects null, arrays and primitives', () => {
    expect(isRecord(null)).toBe(false);
    expect(isRecord([])).toBe(false);
    expect(isRecord('x')).toBe(false);
  });
});

describe('errorMessage', () => {
  it('returns the message of an Error', () => {
    expect(errorMessage(new Error('x'))).toBe('x');
  });
  it('stringifies a non-Error', () => {
    expect(errorMessage(42)).toBe('42');
  });
});
