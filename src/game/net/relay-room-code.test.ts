import { describe, expect, it } from 'vitest';
import { ROOM_CODE_RE, cleanRoomCode } from './relay';

describe('cleanRoomCode', () => {
  it('accepts a valid 6 character code unchanged', () => {
    expect(cleanRoomCode('ABC234')).toBe('ABC234');
  });

  it('upper-cases and strips all whitespace', () => {
    expect(cleanRoomCode('  abc 2\t34\n')).toBe('ABC234');
  });

  it('rejects look-alike characters (I, O, 0, 1)', () => {
    for (const bad of ['ABCDE1', 'ABCDE0', 'ABCDEI', 'ABCDEO']) expect(cleanRoomCode(bad), bad).toBeUndefined();
  });

  it('rejects wrong lengths and empty input', () => {
    for (const bad of ['', '   ', 'ABC23', 'ABC2345']) expect(cleanRoomCode(bad), bad).toBeUndefined();
  });

  it('rejects punctuation inside the code', () => {
    expect(cleanRoomCode('ABC-34')).toBeUndefined();
  });
});

describe('ROOM_CODE_RE', () => {
  it('is anchored and case sensitive', () => {
    expect(ROOM_CODE_RE.test('ABC234')).toBe(true);
    expect(ROOM_CODE_RE.test('abc234')).toBe(false);
    expect(ROOM_CODE_RE.test('xABC234')).toBe(false);
  });
});
