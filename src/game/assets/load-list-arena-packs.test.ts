import { describe, expect, it } from 'vitest';
import { arenaPacksOnly, manifestToLoadList } from './load-list';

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
  it('the trimmed list drops every map Large portrait and nothing else; the default list is unchanged', () => {
    const all = manifestToLoadList('/');
    const trim = manifestToLoadList('/', undefined, true, true);
    const kept = new Set(trim.map((e) => e.key));
    const dropped = all.filter((e) => !kept.has(e.key));
    expect(dropped.length).toBeGreaterThan(20);
    expect(dropped.every((e) => e.key.startsWith('map:') && e.key.endsWith('Large'))).toBe(true);
    expect(trim.some((e) => e.key === 'map:fiara')).toBe(true);
    expect(manifestToLoadList('/', undefined, true, false)).toEqual(all);
  });
});
