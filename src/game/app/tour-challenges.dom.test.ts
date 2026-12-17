// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { ARCADE_RACES, DEFAULT_PICK } from './arcade-pick';
import { dailyChallenge } from './daily-challenge';
import { dailyPick } from './daily-pick';
import { saveDailyResult } from './daily-best-line';
import { challengesCard, dailyFight, leadHero } from './tour-challenges';
import { serializeRun, startRun } from './tour-model';
import { TOUR_KEY } from './tour-store';
import { seedForStage } from './tour-match';
import { tourScreen } from './tour';

const [A, B, C] = ARCADE_RACES;
if (!A || !B || !C) throw new Error('need three arcade races');

const NOW = Date.UTC(2026, 11, 16, 12, 0, 0);
const DATE = '2026-12-16';

function memory(): { getItem: (k: string) => string | null; setItem: (k: string, v: string) => void; removeItem: (k: string) => void; data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

const rigs: Array<{ unmount: () => void }> = [];
afterEach(() => {
  for (const s of rigs.splice(0)) s.unmount();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

function mount(saved?: ReturnType<typeof startRun>): { host: HTMLElement; daily: ReturnType<typeof memory> } {
  const host = document.createElement('div');
  document.body.append(host);
  const storage = memory();
  if (saved) storage.data.set(TOUR_KEY, serializeRun(saved));
  const daily = memory();
  const screen = tourScreen({ flags: { ...DEFAULT_UI_FLAGS, forceNoWebgl: true }, navigate: vi.fn(), storage, randomSeed: () => 7, now: () => NOW, dailyStore: daily });
  screen.mount(host);
  rigs.push(screen);
  return { host, daily };
}

describe('dailyFight', () => {
  it("uses the day's pick, stage and seed with the lead hero on the player's side", () => {
    const day = dailyPick(DATE);
    const lead = ARCADE_RACES.find((r) => r !== day.player && r !== day.enemy) ?? A;
    const { pick, seed } = dailyFight(lead, DATE);
    expect(pick).toEqual({ ...day, player: lead });
    expect(seed).toBe(seedForStage(dailyChallenge(DATE).seed, day.stage ?? ''));
  });

  it("swaps the foe to the day's hero when the lead is the day's foe", () => {
    const day = dailyPick(DATE);
    const { pick } = dailyFight(day.enemy, DATE);
    expect(pick.player).toBe(day.enemy);
    expect(pick.enemy).toBe(day.player);
  });
});

describe('challengesCard', () => {
  it('with no lead disables Daily Challenge and says why', () => {
    const card = challengesCard({ lead: undefined, date: DATE, onDaily: vi.fn(), onBack: vi.fn() });
    const b = card.querySelector<HTMLButtonElement>('#tourDaily');
    expect(b?.disabled).toBe(true);
    expect(b?.textContent).toContain('needs a lead hero');
    expect(card.textContent).toContain('pick Hero 1');
  });

  it('shows the best line from the store and a result row above the buttons', () => {
    const store = memory();
    saveDailyResult(DATE, { won: true, timeSec: 41.2 }, store);
    const card = challengesCard({ lead: A, date: DATE, store, result: 'Daily Challenge 2026-12-16: Victory in 41s', onDaily: vi.fn(), onBack: vi.fn() });
    expect(card.textContent).toContain('Daily Challenge 2026-12-16: Victory in 41s');
    expect(card.querySelector('#dailyResultRow')?.nextElementSibling?.querySelector('#tourDaily')).not.toBeNull();
  });

  it('leadHero ignores empty and unknown values', () => {
    expect(leadHero('')).toBeUndefined();
    expect(leadHero('nope')).toBeUndefined();
    expect(leadHero(A)).toBe(A);
  });
});

describe('in World Tour', () => {
  it("the picker's Challenges button opens the card with today's pick and the memory-store best, and Back returns", () => {
    const { host, daily } = mount();
    saveDailyResult(DATE, { won: false, timeSec: 9 }, daily);
    host.querySelector<HTMLButtonElement>('#tourChallenges')?.click();
    const card = host.querySelector('#tourChallengesCard');
    expect(card).not.toBeNull();
    const day = dailyFight(DEFAULT_PICK.player, DATE).pick;
    expect(card?.textContent).toContain(`Daily Challenge ${DATE}: Defeat in 9s`);
    expect(card?.textContent).toContain(day.enemy === DEFAULT_PICK.player ? '' : 'against');
    expect(host.querySelector<HTMLButtonElement>('#tourDaily')?.disabled).toBe(false);
    host.querySelector<HTMLButtonElement>('#tourChallengesBack')?.click();
    expect(host.querySelector('#tourPick')).not.toBeNull();
  });

  it('the resume card has Challenges for the saved lead and Back returns to it', () => {
    const { host } = mount(startRun([B, C, A], 5));
    host.querySelector<HTMLButtonElement>('#tourChallenges')?.click();
    expect(host.querySelector('#tourChallengesCard')?.textContent).toContain('No result yet today.');
    host.querySelector<HTMLButtonElement>('#tourChallengesBack')?.click();
    expect(host.querySelector('#tourResume')).not.toBeNull();
  });
});
