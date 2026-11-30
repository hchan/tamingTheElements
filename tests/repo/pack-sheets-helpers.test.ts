import { describe, expect, it } from 'vitest';
import { encodePng } from '../../tools/assets/png-lite';
import { collectSources, decodeRows } from '../../tools/assets/pack-sheets';
import { ALL_ROWS, FRAME } from '../../src/game/assets/sheet-spec';

const png = (size = FRAME): Uint8Array => encodePng({ width: size, height: size, data: new Uint8Array(size * size * 4).fill(255) });
const row = ALL_ROWS[0] as (typeof ALL_ROWS)[number];

describe('pack-sheets helpers', () => {
  it('collectSources groups frames, licences and boxes, and reports bad paths', () => {
    const errors: string[] = [];
    const files = new Map<string, Uint8Array>([
      [`fiara/${row.action}/${row.dir}/00.png`, png()],
      ['fiara/license.txt', new TextEncoder().encode(' CC0 \n')],
      ['fiara/box.json', new TextEncoder().encode('{"a":1}')],
      ['nobody/walk/E/00.png', png()],
      ['junk.txt', png()],
    ]);
    const { found, licenses, boxes } = collectSources(files, new Set(['fiara']), errors);
    expect(found.get('fiara')?.get(row.key)?.has(0)).toBe(true);
    expect(licenses.get('fiara')).toBe('CC0');
    expect(boxes.get('fiara')).toEqual({ a: 1 });
    expect(errors.some((e) => e.includes('unknown character nobody'))).toBe(true);
    expect(errors.some((e) => e.includes('junk.txt'))).toBe(true);
  });

  it('decodeRows keeps complete rows and sets the frame size', () => {
    const errors: string[] = [];
    const frames = new Map<number, Uint8Array>();
    for (let i = 0; i < row.frames; i++) frames.set(i, png());
    const { good, frame } = decodeRows('fiara', new Map([[row.key, frames]]), errors);
    expect(errors).toEqual([]);
    expect(good.map((g) => g.key)).toEqual([row.key]);
    expect(frame).toBe(FRAME);
  });

  it('decodeRows rejects an incomplete row and a wrong-sized frame', () => {
    const errors: string[] = [];
    const short = new Map<number, Uint8Array>([[0, png()]]);
    expect(decodeRows('fiara', new Map([[row.key, short]]), errors).good).toEqual([]);
    expect(errors[0]).toContain('needs frames');
    const odd = new Map<number, Uint8Array>();
    for (let i = 0; i < row.frames; i++) odd.set(i, i === 0 ? png() : png(FRAME + 8));
    const e2: string[] = [];
    expect(decodeRows('fiara', new Map([[row.key, odd]]), e2).good).toEqual([]);
    expect(e2[0]).toContain('one square frame size');
  });
});
