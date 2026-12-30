// @vitest-environment happy-dom
import type { RenderView } from '@core/index';
import { raceLabel } from '@ui/screens/arcade-versus';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArenaLaunch } from '../scenes/launch';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { DEFAULT_PICK } from './arcade-pick';
import { todayUtc } from './daily-pick';
import { dailyFight, ladderFight } from './tour-challenges';
import { browserTourStorage } from './tour-store';
import { tourScreen } from './tour';

/**
 * The clock jumps while the Challenges card is up (a laptop asleep overnight, a changed system clock) or while a fight runs.
 * Real screen, match builder, clock reads and localStorage records; only Phaser, the arena decorations and the date are faked.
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

const lead = DEFAULT_PICK.player;
const rigs: Array<{ unmount: () => void }> = [];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  localStorage.clear();
  h.launches.length = 0;
});
afterEach(() => {
  for (const s of rigs.splice(0)) s.unmount();
  document.body.replaceChildren();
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

function openChallenges(): void {
  const host = document.createElement('div');
  document.body.append(host);
  const screen = tourScreen({ flags: { ...DEFAULT_UI_FLAGS }, navigate: vi.fn(), storage: browserTourStorage(), randomSeed: () => 7 });
  screen.mount(host);
  rigs.push(screen);
  $('#tourChallenges').click();
}

async function launched(count: number): Promise<ArenaLaunch> {
  await vi.waitFor(() => { expect(h.launches.length).toBe(count); });
  return h.launches[count - 1] as ArenaLaunch;
}

function finish(launch: ArenaLaunch, winner: 0 | 1): void {
  const view = {
    tick: 1500,
    arcade: () => undefined,
    forEachCharacter: (f: (c: unknown) => void) => { f({ id: 0, team: 0, hp: 50, maxHp: 100, flags: 0 }); },
  } as unknown as RenderView;
  launch.arcadeView?.({} as never, view, () => 1);
  launch.onEnd?.({ winner, activeSlot: 0, capturedIndices: [] });
}

/** A fight that must not have started: the press only redraws the card. */
const redrawn = (): void => {
  expect(document.querySelector('#battle')).toBeNull();
  expect(h.launches).toHaveLength(0);
};

describe('Daily Challenge card after the clock jumps', () => {
  it.each([
    ['a night asleep', '2026-12-27T23:00:00Z', '2026-12-28T07:00:00Z', '2026-12-28'],
    ['a clock moved back a day', '2026-12-28T07:00:00Z', '2026-12-27T07:00:00Z', '2026-12-27'],
  ])('after %s, offers the current day first and records it under that day', async (_name, drawn, pressed, day) => {
    at(drawn);
    openChallenges();
    at(pressed);
    $('#tourDaily').click();
    redrawn();
    const foe = dailyFight(lead, day).pick.enemy;
    expect(cardText()).toContain('New day.');
    expect(cardText()).toContain(`against ${raceLabel(foe)}.`);
    expect(document.activeElement?.id).toBe('tourDaily');
    const said = $('#tourDaily').getAttribute('aria-describedby') ?? '';
    expect(document.getElementById(said)?.textContent).toContain('New day.');

    $('#tourDaily').click();
    const fight = await launched(1);
    expect(fight.setup.p2[0]?.character).toBe(foe);
    finish(fight, 0);
    expect($('.dailyResultLine').textContent).toBe(`Daily Challenge ${day}: Victory in 30s`);
    expect(Object.keys(JSON.parse(localStorage.getItem('tte.dailyChallengeBest') ?? '{}') as object)).toEqual([day]);
  });

  it('a fight that runs past midnight does not call the day it counts for "today"', async () => {
    at('2026-12-27T23:00:00Z');
    openChallenges();
    $('#tourDaily').click();
    finish(await launched(1), 0);
    $('#tourDaily').click();
    const second = await launched(2);
    at('2026-12-28T00:01:00Z');
    finish(second, 1);
    expect($('.dailyResultLine').textContent).toBe('Daily Challenge 2026-12-27: Defeat in 30s');
    expect($('.dailyResultNote').textContent).toBe('Your best for 2026-12-27 is still Victory in 30s.');
    expect(cardText()).toContain('No result yet today.');
  });
});

describe('Daily Challenge card: when the next one starts', () => {
  afterEach(() => { vi.unstubAllEnvs(); });

  it.each([
    ['Asia/Kolkata', /\b0?5[:.]30\b/],
    ['America/Los_Angeles', /\b(0?4|16)[:.]00\b/],
  ])('says the local time in %s of the moment the day changes', (zone, clock) => {
    vi.stubEnv('TZ', zone);
    at('2026-12-27T23:00:00Z');
    openChallenges();
    const next = Date.UTC(2026, 11, 28);
    expect([todayUtc(next - 1), todayUtc(next)]).toEqual(['2026-12-27', '2026-12-28']);
    const local = new Date(next).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    expect(local).toMatch(clock);
    expect(cardText()).toContain(`The next one starts at ${local} your time.`);
  });
});

describe('Ladder and Survival after the clock jumps', () => {
  it('offers the new season before fighting its first rung', async () => {
    at('2026-12-31T23:00:00Z');
    openChallenges();
    at('2027-01-01T07:00:00Z');
    $('#tourLadder').click();
    redrawn();
    expect(cardText()).toContain('New season. Ladder 2027-S1:');
    expect(document.activeElement?.id).toBe('tourLadder');

    $('#tourLadder').click();
    const fight = await launched(1);
    expect(fight.setup.p2[0]?.character).toBe(ladderFight(lead, '2027-S1', 1).pick.enemy);
    finish(fight, 0);
    expect(localStorage.getItem('tte.climb')).toContain('2027-S1');
  });

  it('a new day in the same season starts the Ladder fight at once, and so does Survival', async () => {
    at('2026-12-27T23:00:00Z');
    openChallenges();
    at('2026-12-28T07:00:00Z');
    $('#tourLadder').click();
    finish(await launched(1), 0);
    at('2027-01-01T07:00:00Z');
    $('#tourSurvival').click();
    await launched(2);
  });
});
