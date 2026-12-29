import { describe, expect, it } from 'vitest';
import { orient } from './super-area-pictures';

/** A 3 by 2 picture painted going +x: only its front column is marked. */
const data = new Uint8ClampedArray(3 * 2 * 4);
data[2 * 4] = data[5 * 4] = 255;
const painted = { data, w: 3, h: 2 };

/** Where the marked front ends up, as "x,y". */
function front(dir: number): string[] {
  const turned = orient(painted, dir);
  const at: string[] = [];
  for (let i = 0; i < turned.w * turned.h; i++) {
    if (turned.data[i * 4] === 255) at.push([i % turned.w, Math.floor(i / turned.w)].join());
  }
  return at;
}

describe('a super area picture turned to the way it travels', () => {
  it('puts its front on the right, top, left or bottom edge', () => {
    expect(front(0)).toEqual(['2,0', '2,1']);
    expect(front(2)).toEqual(['0,0', '1,0']); // up
    expect(front(4)).toEqual(['0,0', '0,1']);
    expect(front(6)).toEqual(['0,2', '1,2']); // down
  });
});
