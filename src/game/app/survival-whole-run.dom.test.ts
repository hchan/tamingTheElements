// @vitest-environment happy-dom
import type { CharacterId } from '@core/index';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArenaLaunch } from '../scenes/launch';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { survivalBest } from '../platform/survival-best';
import { ARCADE_RACES } from './arcade-pick';
import type { ArcadeLaunchOptions, ArcadeResult } from './arcade-setup';
import { FIRST_RUN_KEY } from './first-run-hint';
import { tourScreen } from './tour';
import { serializeRun, startRun } from './tour-model';
import { TOUR_KEY } from './tour-store';

/** Whole Survival runs through the real World Tour screen and fight setup (only Phaser is faked). */
const h = vi.hoisted(() => ({ fights: [] as { launch: unknown; report: unknown }[] }));
vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
vi.mock('./tour-preload', () => ({
  preloadBattleModules: async () => {
    const real = await import('./arcade-setup');
    let report: unknown;
    return {
      arcadeSetup: {
        ...real,
        arcadeLaunch: (pick: Parameters<typeof real.arcadeLaunch>[0], seed: number, o: ArcadeLaunchOptions) => {
          report = o.onResult;
          return real.arcadeLaunch(pick, seed, o);
        },
      },
      phaserConfig: {
        createGame: (_host: unknown, launch: unknown) => {
          h.fights.push({ launch, report });
          return { destroy: () => undefined, events: { once: (_e: string, f: () => void) => { f(); } } };
        },
      },
    };
  },
}));

const team: CharacterId[] = ARCADE_RACES.slice(0, 3);
const data = new Map<string, string>();
const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
let screen: { unmount: () => void } | undefined;

const $ = (sel: string): HTMLElement => {
  const e = document.querySelector<HTMLElement>(sel);
  if (!e) throw new Error(`${sel} missing`);
  return e;
};
const text = (sel: string): string | undefined => document.querySelector(sel)?.textContent ?? undefined;

beforeEach(() => {
  localStorage.clear();
  data.clear();
  h.fights.length = 0;
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (q: string) => ({ matches: false, media: q, addEventListener: () => undefined, removeEventListener: () => undefined }) as unknown as MediaQueryList,
  );
  data.set(TOUR_KEY, serializeRun(startRun(team, 7)));
  const host = document.createElement('div');
  document.body.append(host);
  const s = tourScreen({ flags: { ...DEFAULT_UI_FLAGS }, navigate: vi.fn(), storage, randomSeed: () => 1, now: () => Date.UTC(2026, 11, 28, 12) });
  s.mount(host);
  screen = s;
  $('#tourChallenges').click();
});
afterEach(() => {
  screen?.unmount();
  localStorage.removeItem(FIRST_RUN_KEY);
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

async function fight(n: number): Promise<{ launch: ArenaLaunch; report: (r: Partial<ArcadeResult>) => void }> {
  await vi.waitFor(() => { expect(h.fights.length).toBe(n); });
  const f = h.fights[n - 1] as { launch: ArenaLaunch; report: (r: Partial<ArcadeResult>) => void };
  return f;
}
const matchEnd = (winner: 0 | 1 | -1) => ({ winner, activeSlot: 0, capturedIndices: [] });

describe('a whole Survival run', () => {
  it('carries life to each next fight, keeps the heroes, counts every win once and starts over clean', async () => {
    $('#tourSurvival').click();
    const seeds = new Set<number>();
    let last: CharacterId | undefined;
    for (let round = 1; round <= 40; round++) {
      const f = await fight(round);
      const [me, foe] = [f.launch.setup.p1[0], f.launch.setup.p2[0]];
      expect(f.launch.quitNote).toBe('Quit to menu ends this Survival run.');
      expect(me?.character).toBe(team[0]);
      expect(me?.lifePm).toBe(round === 1 ? undefined : 400);
      expect(foe?.character).not.toBe(team[0]);
      expect(foe?.character).not.toBe(last);
      last = foe?.character;
      seeds.add(f.launch.setup.seed);
      f.launch.onDecided?.(matchEnd(0));
      expect(survivalBest()).toBe(round);
      f.report({ outcome: 'win', lifePm: 400 });
    }
    expect(seeds.size).toBe(40);

    // Give up in the next fight ends the run and keeps the wins.
    (await fight(41)).launch.onConcede?.();
    expect(text('.dailyResultLine')).toBe('Survival: 40 wins');
    expect(text('.dailyResultNote')).toBe('New best!');
    expect(survivalBest()).toBe(40);

    // Two presses of the button start one fight, at full life; a draw ends that run.
    const again = $('#tourSurvival');
    again.click();
    again.click();
    const fresh = await fight(42);
    await vi.dynamicImportSettled();
    expect(h.fights.length).toBe(42);
    expect(fresh.launch.setup.p1[0]?.lifePm).toBeUndefined();
    fresh.launch.onDecided?.(matchEnd(-1));
    fresh.launch.onEnd?.(matchEnd(-1));
    expect(text('.dailyResultLine')).toBe('Survival: 0 wins');
    expect(text('.dailyResultNote')).toBe('The fight was a draw, and a draw counts as a defeat. Best: 40 wins');
    expect(survivalBest()).toBe(40);
  });
});

describe('the card a Survival run ends on', () => {
  it('has the focus on Survival, so Enter does not start the Daily Challenge', async () => {
    $('#tourSurvival').click();
    (await fight(1)).launch.onConcede?.();
    expect(document.activeElement?.id).toBe('tourSurvival');
    // A mashed Enter from the fight is held back, as on the other cards that follow a fight by themselves.
    const press = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
    $('#tourSurvival').dispatchEvent(press);
    expect(press.defaultPrevented).toBe(true);
  });
});
