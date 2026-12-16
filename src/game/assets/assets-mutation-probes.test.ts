import { describe, expect, it } from 'vitest';
import { manifestToLoadList } from './load-list';
import { FRAME_TIMING } from './sheet-frames';

describe('manifestToLoadList mutation probes', () => {
  it('dedupes repeated sound ids as well as image keys', () => {
    const list = manifestToLoadList('/', {
      sprites: {},
      mapSprites: {},
      backgrounds: {},
      sounds: [
        { id: 'hit', url: 'snd/a.ogg' },
        { id: 'hit', url: 'snd/b.ogg' },
      ],
    });
    expect(list).toEqual([{ kind: 'audio', key: 'snd:hit', url: '/assets/snd/a.ogg' }]);
  });
});

describe('FRAME_TIMING mutation probes', () => {
  it('pins every action timing', () => {
    expect(FRAME_TIMING).toEqual({
      idle: { ms: 450, loop: true },
      walk: { ms: 125, loop: true },
      cast: { ms: 55, loop: false },
      hurt: { ms: 150, loop: false },
      guard: { ms: 70, loop: false },
      dash: { ms: 67, loop: false },
      ko: { ms: 175, loop: false },
      victory: { ms: 225, loop: true },
      tagIn: { ms: 80, loop: false },
      walkBack: { ms: 125, loop: true },
    });
  });
});
