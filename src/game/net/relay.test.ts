import { describe, expect, it } from 'vitest';
import { CODE_ALPHABET, generateRoomCode } from '../../core/relay/rooms-rules';
import { cleanRoomCode, ROOM_CODE_RE } from './relay';

describe('cleanRoomCode', () => {
  it('accepts a valid code unchanged', () => {
    expect(cleanRoomCode('ABC234')).toBe('ABC234');
  });

  it('forgives case and any whitespace, including inside the code', () => {
    expect(cleanRoomCode('  abc 234\n')).toBe('ABC234');
    expect(cleanRoomCode('a\tb c2 3 4')).toBe('ABC234');
  });

  it('rejects look-alike characters (I, O, 0, 1)', () => {
    for (const bad of ['ABCDE1', 'ABCDE0', 'ABCDEI', 'ABCDEO']) expect(cleanRoomCode(bad)).toBeUndefined();
  });

  it('rejects wrong lengths, empty input and punctuation', () => {
    for (const bad of ['', '     ', 'ABCDE', 'ABCDEFG', 'ABC-23']) expect(cleanRoomCode(bad)).toBeUndefined();
  });

  it('accepts every code the relay generates', () => {
    let n = 0;
    const code = generateRoomCode((k) => (n++ * 7) % k);
    expect(ROOM_CODE_RE.test(code)).toBe(true);
    expect(cleanRoomCode(code.toLowerCase())).toBe(code);
  });

  it('matches the relay alphabet exactly', () => {
    for (const ch of CODE_ALPHABET) expect(ROOM_CODE_RE.test(ch.repeat(6))).toBe(true);
    expect(ROOM_CODE_RE.test('AAAAA!')).toBe(false);
  });
});
