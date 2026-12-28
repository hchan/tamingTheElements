// @vitest-environment happy-dom
import { raceLabel } from '@ui/screens/arcade-versus';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArenaLaunch } from '../scenes/launch';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { ARCADE_RACES, type ArcadePick } from './arcade-pick';
import { FIRST_RUN_KEY } from './first-run-hint';
import { tourScreen } from './tour';
import { loadRun } from './tour-store';

/**
 * A World Tour that is not won cleanly: three defeats and retries, the page reloaded between every two steps, to the ending
 * and into a second tour. Each card must come back unchanged, and the fight must be the one the card announced.
 */
const h = vi.hoisted(() => ({ launches: [] as unknown[], picks: [] as unknown[] }));
vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
vi.mock('./tour-preload', () => ({
  preloadBattleModules: async () => {
    const real = await import('./arcade-setup');
    return {
      arcadeSetup: {
        ...real,
        arcadeLaunch: (...args: Parameters<typeof real.arcadeLaunch>) => {
          h.picks.push(args[0]);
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

const team = ARCADE_RACES.slice(0, 3);
/** Stage (0-based) that is lost once, with what the defeat card promises and what the retry's card then says. */
const LOSSES: Readonly<Record<number, { readonly promise: string; readonly retry: string }>> = {
  2: {
    promise: 'your team gets "You up" (more life, damage and healing)',
    retry: 'Easy, You up (easier for this retry)',
  },
  3: {
    promise: 'the opponent plays on Easy instead of Normal',
    retry: 'Easy, You up (easier for this retry)',
  },
  8: {
    promise: 'your team gets "You up" (more life, damage and healing) and the opponent plays on Normal instead of Hard',
    retry: 'Normal, You up (easier for this retry)',
  },
};
const FIRST_TRY = ['Easy', 'Easy', 'Easy', 'Normal, You up', 'Normal', 'Normal', 'Normal', 'Normal', 'Hard'];

const data = new Map<string, string>();
const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
const rigs: Array<{ unmount: () => void }> = [];

const $ = (sel: string): HTMLElement => {
  const e = document.querySelector<HTMLElement>(sel);
  if (!e) throw new Error(`${sel} missing`);
  return e;
};
const text = (sel: string): string => $(sel).textContent;
const fact = (k: string): string => text(`[data-fact="${k}"] .tourFactValue`);
const card = (): string[] => ['location', 'opponent', 'hour', 'difficulty', 'continues'].map(fact);

/** No card shows a missing value. */
const readable = (): void => { expect(document.body.textContent).not.toMatch(/undefined|null|NaN|\[object/); };

/** A fresh page load over the same storage. */
function load(): void {
  for (const s of rigs.splice(0)) s.unmount();
  document.body.replaceChildren();
  const host = document.createElement('div');
  document.body.append(host);
  const screen = tourScreen({ flags: { ...DEFAULT_UI_FLAGS }, navigate: vi.fn(), storage, randomSeed: () => 31 });
  screen.mount(host);
  rigs.push(screen);
}

/** Reloads and takes the resume card back into the tour, checking that it names the stored place. */
function reload(stage: number, continues: number): void {
  load();
  expect(text('#tourResume')).toContain(`stage ${String(stage)} of 9, ${String(continues)} ${continues === 1 ? 'continue' : 'continues'} left`);
  for (const id of team) expect(text('#tourResume')).toContain(raceLabel(id));
  readable();
  $('#tourResumeRun').click();
}

/** Fight, skip the splash, and check that the match set up is the one the card and the splash announced. */
async function fight(stage: number, continues: number): Promise<ArenaLaunch> {
  const [, opponent, , difficulty] = card();
  const before = h.launches.length;
  $('#tourFight').click();
  readable();
  const announced = [...document.querySelectorAll('#tourSplash .vsName, #tourSplash .vsBenchName')].map((e) => e.textContent);
  $('#tourSplash').click();
  await vi.waitFor(() => { expect(h.launches.length).toBe(before + 1); });
  const launch = h.launches[before] as ArenaLaunch;
  const pick = h.picks[h.picks.length - 1] as ArcadePick;
  const foes = launch.setup.p2.map((m) => m.character);
  expect(launch.setup.p1.map((m) => m.character)).toEqual(team);
  expect(foes.map((id) => raceLabel(id).replace(/ \([^)]*\)/g, '')).join(', ')).toBe(opponent);
  for (const id of [...team, ...foes]) expect(announced.some((a) => a.includes(raceLabel(id))), id).toBe(true);
  expect(announced).toHaveLength(team.length + foes.length);
  expect(difficulty?.toLowerCase().startsWith(pick.level)).toBe(true);
  expect(pick.handicap === 'player-up').toBe(difficulty?.includes('You up'));
  const left = continues === 0 ? 'No continues left' : `${String(continues)} ${continues === 1 ? 'continue' : 'continues'} left`;
  expect(text('#tourHudStage')).toBe(`Stage ${String(stage)} of 9 ${left}`);
  return launch;
}

const end = (launch: ArenaLaunch, winner: 0 | 1): void => {
  launch.onEnd?.({ winner, activeSlot: 0, capturedIndices: [] });
};

beforeEach(() => {
  localStorage.clear();
  data.clear();
  h.launches.length = 0;
  h.picks.length = 0;
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (q: string) => ({ matches: false, media: q, addEventListener: () => undefined, removeEventListener: () => undefined }) as unknown as MediaQueryList,
  );
});
afterEach(() => {
  for (const s of rigs.splice(0)) s.unmount();
  localStorage.removeItem(FIRST_RUN_KEY);
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('a World Tour with defeats, reloaded between every two steps', () => {
  it('keeps the place, the numbers and the fight to the ending, and the next tour starts clean', async () => {
    load();
    team.forEach((id, i) => {
      const slot = $(`#arcadeHero${String(i + 1)}`) as HTMLSelectElement;
      slot.value = id;
      slot.dispatchEvent(new Event('change', { bubbles: true }));
    });
    $('#tourPick form').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    let continues = 3;
    let medals = 0;
    for (let i = 0; i < 9; i++) {
      const stage = i + 1;
      expect(text('h1')).toBe(`Stage ${String(stage)} of 9`);
      expect(fact('difficulty')).toBe(FIRST_TRY[i]);
      expect(fact('continues')).toBe(`${String(continues)} of 3`);
      const first = card();
      reload(stage, continues);
      expect(card()).toEqual(first);
      readable();

      const loss = LOSSES[i];
      if (loss) {
        end(await fight(stage, continues), 1);
        expect(text('h1')).toBe(`Defeat at Stage ${String(stage)} of 9`);
        const defeat = text('#tourLost');
        expect(defeat).toContain(`${String(continues)} of 3 continues left.`);
        expect(defeat).toContain(`Continue makes this fight easier: ${loss.promise}.`);
        expect(text('#tourContinue')).toBe(`Continue (${String(continues)} left)`);
        reload(stage, continues);
        expect(text('#tourLost')).toBe(defeat);
        $('#tourContinue').click();
        continues--;
        expect(fact('difficulty')).toBe(loss.retry);
        expect(fact('continues')).toBe(continues === 0 ? 'None, a defeat ends the tour' : `${String(continues)} of 3`);
        const retry = card();
        reload(stage, continues);
        expect(card()).toEqual(retry);
      }

      end(await fight(stage, continues), 0);
      if (stage % 3 === 0) {
        if (stage < 9) reload(stage + 1, continues); // left before the Bonus Stage ended: it comes first
        for (const b of document.querySelectorAll<HTMLButtonElement>('#bonusStage .bonusTarget')) b.click();
        medals++;
        expect(text('#bonusResult .bonusMedals')).toBe(`Gold medal earned. Medals so far: ${String(medals)} gold, 0 silver, 0 bronze.`);
        readable();
        if (stage < 9) reload(stage + 1, continues);
        else $('#bonusContinue').click();
      } else {
        reload(stage + 1, continues);
      }
    }

    expect(continues).toBe(0);
    expect(text('h1')).toBe('The tour is complete!');
    const summary = 'Stages cleared: 9 of 9.Continues used: 3 of 3 (0 continues left).';
    expect(text('.tourVictoryStats')).toBe(summary);
    await vi.waitFor(() => { expect(document.querySelector('#tourClearTitle')?.textContent).toBe('Tour: Tour Finisher'); });
    readable();
    load();
    expect(text('.tourVictoryStats')).toBe(summary);

    $('#tourAgain').click();
    // The picker still holds the team that won, ready to start.
    $('#tourPick form').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    expect(text('h1')).toBe('Stage 1 of 9');
    expect(fact('difficulty')).toBe('Easy');
    expect(fact('continues')).toBe('3 of 3');
    expect(document.querySelectorAll('#tourPins [data-state="cleared"]')).toHaveLength(0);
    expect(loadRun(storage)).toMatchObject({ stage: 0, continues: 3, status: 'playing', hero: team });
    reload(1, 3);
    await fight(1, 3);
  });
});
