// @vitest-environment happy-dom
/** A save with hundreds of hours in it: a full Garrison, heroes at their XP cap, the top of the Ladder. */
import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { characterId, checkSave, SAVE_LIMITS, type SaveV2 } from '@core/menu-index';
import { createIdbSaveStore } from '../platform/storage/idb-save-store';
import { createLocalSaveStore } from '../platform/storage/local-save-store';
import { onNotice, resetNotices } from '../platform/storage/notices';
import { createMemoryStorage, type SaveStore } from '../platform/storage/save-store';
import { clock, createRigs, fakeGame, freshSave, launchOf, WIN } from './flow-kit';
import { challengesCard } from './tour-challenges';

const m = vi.hoisted(() => ({
  webgl: true,
  createGame: vi.fn(),
  persistence: vi.fn(),
  download: vi.fn((): Promise<void> => Promise.resolve()),
}));

vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => m.webgl }));
vi.mock('../boot/phaser-config', () => ({ createGame: m.createGame }));
vi.mock('./download', () => ({ downloadReplay: m.download }));
vi.mock('../platform/record-setting', () => ({ getRecordSetting: () => false }));

const { AppFlow } = await import('./flow');
const { rig } = createRigs(AppFlow);

beforeAll(async () => {
  await Promise.all([import('@core/lazy-index'), import('../replay/playtest-recorder'), import('../boot/phaser-config')]);
});

/** Waits out a slow machine: the default of one second is too short for a loaded one. */
const until = (check: () => void): Promise<void> => vi.waitFor(check, { timeout: 240_000 });

const notices: string[] = [];
beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  m.createGame.mockReset();
  notices.length = 0;
  resetNotices();
  onNotice((text) => notices.push(text));
});
afterEach(() => {
  document.body.replaceChildren();
});

/** A fresh save grown into a long one: `size` heroes, the first of them (the one that fights) at `xp`. */
function veteran(size: number, chapter: number, xp: number): SaveV2 {
  const base = freshSave();
  const hero = base.garrison[0];
  if (!hero) throw new Error('new game has a garrison');
  const garrison = Array.from({ length: size }, (_, i) => ({ ...hero, id: i === 0 ? hero.id : `vet-${String(i)}`, experience: i === 0 ? xp : 50 }));
  return { ...base, chapter, garrison };
}

/** The real stores; each call opens the same storage afresh, as a reload does. */
const STORES: readonly (readonly [string, () => () => SaveStore])[] = [
  ['localStorage', () => {
    const storage = createMemoryStorage();
    return () => createLocalSaveStore(storage, clock);
  }],
  ['IndexedDB', () => {
    const mirror = createMemoryStorage();
    return () => createIdbSaveStore(mirror, clock, { channel: null });
  }],
];

/** Wins one fight with the save's first hero against two foes, snagging those listed, and returns the results page. */
async function win(save: SaveV2, store: SaveStore, capturedIndices: readonly number[]): Promise<HTMLElement> {
  const hero = save.garrison[0];
  if (!hero) throw new Error('garrison');
  expect((await store.save(save)).ok).toBe(true);
  m.createGame.mockReturnValue(fakeGame());
  const r = await rig({}, { store });
  const foe = (id: string) => ({ id, experience: 1, characterName: hero.characterName });
  const pending = { ui: { mode: 'battle', heroes: [hero], opponents: [foe('a'), foe('b')] }, seed: 5 };
  (r.flow as unknown as { ctx: { state: { pending: unknown } } }).ctx.state.pending = pending;
  r.screens.loading(null).mount(r.host);
  await until(() => { expect(m.createGame).toHaveBeenCalled(); });
  launchOf(m).onEnd?.({ ...WIN, capturedIndices: [...capturedIndices] });
  await until(() => { expect(r.navigate).toHaveBeenCalledWith('victory'); });
  const page = document.createElement('div');
  r.screens.victory(null).mount(page);
  return page;
}

const snagLines = (page: HTMLElement): string[] => [...page.querySelectorAll('p')].map((p) => p.textContent ?? '').filter((t) => t.startsWith('Snagged'));

describe.each(STORES)('a full Garrison on the %s store', (_name, makeStore) => {
  it.each([
    { size: SAVE_LIMITS.garrisonMax - 1, snags: [0, 1], joined: 1 },
    { size: SAVE_LIMITS.garrisonMax, snags: [0], joined: 0 },
  ])('with $size heroes, keeps the save readable and says who did not join', async ({ size, snags, joined }) => {
    const open = makeStore();
    const page = await win(veteran(size, 3, 10), open(), snags);

    const loaded = await open().load();
    if (!loaded.ok || !loaded.value) throw new Error('save lost');
    expect(checkSave(loaded.value).ok).toBe(true);
    expect(loaded.value.garrison).toHaveLength(SAVE_LIMITS.garrisonMax);
    // The win itself is kept: nothing was repaired or restored from a backup.
    expect(loaded.value.garrison[0]?.experience).toBeGreaterThan(10);
    expect(notices).toEqual([]);

    const lines = snagLines(page);
    expect(lines.filter((t) => t.endsWith('!'))).toHaveLength(joined);
    const turnedAway = lines.filter((t) => t.includes(`your Garrison is full (${String(SAVE_LIMITS.garrisonMax)} heroes), so it did not join`));
    expect(turnedAway).toHaveLength(snags.length - joined);
  });
});

describe('a hero with no XP left to earn', () => {
  it.each([
    ['at the chapter cap', 3, 50],
    ['after the last chapter', 5, 400],
  ])('is not told it gained 0 XP (%s)', async (_label, chapter, xp) => {
    const storage = createMemoryStorage();
    const page = await win(veteran(3, chapter, xp), createLocalSaveStore(storage, clock), []);
    expect(page.textContent).not.toContain('gained 0 XP');
    expect(page.textContent).toContain('has no XP left to earn in this chapter.');
  });
});

describe('the Ladder card at the top rung', () => {
  const lines = (rung: number): string =>
    challengesCard({ lead: characterId('fiara'), date: '2027-01-04', ladderRung: rung, season: '2027-S1', onDaily: () => undefined, onBack: () => undefined }).textContent ?? '';

  it('does not promise another rung', () => {
    expect(lines(20)).toContain('Ladder 2027-S1: you are at the top, a loss drops you one, never below your tier. Rung 20 of 20.');
    expect(lines(20)).not.toContain('climb one rung per win');
    expect(lines(19)).toContain('climb one rung per win');
  });
});
