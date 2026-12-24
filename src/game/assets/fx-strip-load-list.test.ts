import { describe, expect, it } from 'vitest';
import { ABILITIES_A, CHARACTERS } from '@core/index';
import { manifestToLoadList } from './load-list';

// Moved from tests/e2e/fx-map-sprites.spec.ts: the redrawn strips load from img/fx (one request each), never the legacy img/map PNG.
const STRIPS = ['tornado', 'dummyTarget', 'eternalVoid'];

describe('redrawn fx strips in the load list', () => {
  for (const arenaOnly of [false, true]) {
    it(`loads map:<key> once from img/fx and never from img/map (arenaOnly ${String(arenaOnly)})`, () => {
      const list = manifestToLoadList('/', undefined, true, arenaOnly, arenaOnly);
      for (const key of STRIPS) {
        expect(list.filter((e) => e.key === `map:${key}`)).toEqual([{ kind: 'image', key: `map:${key}`, url: `/assets/img/fx/${key}.png` }]);
        expect(list.some((e) => e.url === `/assets/img/map/${key}.png`)).toBe(false);
      }
    });
  }

  it('the match draws those keys: Tornado is the cast sprite, the dummy and Eternal Void use their strips as character sprites', () => {
    expect(ABILITIES_A.find((a) => a.id === 'tornado')?.sprite).toBe('tornado');
    expect(CHARACTERS.find((c) => c.id === 'dummy')?.sprite).toBe('dummyTarget');
    expect(CHARACTERS.find((c) => c.id === 'eternal-void')?.sprite).toBe('eternalVoid');
    expect(CHARACTERS.find((c) => c.id === 'cyclonius')?.abilities).toContain('tornado');
  });
});
