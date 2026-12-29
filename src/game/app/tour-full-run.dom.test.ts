// @vitest-environment happy-dom
import { getCharacter, type CharacterId } from '@core/index';
import { raceLabel } from '@ui/screens/arcade-versus';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ArenaLaunch } from '../scenes/launch';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { browserStorage, createLocalSaveStore } from '../platform/storage/local-save-store';
import { ARCADE_RACES } from './arcade-pick';
import { BONUS_KEY, loadRewards } from './bonus-stage-store';
import { FIRST_RUN_KEY } from './first-run-hint';
import { isMeleeRace } from './touch-controls';
import { tourScreen } from './tour';
import { stageKindOfSeed } from './tour-match';
import { TOUR_CONTINUES, TOUR_STAGES, buildTour } from './tour-model';
import { TOUR_KEY, loadRun } from './tour-store';

/**
 * Whole World Tour runs through the real screen, fight setup and Bonus Stage (only Phaser is faked): hero select to the
 * ending, then defeats to game over and a fresh start. The Tour has no difficulty choice: each stage's level is fixed.
 */
const h = vi.hoisted(() => ({ launches: [] as unknown[] }));
vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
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

const KIND: Readonly<Record<string, number>> = { fire: 1, water: 2, earth: 3, air: 4 };
const LEVELS = ['Easy', 'Easy', 'Easy', 'Normal, You up', 'Normal', 'Normal', 'Normal', 'Normal', 'Hard'];
/** Difficulty handed to the match builder per stage: even, except the "You up" stage (stage 4). */
const DIFFICULTY = [1, 1, 1, 0.8, 1, 1, 1, 1, 1];
const ranged = ARCADE_RACES.find((r) => !isMeleeRace(r)) as CharacterId;
const melee = ARCADE_RACES.find((r) => isMeleeRace(r)) as CharacterId;
const teamOf = (lead: CharacterId): CharacterId[] => [lead, ...ARCADE_RACES.filter((r) => r !== lead).slice(0, 2)];

const data = new Map<string, string>();
const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
const rigs: Array<{ unmount: () => void }> = [];

/** A fresh page load over the same storage. */
function load(seed: number): void {
  for (const s of rigs.splice(0)) s.unmount();
  document.body.replaceChildren();
  const host = document.createElement('div');
  document.body.append(host);
  const screen = tourScreen({ flags: { ...DEFAULT_UI_FLAGS }, navigate: vi.fn(), storage, randomSeed: () => seed });
  screen.mount(host);
  rigs.push(screen);
}

const $ = (sel: string): HTMLElement => {
  const e = document.querySelector<HTMLElement>(sel);
  if (!e) throw new Error(`${sel} missing`);
  return e;
};
const text = (sel: string): string => $(sel).textContent;
const fact = (k: string): string => text(`[data-fact="${k}"] .tourFactValue`);

function pickTeam(team: readonly CharacterId[]): void {
  team.forEach((id, i) => { ($(`#arcadeHero${String(i + 1)}`) as HTMLSelectElement).value = id; });
  $('#tourPick form').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
}

/** Fight, skip the splash, and hand back the launch the arena was given. */
async function startFight(): Promise<ArenaLaunch> {
  const before = h.launches.length;
  $('#tourFight').click();
  $('#tourSplash').click();
  await vi.waitFor(() => { expect(h.launches.length).toBe(before + 1); });
  return h.launches[before] as ArenaLaunch;
}
const end = (launch: ArenaLaunch, winner: 0 | 1): void => {
  launch.onEnd?.({ winner, activeSlot: 0, capturedIndices: [] });
};

function smashBonus(): void {
  for (const b of document.querySelectorAll<HTMLButtonElement>('#bonusStage .bonusTarget')) b.click();
}

/** Wins all nine stages from the picker, checking every card, splash and match setup against the ladder. */
async function winTour(lead: CharacterId, seed: number): Promise<void> {
  const team = teamOf(lead);
  pickTeam(team);
  const ladder = buildTour(team, seed);
  const golds = loadRewards(storage).gold; // medals from an earlier tour in the same storage
  for (const [i, stage] of ladder.entries()) {
    const where = stage.location === 'void' ? 'The Eternal Void' : `${stage.location[0]?.toUpperCase() ?? ''}${stage.location.slice(1)}`;
    expect(text('h1')).toBe(`Stage ${String(i + 1)} of 9`);
    expect(fact('location')).toBe(where);
    expect(fact('opponent').split(', ')).toEqual(stage.opponents.map((id) => raceLabel(id).replace(/ \([^)]*\)/g, '')));
    expect(fact('difficulty').trim()).toBe(LEVELS[i]);
    expect(fact('continues').startsWith(`${String(TOUR_CONTINUES)} of 3`)).toBe(true);
    expect($(`#tourPins [data-pin="${String(i + 1)}"]`).dataset['state']).toBe('current');
    expect(document.querySelectorAll('#tourPins [data-state="cleared"]')).toHaveLength(i);

    $('#tourFight').click();
    const boss = i === TOUR_STAGES - 1;
    expect(text('#tourSplash h1')).toBe(boss ? 'Final stage' : `Stage ${String(i + 1)} of 9`);
    expect(text('#tourSplash .vsStageName')).toBe(boss ? where : `${where} arena`);
    expect($('#tourSplash').dataset['boss']).toBe(boss ? 'true' : undefined);
    const before = h.launches.length;
    $('#tourSplash').click();
    await vi.waitFor(() => { expect(h.launches.length).toBe(before + 1); });
    const launch = h.launches[before] as ArenaLaunch;
    expect(launch.setup.p1.map((m) => m.character)).toEqual(team);
    expect(launch.setup.p2.map((m) => m.character)).toEqual(stage.opponents);
    expect(launch.setup.difficulty).toBe(DIFFICULTY[i]);
    if (!boss) expect(stageKindOfSeed(launch.setup.seed)).toBe(KIND[stage.location]);
    else expect(stage.opponents).toHaveLength(1);
    expect(text('#tourHudStage')).toBe(`Stage ${String(i + 1)} of 9 ${String(TOUR_CONTINUES)} continues left`);
    end(launch, 0);
    expect(loadRun(storage)?.status).toBe(boss ? 'won' : 'playing');
    expect(loadRun(storage)?.stage).toBe(boss ? i : i + 1);
    if ((i + 1) % 3 === 0) {
      expect(document.querySelector('#bonusStage')).not.toBeNull();
      // As on the stage card: the focus is on the action, so Enter smashes at once, with the instructions read along.
      const first = $('#bonusStage .bonusTarget');
      expect(document.activeElement).toBe(first);
      expect(text(`#${String(first.getAttribute('aria-describedby'))}`)).toBe('Smash every barrel and crystal before time runs out.');
      smashBonus();
      expect(text('#bonusResult h1')).toBe('Bonus Stage: Gold');
      expect(text('#bonusResult .bonusMedals')).toBe(`Gold medal earned. Medals so far: ${String(golds + (i + 1) / 3)} gold, 0 silver, 0 bronze.`);
      $('#bonusContinue').click();
    } else expect(document.querySelector('#bonusStage')).toBeNull();
  }
}

const clears = async (): Promise<number> => {
  const res = await createLocalSaveStore(browserStorage() ?? localStorage, () => 0).load();
  return res.ok ? res.value.tourClears : -1;
};

beforeEach(() => {
  localStorage.clear();
  data.clear();
  h.launches.length = 0;
  // Reduced motion off: the splash is part of every stage.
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

describe('a whole World Tour', () => {
  it('runs from hero select to the ending, twice (ranged lead, then melee lead)', async () => {
    expect(getCharacter(ranged).id).not.toBe(getCharacter(melee).id);
    let expected = 0;
    for (const [lead, seed] of [[ranged, 11], [melee, 4242]] as const) {
      load(seed);
      if (expected > 0) $('#tourAgain').click();
      await winTour(lead, seed);
      expected++;
      expect(text('h1')).toBe('The tour is complete!');
      expect(text('.tourVictoryStats')).toBe('Stages cleared: 9 of 9.Continues used: 0 of 3 (3 continues left).');
      expect([...document.querySelectorAll('.tourVictoryTeam b')].map((b) => b.textContent)).toEqual(teamOf(lead).map(raceLabel));
      await vi.waitFor(() => { expect(document.querySelector('#tourClearTitle')).not.toBeNull(); });
      expect(await clears()).toBe(expected);
      // Reloading the ending shows it again and counts nothing twice.
      load(seed);
      await vi.waitFor(() => { expect(document.querySelector('#tourClearTitle')).not.toBeNull(); });
      expect(text('h1')).toBe('The tour is complete!');
      expect(await clears()).toBe(expected);
    }
    expect(JSON.parse(data.get(BONUS_KEY) ?? 'null')).toEqual({ gold: 6, silver: 0, bronze: 0 });
  });

  it('loses until no continue is left, ends in Game over, and the next run starts clean', async () => {
    load(5);
    const team = teamOf(melee);
    pickTeam(team);
    end(await startFight(), 0);
    const seeds = new Set<number>();
    for (let left = TOUR_CONTINUES; left >= 0; left--) {
      const launch = await startFight();
      seeds.add(launch.setup.seed);
      expect(launch.setup.p2.map((m) => m.character)).toEqual(buildTour(team, 5)[1]?.opponents);
      end(launch, 1);
      expect(text('h1')).toBe('Defeat at Stage 2 of 9');
      expect(text('#tourLost')).toContain(left > 0 ? `${String(left)} of 3 continues left.` : 'No continues left');
      // A reload between the defeat and the answer keeps the defeat.
      load(5);
      $('#tourResumeRun').click();
      // With none left the tour is over: "See results" is already the summary.
      if (left > 0) $('#tourContinue').click();
    }
    expect(seeds.size).toBe(TOUR_CONTINUES + 1);
    expect(text('h1')).toBe('Game over');
    expect(text('#tourOver')).toContain('Stages cleared: 1 of 9.');
    expect(text('#tourOver')).toContain('Continues used: 3 of 3');
    expect(await clears()).toBe(0);
    // A reload after Game over offers no resume.
    load(6);
    expect(document.querySelector('#tourResume')).toBeNull();
    pickTeam(teamOf(ranged));
    expect(text('h1')).toBe('Stage 1 of 9');
    expect(fact('continues').startsWith('3 of 3')).toBe(true);
    expect(document.querySelectorAll('#tourPins [data-state="cleared"]')).toHaveLength(0);
    expect(loadRun(storage)).toMatchObject({ seed: 6, stage: 0, continues: TOUR_CONTINUES, status: 'playing', hero: teamOf(ranged) });
    expect(data.get(TOUR_KEY)).toBeDefined();
  });

  it('Daily, Ladder and Survival played from a half-finished tour leave the run and its next fight unchanged', async () => {
    load(9);
    const team = teamOf(melee);
    pickTeam(team);
    end(await startFight(), 0);
    const next = await startFight();
    load(9);
    const saved = data.get(TOUR_KEY);
    $('#tourChallenges').click();
    for (const [button, winner] of [['#tourDaily', 0], ['#tourLadder', 1], ['#tourSurvival', 1]] as const) {
      const before = h.launches.length;
      $(button).click();
      await vi.waitFor(() => { expect(h.launches.length).toBe(before + 1); });
      const launch = h.launches[before] as ArenaLaunch;
      expect(launch.setup.p1.map((m) => m.character), button).toEqual([melee]);
      expect(document.querySelector('#tourHudStage'), button).toBeNull();
      end(launch, winner);
      expect(text('h1'), button).toBe('Challenges');
      expect(data.get(TOUR_KEY), button).toBe(saved);
    }
    $('#tourChallengesBack').click();
    $('#tourResumeRun').click();
    expect(text('h1')).toBe('Stage 2 of 9');
    expect((await startFight()).setup).toEqual(next.setup);
    expect(await clears()).toBe(0);
  });

  it('New tour loses nothing until Start tour: leaving the picker keeps the run, starting replaces it', async () => {
    load(9);
    pickTeam(teamOf(melee));
    end(await startFight(), 0);
    const saved = data.get(TOUR_KEY);
    load(21);
    $('#tourNew').click();
    load(21); // Back, Main Menu or Escape from the picker, then World Tour again
    expect(text('#tourResume')).toContain('stage 2 of 9');
    expect(data.get(TOUR_KEY)).toBe(saved);
    $('#tourNew').click();
    pickTeam(teamOf(ranged));
    expect(text('h1')).toBe('Stage 1 of 9');
    expect(loadRun(storage)).toMatchObject({ seed: 21, stage: 0, continues: TOUR_CONTINUES, status: 'playing', hero: teamOf(ranged) });
  });

  it('Challenges then Back on the team screen keeps the team that was picked', () => {
    load(3);
    const team = teamOf(melee);
    team.forEach((id, i) => {
      const slot = $(`#arcadeHero${String(i + 1)}`) as HTMLSelectElement;
      slot.value = id;
      slot.dispatchEvent(new Event('change', { bubbles: true }));
    });
    $('#tourChallenges').click();
    $('#tourChallengesBack').click();
    expect([1, 2, 3].map((n) => ($(`#arcadeHero${String(n)}`) as HTMLSelectElement).value)).toEqual(team);
  });

  it('leaving in the middle of a fight loses nothing and counts nothing: the same fight is offered again', async () => {
    load(9);
    pickTeam(teamOf(ranged));
    end(await startFight(), 0);
    const first = await startFight();
    load(9); // closed mid-fight
    end(first, 0); // a late result from the dead screen is ignored
    expect(loadRun(storage)).toMatchObject({ stage: 1, continues: TOUR_CONTINUES, status: 'playing' });
    $('#tourResumeRun').click();
    const again = await startFight();
    expect(again.setup).toEqual(first.setup);
  });
});
