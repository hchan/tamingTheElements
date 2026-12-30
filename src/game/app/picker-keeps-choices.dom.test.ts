// @vitest-environment happy-dom
// The choices on the Versus and World Tour pickers survive leaving the picker (picker-keeps-choices-1224). Every way out that
// is a route change (hero drill, Help, Settings, Back and in again, browser Back and Forward) unmounts and remounts the screen.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ARCADE_CHANGE_ID, ARCADE_REMATCH_ID } from '@ui/screens/arcade-versus-results';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { flush } from './flow-kit';
import type { ArcadeLaunchOptions, ArcadeResult } from './arcade-setup';

// Own mocks, not the shared helpers: each test loads fresh modules, and these must keep one launch list across that.
const h = vi.hoisted(() => ({ launches: [] as Array<{ pick: unknown; opts: unknown }> }));
vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
vi.mock('../boot/phaser-config', () => ({
  createGame: () => {
    let once: (() => void) | undefined;
    return { destroy: () => { queueMicrotask(() => once?.()); }, events: { once: (_e: string, fn: () => void) => void (once = fn) } };
  },
}));
vi.mock('./arcade-setup', () => ({
  arcadeLaunch: (pick: unknown, _seed: number, opts: unknown) => {
    h.launches.push({ pick, opts });
    return { setup: {} };
  },
}));

let versus: typeof import('./arcade-versus');
let tour: typeof import('./tour');

// Fresh modules per test: what a picker keeps lives as long as the tab.
beforeEach(async () => {
  vi.resetModules();
  versus = await import('./arcade-versus');
  tour = await import('./tour');
  localStorage.clear();
  h.launches.length = 0;
  host = document.createElement('div');
  document.body.append(host);
});
afterEach(() => {
  versus.unmountArcade();
  tour.unmountTour();
  document.body.replaceChildren();
});

let host: HTMLElement;
const q = (sel: string): HTMLElement => {
  const e = host.querySelector<HTMLElement>(sel);
  if (!e) throw new Error(`${sel} missing`);
  return e;
};
const value = (id: string): string => (q(`#${id}`) as HTMLSelectElement).value;
const setSel = (id: string, to: string): void => {
  const s = q(`#${id}`) as HTMLSelectElement;
  s.value = to;
  s.dispatchEvent(new Event('change', { bubbles: true }));
};
const submit = (): void => {
  q('form').dispatchEvent(new Event('submit', { cancelable: true }));
};
const result = (): ArcadeResult => ({ outcome: 'win', pick: { player: 'sindarosa', enemy: 'fiara', level: 'hard' } }) as ArcadeResult;
const lastOpts = (): ArcadeLaunchOptions => h.launches.at(-1)?.opts as ArcadeLaunchOptions;
const tile = (hero: string): void => {
  q(`.heroTile[data-hero="${hero}"]`).click();
};
/** A stack row as the player reads it: the hero, and whether it is theirs, a suggestion or empty. */
const row = (id: string): string => {
  const r = q(`#${id}`);
  return `${r.dataset['hero'] ?? ''}:${r.dataset['state'] ?? ''}`;
};

const openVersus = (): void => {
  versus.mountArcade(host, { flags: DEFAULT_UI_FLAGS, now: () => 1234, navigate: vi.fn(), replays: { add: vi.fn() } });
};
const leaveAndReturn = (): void => {
  versus.unmountArcade();
  host.replaceChildren();
  openVersus();
};
const fight = async (): Promise<void> => {
  const before = h.launches.length;
  submit();
  await vi.waitFor(() => { expect(h.launches.length).toBe(before + 1); });
  await flush();
};
const click = (id: string): void => {
  q(`#${id}`).click();
};

describe('Versus keeps the picker as it was left', () => {
  it("Two players' 3v3 default does not stay on the computer fight, also after leaving in between", () => {
    openVersus();
    setSel('arcadeSize', '2');
    setSel('arcadeMode', 'local');
    expect(value('arcadeSize')).toBe('3');
    leaveAndReturn();
    setSel('arcadeMode', 'ai');
    expect(value('arcadeSize')).toBe('2');
  });

  it('a Team size chosen while two play stays when the computer takes over', () => {
    openVersus();
    setSel('arcadeMode', 'local');
    setSel('arcadeSize', '2');
    setSel('arcadeMode', 'ai');
    expect(value('arcadeSize')).toBe('2');
  });

  it('a hero the player picked, and one only suggested, come back as they were', () => {
    openVersus();
    setSel('arcadeSize', '1');
    tile('pax');
    const left = [row('roster-player'), row('roster-enemy')];
    expect(left[0]).toBe('pax:mine');
    expect(left[1]).toMatch(/:suggested$/);
    leaveAndReturn();
    expect([row('roster-player'), row('roster-enemy')]).toEqual(left);
  });

  it("the computer hero the player chose comes back as the player's choice", () => {
    openVersus();
    setSel('arcadeSize', '1');
    q('#roster-enemy').click();
    tile('curomo');
    leaveAndReturn();
    expect(row('roster-enemy')).toBe('curomo:mine');
    expect(row('roster-player')).toMatch(/:suggested$/);
  });

  it('an emptied slot comes back empty', () => {
    openVersus();
    setSel('arcadeSize', '3');
    tile('pax');
    click('roster-player'); // a click on your own row removes it
    const left = ['roster-player', 'roster-partner', 'roster-partner2'].map(row);
    expect(left.at(-1)).toBe(':empty');
    leaveAndReturn();
    expect(['roster-player', 'roster-partner', 'roster-partner2'].map(row)).toEqual(left);
    expect((q('#arcadeStart') as HTMLButtonElement).disabled).toBe(true);
  });

  it('team size, AI level, handicap and arena come back, and the arena says it was kept', () => {
    openVersus();
    setSel('arcadeSize', '2');
    setSel('arcadeLevel', 'hard');
    setSel('arcadeHandicap', 'player-up');
    setSel('arcadeStage', 'water');
    leaveAndReturn();
    expect(['arcadeSize', 'arcadeLevel', 'arcadeHandicap', 'arcadeStage'].map(value)).toEqual(['2', 'hard', 'player-up', 'water']);
    expect(q('#arcadeStageHint').textContent).toContain('Kept from last time.');
  });

  it('two players comes back, and so do the computer level and handicap behind it', () => {
    openVersus();
    setSel('arcadeLevel', 'hard');
    setSel('arcadeHandicap', 'enemy-up');
    setSel('arcadeMode', 'local');
    tile('pax');
    leaveAndReturn();
    expect([value('arcadeMode'), value('arcadeSize'), row('roster-player')]).toEqual(['local', '3', 'pax:mine']);
    setSel('arcadeMode', 'ai');
    expect([value('arcadeLevel'), value('arcadeHandicap')]).toEqual(['hard', 'enemy-up']);
  });

  it('the Board tick comes back', () => {
    openVersus();
    click('boardToggle');
    leaveAndReturn();
    expect((q('#boardToggle') as HTMLInputElement).checked).toBe(true);
    expect(q('#arcadeStart').textContent).toBe('Start');
  });

  it('Change fighters after a match, and after a rematch, shows the same picks as before the match', async () => {
    openVersus();
    setSel('arcadeSize', '1');
    tile('pax');
    const left = [row('roster-player'), row('roster-enemy')];
    await fight();
    lastOpts().onResult(result());
    click(ARCADE_REMATCH_ID);
    await flush();
    expect(h.launches[1]?.pick).toEqual(h.launches[0]?.pick);
    lastOpts().onResult(result());
    click(ARCADE_CHANGE_ID);
    expect([row('roster-player'), row('roster-enemy')]).toEqual(left);
  });

  it("a player who joined in comes back as Player 2 with their own pick", async () => {
    openVersus();
    setSel('arcadeSize', '1');
    setSel('arcadeLevel', 'hard');
    await fight();
    lastOpts().onResult(result());
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'j' }));
    q('#joinIn button').click();
    await flush();
    const joined = (h.launches.at(-1)?.pick as { enemy: string }).enemy;
    lastOpts().onResult(result());
    click(ARCADE_CHANGE_ID);
    expect([value('arcadeMode'), row('roster-enemy')]).toEqual(['local', `${joined}:mine`]);
    expect(row('roster-player')).toMatch(/:suggested$/);
    setSel('arcadeMode', 'ai');
    expect(value('arcadeLevel')).toBe('hard');
  });
});

const openTour = (): void => {
  tour.mountTour(host, { flags: DEFAULT_UI_FLAGS, navigate: vi.fn(), storage: undefined, randomSeed: () => 1 });
};
const tourRows = (): string[] => ['tourSlot1', 'tourSlot2', 'tourSlot3'].map(row);

describe('World Tour keeps the team as it was left', () => {
  const setUp = (): string[] => {
    openTour();
    tile('treenoc');
    tile('pax');
    q('#tourSlot2').click(); // remove the second pick: the later slot moves up and the last is empty
    const left = tourRows();
    expect(left[0]).toBe('treenoc:mine');
    expect(left[2]).toBe(':empty');
    return left;
  };

  it('after leaving the screen and returning', () => {
    const left = setUp();
    tour.unmountTour();
    host.replaceChildren();
    openTour();
    expect(tourRows()).toEqual(left);
  });

  it('after Challenges and Back', () => {
    const left = setUp();
    click('tourChallenges');
    click('tourChallengesBack');
    expect(tourRows()).toEqual(left);
  });

  it('an untouched team stays a suggestion', () => {
    openTour();
    const left = tourRows();
    tour.unmountTour();
    host.replaceChildren();
    openTour();
    expect(tourRows()).toEqual(left);
    expect(left.every((r) => r.endsWith(':suggested'))).toBe(true);
  });
});
