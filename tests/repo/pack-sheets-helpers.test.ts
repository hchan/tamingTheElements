import { describe, expect, it } from 'vitest';
import { encodePng } from '../../tools/assets/png-lite';
import { collectSources, decodeRows, packSheets } from '../../tools/assets/pack-sheets';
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

  describe('packSheets licence and box.json checks', () => {
    const enc = (t: string): Uint8Array => new TextEncoder().encode(t);
    const complete = (extra: [string, Uint8Array][] = []): Map<string, Uint8Array> =>
      new Map<string, Uint8Array>([
        ...Array.from({ length: row.frames }, (_, i): [string, Uint8Array] => [`fiara/${row.action}/${row.dir}/${String(i).padStart(2, '0')}.png`, png()]),
        ...extra,
      ]);
    const boxError = `fiara/box.json: expected [x, y, w, h] non-negative integers inside the ${String(FRAME)} px frame`;

    it('reports art without a license.txt', () => {
      const res = packSheets(complete());
      expect(res.errors).toEqual(['fiara: art without imgWorkArea/sheets/fiara/license.txt (every new asset needs a licence note)']);
    });

    it('accepts a valid box', () => {
      const res = packSheets(complete([['fiara/license.txt', enc('CC0')], ['fiara/box.json', enc('[1,2,3,4]')]]));
      expect(res.errors).toEqual([]);
    });

    it.each([
      ['zero width', '[0,0,0,10]'],
      ['zero height', '[0,0,10,0]'],
      ['reaches past the frame edge', `[1,0,${String(FRAME)},4]`],
      ['y reaches past the frame edge', `[0,1,4,${String(FRAME)}]`],
      ['non-integer', '[1.5,0,4,4]'],
      ['negative', '[-1,0,4,4]'],
      ['three entries', '[1,2,3]'],
      ['object', '{}'],
    ])('rejects box.json: %s', (_name, json) => {
      const res = packSheets(complete([['fiara/license.txt', enc('CC0')], ['fiara/box.json', enc(json)]]));
      expect(res.errors).toEqual([boxError]);
    });

    it('rejects malformed box.json with the parse message', () => {
      const res = packSheets(complete([['fiara/license.txt', enc('CC0')], ['fiara/box.json', enc('[1,')]]));
      expect(res.errors).toHaveLength(1);
      expect(res.errors[0]).toMatch(/^fiara\/box\.json: /);
    });
  });
});
