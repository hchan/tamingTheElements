// @vitest-environment happy-dom
import type { RenderView } from '@core/index';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArenaLaunch } from '../scenes/launch';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { DEFAULT_PICK } from './arcade-pick';
import { ladderFight } from './tour-challenges';
import { tourScreen } from './tour';

/**
 * The three World Tour Challenges from the card to the result, through the real screen and match builder (only Phaser, the
 * arena decorations and the clock are faked).
 */
const h = vi.hoisted(() => ({ launches: [] as unknown[] }));
vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
vi.mock('../fx/aim-view', () => ({ mountAimIndicator: () => undefined }));
vi.mock('../fx/arena-pan', () => ({ mountArenaPan: () => undefined }));
vi.mock('../audio/arcade-audio', () => ({ mountArcadeAudio: () => undefined }));
vi.mock('./tour-preload', () => ({
  preloadBattleModules: async () => ({
    arcadeSetup: await import('./arcade-setup'),
    phaserConfig: {
      createGame: (_host: unknown, launch: unknown) => {
        h.launches.push(launch);
        return { destroy: () => undefined, events: { once: (_e: string, f: () => void) => { f(); } } };
      },
    },
  }),
}));

type Store = Pick<Storage, 'getItem' | 'setItem'>;
const memory = (): Store & { removeItem: (k: string) => void } => {
  const data = new Map<string, string>();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
};
const blocked = (): Store => ({
  getItem: () => { throw new Error('blocked'); },
  setItem: () => { throw new Error('blocked'); },
});

const lead = DEFAULT_PICK.player;
let nowMs = 0;
let stores: { daily: Store; survival: Store; climb: Store };
const rigs: Array<{ unmount: () => void }> = [];

beforeEach(() => {
  nowMs = Date.UTC(2026, 11, 16, 12);
  stores = { daily: memory(), survival: memory(), climb: memory() };
  h.launches.length = 0;
});
afterEach(() => {
  for (const s of rigs.splice(0)) s.unmount();
  document.body.replaceChildren();
});

const $ = (sel: string): HTMLElement => {
  const e = document.querySelector<HTMLElement>(sel);
  if (!e) throw new Error(`${sel} missing`);
  return e;
};
const cardText = (): string => $('#tourChallengesCard').textContent;
const line = (): string => $('.dailyResultLine').textContent;
const note = (): string | undefined => document.querySelector('.dailyResultNote')?.textContent;

/** A fresh page load, then the Challenges card from the hero picker. */
function openChallenges(): { unmount: () => void } {
  for (const s of rigs.splice(0)) s.unmount();
  document.body.replaceChildren();
  const host = document.createElement('div');
  document.body.append(host);
  const screen = tourScreen({
    flags: { ...DEFAULT_UI_FLAGS }, navigate: vi.fn(), storage: memory(), randomSeed: () => 7, now: () => nowMs,
    dailyStore: stores.daily, survivalStore: stores.survival, climbStore: stores.climb,
  });
  screen.mount(host);
  rigs.push(screen);
  $('#tourChallenges').click();
  return screen;
}

async function start(button: string): Promise<ArenaLaunch> {
  const before = h.launches.length;
  $(button).click();
  await vi.waitFor(() => { expect(h.launches.length).toBe(before + 1); });
  return h.launches[before] as ArenaLaunch;
}

/** Plays the fight out: the arena draws a view at `ticks` sim ticks, the clock moves `wallSec`, then the match ends. */
function finish(launch: ArenaLaunch, winner: 0 | 1, ticks = 1500, wallSec = ticks / 50): void {
  const view = {
    tick: ticks,
    arcade: () => undefined,
    forEachCharacter: (f: (c: unknown) => void) => { f({ id: 0, team: 0, hp: 50, maxHp: 100, flags: 0 }); },
  } as unknown as RenderView;
  launch.arcadeView?.({} as never, view, () => 1);
  nowMs += wallSec * 1000;
  launch.onEnd?.({ winner, activeSlot: 0, capturedIndices: [] });
}

describe('Daily Challenge', () => {
  it('times the fight by its own ticks, not by loading or a pause', async () => {
    openChallenges();
    finish(await start('#tourDaily'), 0, 2000, 500);
    expect(line()).toBe('Daily Challenge 2026-12-16: Victory in 40s');
    expect(note()).toBeUndefined();
  });

  it('a second try shows the fight just played and says the best still stands', async () => {
    openChallenges();
    finish(await start('#tourDaily'), 0, 1500);
    finish(await start('#tourDaily'), 1, 1000);
    expect(line()).toBe('Daily Challenge 2026-12-16: Defeat in 20s');
    expect(note()).toBe('Your best today is still the one above.');
    expect(cardText()).toContain('Daily Challenge 2026-12-16: Victory in 30s');
    expect(cardText().indexOf('Victory in 30s')).toBeLessThan(cardText().indexOf('Defeat in 20s'));
  });

  it('with storage blocked shows the fight and says it was not saved', async () => {
    stores.daily = blocked();
    openChallenges();
    finish(await start('#tourDaily'), 0, 1500);
    expect(line()).toBe('Daily Challenge 2026-12-16: Victory in 30s');
    expect(note()).toBe('Not saved: this browser blocks storage.');
  });

  it.each([
    ['the year end', Date.UTC(2026, 11, 31, 23, 59, 50), '2026-12-31', '2027-01-01'],
    ['a leap day', Date.UTC(2028, 1, 28, 23, 59, 50), '2028-02-28', '2028-02-29'],
  ])('a fight over midnight at %s counts for the day it was started', async (_name, at, day, next) => {
    nowMs = at;
    openChallenges();
    finish(await start('#tourDaily'), 0, 1500);
    expect(line()).toBe(`Daily Challenge ${day}: Victory in 30s`);
    expect(cardText()).toContain('No result yet today.');
    finish(await start('#tourDaily'), 1, 500);
    expect(line()).toBe(`Daily Challenge ${next}: Defeat in 10s`);
  });
});

describe('Survival', () => {
  it('keeps the streak when the player leaves in the middle of a run', async () => {
    const screen = openChallenges();
    finish(await start('#tourSurvival'), 0);
    await vi.waitFor(() => { expect(h.launches.length).toBe(2); });
    screen.unmount();
    openChallenges();
    expect(cardText()).toContain('Best: 1 win');
  });

  it('still calls a finished run a new best after saving it round by round', async () => {
    openChallenges();
    finish(await start('#tourSurvival'), 0);
    await vi.waitFor(() => { expect(h.launches.length).toBe(2); });
    finish(h.launches[1] as ArenaLaunch, 1);
    expect(line()).toBe('Survival: 1 win');
    expect(note()).toBe('New best!');
  });
});

describe('What the card says (challenges leftovers)', () => {
  const said = (): string | undefined => document.querySelector('#dailyResultRow .srOnly[role="status"]')?.textContent;

  it('puts the result and its note in a live region once the card is on the page', async () => {
    openChallenges();
    finish(await start('#tourDaily'), 0, 1500);
    expect(said()).toBe('');
    await vi.waitFor(() => { expect(said()).toBe('Daily Challenge 2026-12-16: Victory in 30s'); });
    finish(await start('#tourDaily'), 1, 1000);
    await vi.waitFor(() => { expect(said()).toBe('Daily Challenge 2026-12-16: Defeat in 20s. Your best today is still the one above.'); });
  });

  it('with storage blocked claims no Survival record', async () => {
    stores.survival = blocked();
    openChallenges();
    finish(await start('#tourSurvival'), 0);
    await vi.waitFor(() => { expect(h.launches.length).toBe(2); });
    finish(h.launches[1] as ArenaLaunch, 1);
    expect(line()).toBe('Survival: 1 win');
    expect(note()).toBe('Not saved: this browser blocks storage.');
    expect(cardText()).not.toContain('New best!');
  });

  it('says carried Survival life lasts for round 1 of the next fight only', () => {
    openChallenges();
    expect(cardText()).toContain('Life left after a win carries into round 1 of the next fight only; later rounds start full.');
  });
});

describe('Ladder', () => {
  it('leaves the focus on Ladder after a fight, so Enter does not start the Daily Challenge', async () => {
    openChallenges();
    finish(await start('#tourLadder'), 0);
    expect(document.activeElement?.id).toBe('tourLadder');
    const press = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
    $('#tourLadder').dispatchEvent(press);
    expect(press.defaultPrevented).toBe(true);
  });

  it('with storage blocked still climbs for as long as the page is open', async () => {
    stores.climb = blocked();
    openChallenges();
    finish(await start('#tourLadder'), 0);
    expect(cardText()).toContain('Rung 2 of 20');
    const next = await start('#tourLadder');
    expect(next.setup.p2[0]?.character).toBe(ladderFight(lead, '2026-S4', 2).pick.enemy);
  });

  it('a fight over the season change counts for the old season; the new one starts at the bottom', async () => {
    nowMs = Date.UTC(2026, 11, 31, 23, 59, 50);
    openChallenges();
    finish(await start('#tourLadder'), 0);
    expect(line()).toBe('Ladder 2026-S4: rung 2 of 20');
    expect(cardText()).toContain('Ladder 2027-S1: climb one rung per win');
    expect(cardText()).toContain('Rung 1 of 20');
    expect(stores.climb.getItem('tte.climb')).toContain('2026-S4');
  });

  it.each([['999', 999], ['not a number', 'x'], ['zero', 0]])('a stored rung of %s starts at the bottom', (_name, rung) => {
    stores.climb.setItem('tte.climb', JSON.stringify({ season: '2026-S4', rung }));
    openChallenges();
    expect(cardText()).toContain('Rung 1 of 20');
  });

  it('losses down onto rungs 8 and 7 keep the edge in the card and in the next fight', async () => {
    stores.climb.setItem('tte.climb', JSON.stringify({ season: '2026-S4', rung: 9 }));
    openChallenges();
    const above = await start('#tourLadder');
    expect(above.setup.difficulty).toBe(1);
    finish(above, 1);
    expect(cardText()).toContain('Rung 8 of 20, You up.');
    // Two more losses: down to rung 7, then held there by the tier floor.
    for (let i = 0; i < 2; i++) {
      const next = await start('#tourLadder');
      expect(next.setup.difficulty).toBe(0.8);
      expect(next.onRestart).toBeUndefined();
      finish(next, 1);
      expect(cardText()).toContain('Rung 7 of 20, You up.');
    }
    expect((await start('#tourLadder')).setup.difficulty).toBe(0.8);
  });

  it('holds at the top after winning the last rung, and drops one on a loss', async () => {
    stores.climb.setItem('tte.climb', JSON.stringify({ season: '2026-S4', rung: 20 }));
    openChallenges();
    finish(await start('#tourLadder'), 0);
    expect(line()).toBe('Ladder 2026-S4: rung 20 of 20');
    expect(note()).toBe('Top of the ladder!');
    finish(await start('#tourLadder'), 1);
    expect(line()).toBe('Ladder 2026-S4: rung 19 of 20');
    expect(note()).toBe('Down a rung.');
  });
});
