import { describe, expect, it } from 'vitest';
import { ARENA_SKIPPED_SPRITES, LAZY_CINEMATIC_SPRITES, arenaPacksOnly, deferUnusedArt, manifestToLoadList, spriteEntry } from './load-list';

describe('test-build arena-only packs (e2e-boot-skip-unused-packs-1223)', () => {
  it('production never trims, whatever the URL says', () => {
    expect(arenaPacksOnly(false, '?ff=arenaDemo')).toBe(false);
    expect(arenaPacksOnly(false, '?hero=fiara')).toBe(false);
  });
  it('test builds trim for straight-to-match URLs only', () => {
    expect(arenaPacksOnly(true, '')).toBe(false);
    expect(arenaPacksOnly(true, '?ff=arenaDemo&manual=1')).toBe(true);
    expect(arenaPacksOnly(true, '?ff=play')).toBe(true);
    expect(arenaPacksOnly(true, '?hero=fiara')).toBe(true);
    expect(arenaPacksOnly(true, '?foe=rokcore')).toBe(true);
  });
  it('cinematic, board and ?ff=allpacks opt out', () => {
    expect(arenaPacksOnly(true, '?ff=cinematicDemo')).toBe(false);
    expect(arenaPacksOnly(true, '?ff=boardDemo')).toBe(false);
    expect(arenaPacksOnly(true, '?ff=arenaDemo,allpacks')).toBe(false);
  });
  it('the trimmed list drops every map Large portrait and the unused results art, nothing else; the default list is unchanged', () => {
    const all = manifestToLoadList('/');
    const trim = manifestToLoadList('/', undefined, true, true);
    const kept = new Set(trim.map((e) => e.key));
    const dropped = all.filter((e) => !kept.has(e.key));
    expect(dropped.length).toBeGreaterThan(20);
    expect(dropped.every((e) => (e.key.startsWith('map:') && e.key.endsWith('Large')) || ARENA_SKIPPED_SPRITES.has(e.key.replace('sprite:', '')))).toBe(true);
    for (const k of ARENA_SKIPPED_SPRITES) {
      expect(all.some((e) => e.key === `sprite:${k}`)).toBe(true);
      expect(kept.has(`sprite:${k}`)).toBe(false);
    }
    expect(trim.some((e) => e.key === 'map:fiara')).toBe(true);
    expect(manifestToLoadList('/', undefined, true, false)).toEqual(all);
  });

  it('deferUnusedArt (every test-build boot) drops the same art; production and allpacks keep everything; the cinematic can fetch pria', () => {
    expect(deferUnusedArt(false, '')).toBe(false);
    expect(deferUnusedArt(true, '?manual=1&seed=7')).toBe(true);
    expect(deferUnusedArt(true, '?ff=allpacks')).toBe(false);
    const all = manifestToLoadList('/');
    const def = manifestToLoadList('/', undefined, true, false, true);
    expect(def).toEqual(manifestToLoadList('/', undefined, true, true));
    expect(manifestToLoadList('/', undefined, true, false, false)).toEqual(all);
    expect(def.length).toBeLessThan(all.length);
    expect(def.some((e) => e.key === 'sprite:pria')).toBe(false);
    expect(def.some((e) => e.key === 'sprite:elementalSigns')).toBe(true);
    expect(spriteEntry('/', 'pria')).toEqual({ key: 'sprite:pria', url: '/assets/img/pria.png' });
    expect(spriteEntry('/', 'nope')).toBeUndefined();
    expect(LAZY_CINEMATIC_SPRITES.every((id) => ARENA_SKIPPED_SPRITES.has(id))).toBe(true);
  });
});
