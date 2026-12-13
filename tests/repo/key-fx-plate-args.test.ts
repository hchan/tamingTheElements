import { describe, expect, it } from 'vitest';
import { parseKeyArgs } from '../../tools/assets/key-fx-plate';

const base = ['s.png', 'o.png', '80', '42'];

describe('key-fx-plate parseKeyArgs', () => {
  it('accepts a valid call', () => {
    expect(parseKeyArgs([...base, '--crop', '1,2,30,40', '--lo', '10', '--hi', '50', '--erode', '2'])).toEqual({
      src: 's.png',
      dst: 'o.png',
      outW: 80,
      outH: 42,
      opt: { crop: [1, 2, 30, 40], lo: 10, hi: 50, erode: 2 },
    });
    expect(parseKeyArgs(base).opt).toEqual({});
  });

  it.each([
    [['--lo', 'abc']],
    [['--hi', 'x']],
    [['--erode']],
    [['--erode', '-1']],
    [['--erode', '1.5']],
    [['--lo', '60', '--hi', '60']],
    [['--lo', '70']],
    [['--crop', '1,2,3']],
    [['--crop', '1,2,3,x']],
    [['--bogus', '1']],
  ])('rejects bad options %j', (rest) => {
    expect(() => parseKeyArgs([...base, ...rest])).toThrow();
  });

  it('rejects non-numeric or missing sizes', () => {
    expect(() => parseKeyArgs(['s.png', 'o.png', '80', 'x'])).toThrow();
    expect(() => parseKeyArgs(['s.png', 'o.png', 'x', '42'])).toThrow();
    expect(() => parseKeyArgs(['s.png', 'o.png', '80'])).toThrow();
  });
});
