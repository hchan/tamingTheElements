// @vitest-environment happy-dom
import type { RenderView } from '@core/index';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { climbRung, recordClimbRung } from '../platform/climb-record';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import type { ArenaLaunch } from '../scenes/launch';
import { ARCADE_RACES, DEFAULT_PICK, type ArcadePick } from './arcade-pick';
import { browserTourStorage, TOUR_KEY } from './tour-store';
import { serializeRun, startRun } from './tour-model';
import { tourScreen } from './tour';

/**
 * Whole Ladder climbs, from the first rung to the top and back, as a player lives them. Real screen, match builder and
 * stored records; only Phaser, the arena decorations and the date are faked, and each fight's result is forced.
 */
const h = vi.hoisted(() => ({ launches: [] as unknown[], fights: [] as Array<{ pick: unknown; seed: number }> }));
vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
vi.mock('../fx/aim-view', () => ({ mountAimIndicator: () => undefined }));
vi.mock('../fx/arena-pan', () => ({ mountArenaPan: () => undefined }));
vi.mock('../audio/arcade-audio', () => ({ mountArcadeAudio: () => undefined }));
vi.mock('./tour-preload', () => ({
  preloadBattleModules: async () => {
    const real = await import('./arcade-setup');
    return {
      arcadeSetup: {
        ...real,
        arcadeLaunch: (...args: Parameters<typeof real.arcadeLaunch>) => {
          h.fights.push({ pick: args[0], seed: args[1] });
          return real.arcadeLaunch(...args);
        },
      },
      phaserConfig: {
        createGame: (_host: unknown, launch: unknown) => {
          h.launches.push(launch);
          return { destroy: () => undefined, events: { once: (_e: string, f: () => void) => { f(); } } };
        },
      },
    };
  },
}));

type Store = Pick<Storage, 'getItem' | 'setItem'>;
type Winner = 0 | 1 | -1;

const SEASON = '2026-S4';
/** What the Ladder promises for rungs 1..20, written out here rather than read from the model under test. */
const LEVELS = [...Array<string>(6).fill('easy'), ...Array<string>(8).fill('normal'), ...Array<string>(6).fill('hard')];
const RUNG_AFTER_A_LOSS = [1, 1, 2, 3, 4, 5, 7, 7, 8, 9, 10, 11, 12, 13, 15, 15, 16, 17, 18, 19];
const NOT_SAVED = 'Not saved: this browser blocks storage.';

const rigs: Array<() => void> = [];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  at('2026-12-28T12:00:00Z');
  localStorage.clear();
  h.launches.length = 0;
  h.fights.length = 0;
});
afterEach(() => {
  leave();
  localStorage.clear();
  vi.useRealTimers();
});

const at = (iso: string): void => { vi.setSystemTime(new Date(iso)); };
const $ = (sel: string): HTMLElement => {
  const e = document.querySelector<HTMLElement>(sel);
  if (!e) throw new Error(`${sel} missing`);
  return e;
};
const cardText = (): string => $('#tourChallengesCard').textContent;
const line = (): string | undefined => document.querySelector('.dailyResultLine')?.textContent;
const note = (): string | undefined => document.querySelector('.dailyResultNote')?.textContent;
const stored = (): unknown => JSON.parse(localStorage.getItem('tte.climb') ?? 'null') as unknown;

/** Leaves the tour (Back, or Quit to menu): the screen goes, only what is stored stays. */
function leave(): void {
  for (const unmount of rigs.splice(0)) unmount();
  document.body.replaceChildren();
}

/** The Challenges card on a fresh screen, as after a page load. */
function openChallenges(stores: { climbStore?: Store; dailyStore?: Store } = {}): void {
  leave();
  const host = document.createElement('div');
  document.body.append(host);
  const screen = tourScreen({ flags: { ...DEFAULT_UI_FLAGS }, navigate: vi.fn(), storage: browserTourStorage(), randomSeed: () => 7, ...stores });
  screen.mount(host);
  rigs.push(() => { screen.unmount(); });
  $('#tourChallenges').click();
}

interface Fight {
  readonly launch: ArenaLaunch;
  readonly pick: ArcadePick;
  readonly seed: number;
}

async function start(button = '#tourLadder'): Promise<Fight> {
  const count = h.launches.length + 1;
  $(button).click();
  await vi.waitFor(() => { expect(h.launches.length).toBe(count); });
  const fight = h.fights[count - 1] as { pick: ArcadePick; seed: number };
  return { launch: h.launches[count - 1] as ArenaLaunch, ...fight };
}

/** The knockout and, after its beat, the end of the match, in the order the arena reports them. */
function finish({ launch }: Fight, winner: Winner): void {
  const view = {
    tick: 1500,
    arcade: () => undefined,
    forEachCharacter: (f: (c: unknown) => void) => { f({ id: 0, team: 0, hp: 50, maxHp: 100, flags: 0 }); },
  } as unknown as RenderView;
  launch.arcadeView?.({} as never, view, () => 1);
  launch.onDecided?.({ winner } as never);
  launch.onEnd?.({ winner, activeSlot: 0, capturedIndices: [] });
}

const expectRung = (rung: number): void => {
  expect(cardText()).toContain(`Rung ${String(rung)} of 20`);
  expect(climbRung(SEASON)).toBe(rung);
};

describe('a whole Ladder climb', () => {
  it('wins all 20 rungs, each against its own foe and tier, then keeps fighting at the top', async () => {
    const lead = DEFAULT_PICK.player;
    openChallenges();
    const foes: string[] = [];
    for (let rung = 1; rung <= 20; rung++) {
      expectRung(rung);
      const fight = await start();
      expect(fight.pick.player).toBe(lead);
      expect(fight.pick.level).toBe(LEVELS[rung - 1]);
      expect(fight.pick.handicap).toBe(rung === 7 || rung === 8 ? 'player-up' : undefined);
      expect(fight.launch.setup.p2[0]?.character).toBe(fight.pick.enemy);
      expect(fight.pick.enemy).not.toBe(lead);
      expect(fight.pick.enemy).not.toBe(foes[foes.length - 1]);
      foes.push(fight.pick.enemy);
      finish(fight, 0);
      const to = Math.min(20, rung + 1);
      expect(line()).toBe(`Ladder ${SEASON}: rung ${String(to)} of 20`);
      expect(note()).toBe(rung < 20 ? 'Up a rung!' : 'Top of the ladder!');
      expect(stored()).toEqual({ season: SEASON, rung: to });
      if (rung === 8 || rung === 15) openChallenges(); // a reload between two rungs
    }
    const again = await start();
    expect(again.pick.enemy).toBe(foes[19]);
    finish(again, 0);
    expect(note()).toBe('Top of the ladder!');
    expectRung(20);
    finish(await start(), 1);
    expect(note()).toBe('Down a rung.');
    expectRung(19);
    finish(await start(), 0);
    expectRung(20);
  }, 240_000);

  it('a loss on each rung drops one, never below the tier floor, and the same rung is the same fight again', async () => {
    for (let rung = 1; rung <= 20; rung++) {
      recordClimbRung(SEASON, rung);
      openChallenges();
      const fight = await start();
      finish(fight, 1);
      const to = RUNG_AFTER_A_LOSS[rung - 1] as number;
      expect(note()).toBe(to < rung ? 'Down a rung.' : 'No rung lost: this is the lowest rung of your tier.');
      expectRung(to);
      if (to === rung) {
        const rematch = await start();
        expect([rematch.pick.enemy, rematch.seed]).toEqual([fight.pick.enemy, fight.seed]);
      }
    }
  }, 240_000);

  it('a draw and a Give up each cost one rung; leaving mid-fight costs none and cannot be settled later', async () => {
    recordClimbRung(SEASON, 10);
    openChallenges();
    finish(await start(), -1);
    expect(note()).toBe('The fight was a draw, and a draw counts as a defeat. Down a rung.');
    expectRung(9);

    const given = await start();
    given.launch.onConcede?.(0);
    expect(note()).toBe('Down a rung.');
    expectRung(8);

    const left = await start();
    openChallenges();
    finish(left, 0);
    expectRung(8);
    const back = await start();
    expect([back.pick.enemy, back.seed]).toEqual([left.pick.enemy, left.seed]);
  });

  it('keeps the rung when the lead hero changes, and never sets a hero against itself', async () => {
    openChallenges();
    const first = await start();
    finish(first, 0);
    const other = first.pick.enemy;
    const rest = ARCADE_RACES.filter((r) => r !== other);
    localStorage.setItem(TOUR_KEY, serializeRun(startRun([other, rest[0] ?? other, rest[1] ?? other], 5)));
    for (let rung = 1; rung <= 20; rung++) {
      recordClimbRung(SEASON, rung);
      openChallenges();
      expectRung(rung);
      const fight = await start();
      expect(fight.pick.player).toBe(other);
      expect(fight.pick.enemy).not.toBe(other);
    }
  }, 240_000);
});

describe('the computer clock moved to another season and back', () => {
  it.each([
    ['ahead', '2027-01-02T12:00:00Z', '2027-S1'],
    ['back', '2026-09-30T12:00:00Z', '2026-S3'],
  ])('a fight fought with the clock moved %s does not wipe this season\'s rung', async (_name, moved, season) => {
    recordClimbRung(SEASON, 12);
    at(moved);
    openChallenges();
    expect(cardText()).toContain(`Ladder ${season}:`);
    expect(cardText()).toContain('Rung 1 of 20');
    finish(await start(), 0);
    expect(climbRung(season)).toBe(2);

    at('2026-12-28T12:00:00Z');
    openChallenges();
    expectRung(12);
    at(moved);
    openChallenges();
    expect(cardText()).toContain('Rung 2 of 20');
  });
});

/** A store that stops taking writes: full, or blocked part way through a sitting. */
function fillable(): Store & { full: boolean } {
  const data = new Map<string, string>();
  const store = {
    full: false,
    getItem: (k: string): string | null => data.get(k) ?? null,
    setItem: (k: string, v: string): void => {
      if (store.full) throw new Error('QuotaExceededError');
      data.set(k, v);
    },
  };
  return store;
}

describe('a result the browser will not keep', () => {
  it('Ladder: says the rung was not saved, and still counts it while the screen is open', async () => {
    const climbStore = fillable();
    openChallenges({ climbStore });
    finish(await start(), 0);
    expect(note()).toBe('Up a rung!');
    climbStore.full = true;
    finish(await start(), 0);
    expect(note()).toBe(`Up a rung! ${NOT_SAVED}`);
    expect(line()).toBe(`Ladder ${SEASON}: rung 3 of 20`);
    expect(cardText()).toContain('Rung 3 of 20');
    openChallenges({ climbStore });
    expect(cardText()).toContain('Rung 2 of 20');
  });

  it('Daily Challenge: a better result that is refused is called not saved, not beaten by the old one', async () => {
    const dailyStore = fillable();
    openChallenges({ dailyStore });
    finish(await start('#tourDaily'), 1);
    expect(note()).toBeUndefined();
    dailyStore.full = true;
    finish(await start('#tourDaily'), 0);
    expect(line()).toBe('Daily Challenge 2026-12-28: Victory in 30s');
    expect(note()).toBe(NOT_SAVED);
  });

  it('Daily Challenge: a result that does not beat the stored one is not called refused', async () => {
    const dailyStore = fillable();
    openChallenges({ dailyStore });
    finish(await start('#tourDaily'), 0);
    dailyStore.full = true;
    finish(await start('#tourDaily'), 1);
    expect(note()).toBe('Your best today is still the one above.');
  });
});
