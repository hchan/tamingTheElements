import { describe, expect, it } from 'vitest';
import { nextCursor } from './roster-cursor';

describe('nextCursor', () => {
  it('right on the last tile stays on it', () => { expect(nextCursor(6, 7, 3, 1, 0)).toBe(6); });
  it('left on 0 stays on 0', () => { expect(nextCursor(0, 7, 3, -1, 0)).toBe(0); });
  it('right at row end goes to the next row first tile', () => { expect(nextCursor(2, 7, 3, 1, 0)).toBe(3); });
  it('up from the top row keeps cur', () => { expect(nextCursor(1, 7, 3, 0, -1)).toBe(1); });
  it('down moves by columns', () => { expect(nextCursor(1, 7, 3, 0, 1)).toBe(4); });
  it('down into a missing tile of a short last row keeps cur', () => { expect(nextCursor(5, 7, 3, 0, 1)).toBe(5); });
  it('left at a row start goes to the previous row last tile', () => { expect(nextCursor(3, 7, 3, -1, 0)).toBe(2); });
  it('an empty grid clamps to 0', () => { expect(nextCursor(0, 0, 3, 1, 0)).toBe(0); });
  it('one column: down moves by one', () => { expect(nextCursor(0, 7, 1, 0, 1)).toBe(1); });
  it('up moves by columns', () => { expect(nextCursor(4, 7, 3, 0, -1)).toBe(1); });
});
