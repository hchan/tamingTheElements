// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { ARCADE_RACES, DEFAULT_PICK } from './arcade-pick';
import { dailyChallenge } from './daily-challenge';
import { dailyPick } from './daily-pick';
import { dailyTwist } from './daily-twist';
import { saveDailyResult } from './daily-best-line';
import { beginTourSurvival, challengesCard, dailyFight, ladderFight, leadHero, survivalRoundSeed } from './tour-challenges';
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

describe('Challenges card daily twist', () => {
  it("shows the day's twist label in the Daily line", () => {
    const card = challengesCard({ lead: A, date: DATE, onDaily: () => undefined, onBack: () => undefined });
    expect(card.textContent).toContain(dailyTwist(DATE).label);
  });
});

describe('dailyFight', () => {
  it("uses the day's pick, stage and seed with the lead hero on the player's side", () => {
    const day = dailyPick(DATE);
    const lead = ARCADE_RACES.find((r) => r !== day.player && r !== day.enemy) ?? A;
    const { pick, seed } = dailyFight(lead, DATE);
    const { level, handicap } = dailyTwist(DATE);
    expect(pick).toEqual({ ...day, player: lead, level, handicap });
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

describe('Survival in the Challenges card', () => {
  it('has a Survival button next to Daily Challenge, disabled with the same label rule without a lead', () => {
    const none = challengesCard({ lead: undefined, date: DATE, onDaily: vi.fn(), onBack: vi.fn() });
    const b = none.querySelector<HTMLButtonElement>('#tourSurvival');
    expect(b?.disabled).toBe(true);
    expect(b?.textContent).toContain('needs a lead hero');
    const onSurvival = vi.fn();
    const card = challengesCard({ lead: A, date: DATE, survivalBest: 3, onSurvival, onDaily: vi.fn(), onBack: vi.fn() });
    card.querySelector<HTMLButtonElement>('#tourSurvival')?.click();
    expect(onSurvival).toHaveBeenCalledTimes(1);
    expect(card.textContent).toContain('Best: 3 wins');
  });

  it('shows a Survival result line and note once', () => {
    const card = challengesCard({ lead: A, date: DATE, result: 'Survival: 2 wins', resultNote: 'New best!', onDaily: vi.fn(), onBack: vi.fn() });
    expect(card.textContent.split('Survival: 2 wins').length).toBe(2);
    expect(card.querySelector('.dailyResultNote')?.textContent).toBe('New best!');
  });

  it('shows the best streak once when the run just played did not beat it', () => {
    const card = challengesCard({ lead: A, date: DATE, survivalBest: 5, result: 'Survival: 2 wins', resultNote: 'Best: 5 wins', onDaily: vi.fn(), onBack: vi.fn() });
    expect(card.textContent.split('Best: 5 wins').length).toBe(2);
    expect(card.querySelector('.dailyResultNote')?.textContent).toBe('Best: 5 wins');
  });

  it('shows the Daily result once, not in the intro line as well', () => {
    const store = memory();
    const line = saveDailyResult(DATE, { won: true, timeSec: 41.2 }, store) ?? '';
    const card = challengesCard({ lead: A, date: DATE, store, result: line, onDaily: vi.fn(), onBack: vi.fn() });
    expect(card.textContent.split(line).length).toBe(2);
  });
});

describe('beginTourSurvival', () => {
  it('is fixed by the seed, never fights the lead, and round seeds differ', () => {
    const a = beginTourSurvival(A, 11);
    expect(a.foes).toEqual(beginTourSurvival(A, 11).foes);
    expect(a.foes.every((i) => ARCADE_RACES[i] !== A)).toBe(true);
    expect(a.run).toEqual({ round: 1, wins: 0, over: false });
    expect(survivalRoundSeed(11, 1)).not.toBe(survivalRoundSeed(11, 2));
  });
});

describe('Ladder in the Challenges card', () => {
  it('has a Ladder button, disabled with the needs-a-lead label without a lead, showing the rung', () => {
    const none = challengesCard({ lead: undefined, date: DATE, onDaily: vi.fn(), onBack: vi.fn() });
    const b = none.querySelector<HTMLButtonElement>('#tourLadder');
    expect(b?.disabled).toBe(true);
    expect(b?.textContent).toContain('needs a lead hero');
    const onLadder = vi.fn();
    const card = challengesCard({ lead: A, date: DATE, season: '2026-S4', ladderRung: 9, onLadder, onDaily: vi.fn(), onBack: vi.fn() });
    card.querySelector<HTMLButtonElement>('#tourLadder')?.click();
    expect(onLadder).toHaveBeenCalledTimes(1);
    expect(card.textContent).toContain('Rung 9 of 20');
  });

  it('ladderFight is fixed by season and rung, never fights the lead, and the tier sets the level', () => {
    const f = ladderFight(A, '2026-S4', 3);
    expect(ladderFight(A, '2026-S4', 3)).toEqual(f);
    expect(f.pick.enemy).not.toBe(A);
    expect(f.pick.level).toBe('easy');
    expect(ladderFight(A, '2026-S4', 10).pick.level).toBe('normal');
    expect(ladderFight(A, '2026-S4', 18).pick.level).toBe('hard');
    expect(ladderFight(A, '2026-S4', 4).seed).not.toBe(f.seed);
  });

  it.each([[6, undefined], [7, 'player-up'], [8, 'player-up'], [9, undefined], [15, undefined]] as const)(
    'the Ladder pick on rung %i has the handicap %s',
    (rung, handicap) => {
      const { pick } = ladderFight(A, '2026-S4', rung);
      expect(pick.handicap).toBe(handicap);
      expect('handicap' in pick).toBe(handicap !== undefined);
    },
  );

  it.each([[7, 'Rung 7 of 20, You up.'], [8, 'Rung 8 of 20, You up.'], [9, 'Rung 9 of 20.'], [6, 'Rung 6 of 20.']])(
    'the card at rung %i reads "%s"',
    (rung, text) => {
      const card = challengesCard({ lead: A, date: DATE, season: '2026-S4', ladderRung: rung, onDaily: vi.fn(), onBack: vi.fn() });
      expect(card.textContent).toContain(text);
    },
  );

  it('shows a Ladder result line once', () => {
    const card = challengesCard({ lead: A, date: DATE, result: 'Ladder 2026-S4: rung 4 of 20', resultNote: 'Up a rung!', onDaily: vi.fn(), onBack: vi.fn() });
    expect(card.textContent.split('Ladder 2026-S4: rung 4 of 20').length).toBe(2);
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
