import { describe, expect, it } from 'vitest';
import { manifestToLoadList } from './load-list';

describe('manifestToLoadList (more)', () => {
  const empty = { sprites: {}, mapSprites: {}, backgrounds: {}, sounds: [] };

  it('keeps only the first of two sounds with the same id', () => {
    const list = manifestToLoadList('/', { ...empty, sounds: [{ id: 'hit', url: 'a.ogg' }, { id: 'hit', url: 'b.ogg' }, { id: 'miss', url: 'c.ogg' }] });
    expect(list).toEqual([
      { kind: 'audio', key: 'snd:hit', url: '/assets/a.ogg' },
      { kind: 'audio', key: 'snd:miss', url: '/assets/c.ogg' },
    ]);
  });

  it('the same name in different kinds is not a duplicate', () => {
    const list = manifestToLoadList('/', { sprites: { x: { url: 's.png' } }, mapSprites: { x: { url: 'm.png' } }, backgrounds: { x: { url: 'b.png' } }, sounds: [{ id: 'x', url: 'x.ogg' }] });
    expect(list.map((e) => e.key)).toEqual(['sprite:x', 'map:x', 'bg:x', 'snd:x']);
  });

  it('an empty manifest gives an empty list; the base is joined once', () => {
    expect(manifestToLoadList('/', empty)).toEqual([]);
    expect(manifestToLoadList('/repo/', { ...empty, sprites: { a: { url: 'i.png' } } })[0]?.url).toBe('/repo/assets/i.png');
    expect(manifestToLoadList('', { ...empty, sprites: { a: { url: 'i.png' } } })[0]?.url).toBe('/assets/i.png');
  });

  it('orders sprites, map sprites, backgrounds then sounds regardless of input shape', () => {
    const list = manifestToLoadList('/', { sounds: [{ id: 's', url: 's.ogg' }], backgrounds: { b: { url: 'b.png' } }, mapSprites: { m: { url: 'm.png' } }, sprites: { p: { url: 'p.png' } } });
    expect(list.map((e) => e.kind)).toEqual(['image', 'image', 'image', 'audio']);
    expect(list.map((e) => e.key)).toEqual(['sprite:p', 'map:m', 'bg:b', 'snd:s']);
  });
});
