// What a career should hold after each step, kept by the walk itself (career-walk.dom.test.ts). Not a test file.
import { TOUR_AGAIN_ID, TOUR_ENDING_ID } from '@ui/screens/tour';
import { titleForTourClears } from '@ui/screens/titles';
import { BONUS_KEY } from './bonus-stage-store';
import { bonusTier } from './bonus-stage-model';
import { climbMove, climbSeason } from './climb-model';
import { parseRun } from './tour-model';
import { TOUR_KEY } from './tour-store';
import { click, decideFight, fightNow, finishFight, pressNow, rest, type Database, type Outcome } from './career-walk-kit';

export interface Run {
  readonly status: 'playing' | 'lost' | 'over' | 'won';
  readonly stage: number;
  readonly continues: number;
  readonly owed: boolean;
}

interface Daily { readonly won: boolean; readonly timeSec: number }

export interface Career {
  run: Run | null;
  /** Tours started, so that a Bonus Stage can be told from the same one in another run. */
  runs: number;
  /** Bonus Stages whose medal was given: each win earns at most one. */
  readonly paid: Set<string>;
  clears: number;
  survival: number;
  readonly rungs: Map<string, number>;
  readonly daily: Map<string, Daily>;
  readonly medals: { gold: number; silver: number; bronze: number };
  db: Database;
}

export const newCareer = (): Career => ({
  run: null, runs: 0, paid: new Set(), clears: 0, survival: 0, rungs: new Map(), daily: new Map(), medals: { gold: 0, silver: 0, bronze: 0 }, db: 'works',
});

interface Fight {
  readonly kind: 'tour' | 'daily' | 'survival' | 'ladder';
  /** The day and quarter of the card the fight was started from. */
  readonly day: string;
  readonly quarter: string;
  readonly since: number;
  wins: number;
  /** Set once the knockout has been told, while the match end is still to come. */
  decided?: Outcome;
}

/** One open tab: what it last saw of the stored run, and what it is playing. */
export interface Tab {
  seen: string | null;
  fight?: Fight | undefined;
  bonus?: { readonly card: Element; readonly id: string } | undefined;
}

export const newTab = (): Tab => ({ seen: localStorage.getItem(TOUR_KEY) });
export const see = (t: Tab): void => { t.seen = localStorage.getItem(TOUR_KEY); };
const stale = (t: Tab): boolean => t.seen !== localStorage.getItem(TOUR_KEY);

const today = (): string => new Date(Date.now()).toISOString().slice(0, 10);
const season = (): string => climbSeason(today()) ?? 'season';

const CARDS = ['tourPick', 'tourResume', 'tourStage', 'tourSplash', 'tourLost', 'tourOver', TOUR_ENDING_ID, 'tourChallengesCard', 'bonusStage', 'bonusResult', 'battle'];
export const cardNow = (): Element | null => document.querySelector(CARDS.map((c) => `#menu #${c}`).join(', '));

function tourResult(c: Career, t: Tab, won: boolean): void {
  const r = c.run;
  if (!r || r.status !== 'playing' || stale(t)) return;
  if (!won) c.run = { ...r, status: 'lost' };
  else if (r.stage < 8) c.run = { ...r, stage: r.stage + 1, owed: (r.stage + 1) % 3 === 0 };
  else {
    c.run = { ...r, status: 'won', owed: true };
    // A database that refuses every write loses the count, and the card says so.
    if (c.db !== 'failsWrites') c.clears++;
  }
}

/** The result is kept from the knockout on. */
function decide(c: Career, t: Tab, f: Fight, outcome: Outcome): void {
  const won = outcome === 'win';
  if (f.kind === 'tour') {
    tourResult(c, t, won);
    see(t);
  } else if (f.kind === 'daily') {
    const mine = { won, timeSec: (Date.now() - f.since) / 1000 };
    const best = c.daily.get(f.day);
    const better = !best || (mine.won !== best.won ? mine.won : mine.won ? mine.timeSec < best.timeSec : mine.timeSec > best.timeSec);
    if (better) c.daily.set(f.day, mine);
  } else if (f.kind === 'ladder') {
    c.rungs.set(f.quarter, climbMove(c.rungs.get(f.quarter) ?? 1, won));
  } else if (won) {
    c.survival = Math.max(c.survival, f.wins + 1);
  }
}

/** Acts on the fight on screen: ends it (whole, or up to the knockout), or finishes one already decided. */
async function fightStep(c: Career, t: Tab, a: number, b: number): Promise<string> {
  const f = fightNow();
  const fight = t.fight;
  if (!f || !fight) return 'no fight';
  const outcome: Outcome = fight.decided ?? (a < 0.8 ? 'win' : a < 0.92 ? 'lose' : a < 0.96 ? 'draw' : 'quit');
  const whole = fight.decided !== undefined || b < 0.75;
  if (fight.decided === undefined) {
    await rest(Math.floor(b * 20_000));
    decide(c, t, fight, outcome);
    decideFight(f, outcome);
  }
  if (whole) finishFight(f, outcome);
  await rest();
  if (outcome !== 'quit' && !whole) {
    fight.decided = outcome;
    return `${fight.kind} fight: ${outcome}, still in the banner`;
  }
  // The tour's match end reads the stored run again when another tab has moved it on.
  if (fight.kind === 'tour') see(t);
  if (fight.kind === 'survival' && outcome === 'win' && fightNow()) {
    fight.wins++;
    fight.decided = undefined;
  } else t.fight = undefined;
  return `${fight.kind} fight: ${outcome}`;
}

/** Smashes some of the targets, then lets the time run out; or walks away from the window, which pauses the stage. */
async function bonusStep(c: Career, t: Tab, card: Element, a: number, b: number): Promise<string> {
  // A stage that was walked away from waits behind its pause screen; the last one mounted is this tab's.
  if (card.querySelector('.bonusStatus')?.textContent.includes('paused')) {
    const resume = [...document.querySelectorAll<HTMLButtonElement>('#pauseResume')].pop();
    if (resume) pressNow(resume);
  }
  const targets = [...card.querySelectorAll<HTMLButtonElement>('.bonusTarget:not(:disabled)')];
  const hits = Math.floor(a * (targets.length + 1));
  const id = t.bonus?.id ?? '';
  const mine = !stale(t);
  for (const x of targets.slice(0, hits)) pressNow(x);
  if (b < 0.15) {
    if (card.isConnected) {
      window.dispatchEvent(new Event('blur'));
      return `bonus stage: ${String(hits)} smashed, left paused`;
    }
  } else await rest(21_000);
  if (!document.getElementById('bonusResult')) return 'bonus stage still running';
  const score = [...card.querySelectorAll('.bonusTarget:disabled')].reduce((n, x) => n + (x.classList.contains('crystal') ? 250 : 100), 0);
  const tier = bonusTier(score);
  if (tier !== 'none' && !c.paid.has(id)) {
    c.paid.add(id);
    c.medals[tier]++;
  }
  if (mine && c.run?.owed) c.run = { ...c.run, owed: false };
  see(t);
  return `bonus stage: ${String(score)} points`;
}

const CHALLENGES = [['#tourDaily', 'daily'], ['#tourSurvival', 'survival'], ['#tourLadder', 'ladder']] as const;

/** One thing a player does on the World Tour page as it stands. */
export async function tourStep(c: Career, t: Tab, a: number, b: number): Promise<string> {
  if (fightNow() && t.fight) return fightStep(c, t, a, b);
  const card = cardNow();
  const id = card?.id ?? 'nothing';
  const old = stale(t);
  if (card && id === 'tourPick') {
    const start = card.querySelector<HTMLButtonElement>('.tourStartCta');
    if (!start || start.disabled || b < 0.2) {
      await click('#tourChallenges, .tourChallengesCta');
      return 'pick: challenges';
    }
    pressNow(start);
    await rest();
    if (!old) {
      c.runs++;
      c.run = { status: 'playing', stage: 0, continues: 3, owed: false };
    }
    see(t);
    return 'start a tour';
  }
  if (id === 'tourResume') {
    const to = a < 0.75 ? '#tourResumeRun' : a < 0.78 ? '#tourNew' : '#tourChallenges';
    await click(to);
    if (to === '#tourResumeRun') see(t);
    return `resume card: ${to}`;
  }
  if (id === 'tourStage') {
    await click('#tourFight');
    await rest(1500);
    if (old) see(t);
    else t.fight = { kind: 'tour', since: Date.now(), wins: 0, day: today(), quarter: season() };
    return 'fight the stage';
  }
  if (id === 'tourSplash' || id === 'battle' || id === 'nothing') {
    await rest(1500);
    return `wait on ${id}`;
  }
  if (id === 'tourLost') {
    const on = c.run;
    if (a < 0.7 && on && on.continues > 0) {
      await click('#tourContinue');
      if (!old) c.run = { ...on, status: 'playing', continues: on.continues - 1 };
      see(t);
      return 'continue';
    }
    await click('#tourGiveUp');
    if (on && on.continues > 0) await click('#tourGiveUp');
    // With continues left the first press only asks, so another tab's run is noticed by the second.
    if (!old && c.run?.status === 'lost') c.run = { ...c.run, status: 'over' };
    see(t);
    return 'give up the tour';
  }
  if (id === TOUR_ENDING_ID && a < 0.5 && (await click('#tourBonusPlay'))) {
    see(t);
    return 'play the owed bonus stage';
  }
  if (id === TOUR_ENDING_ID || id === 'tourOver') {
    if (a > 0.8) return 'stay on the ending';
    await click(`#${TOUR_AGAIN_ID}`);
    if (!old) c.run = null;
    see(t);
    return 'play again';
  }
  if (card && id === 'bonusStage') return bonusStep(c, t, card, a, b);
  if (id === 'bonusResult') {
    await click('#bonusContinue');
    see(t);
    return 'leave the bonus result';
  }
  const [selector, kind] = CHALLENGES[Math.min(2, Math.floor(a * 3.3))] ?? CHALLENGES[2];
  if (b < 0.1) {
    await click('#tourChallengesBack');
    return 'back from challenges';
  }
  const since = Date.now();
  const day = today();
  const quarter = season();
  await click(selector);
  if (fightNow()) t.fight = { kind, since, wins: 0, day, quarter };
  return `start ${kind}${fightNow() ? '' : ' (card redrawn)'}`;
}

/** Bonus Stages are told apart by the run and the win that earned them. */
export function noteBonus(c: Career, t: Tab): void {
  const card = cardNow();
  if (card?.id !== 'bonusStage' || t.bonus?.card === card) return;
  t.bonus = { card, id: `${String(c.runs)}:${String(c.run?.status === 'won' ? 9 : c.run?.stage)}` };
}

const words = (v: unknown): string => (v === undefined ? 'nothing' : JSON.stringify(v));

/** What is stored must be what was played: nothing lost, nothing counted twice. */
export function storedFaults(c: Career): string[] {
  const out: string[] = [];
  const same = (what: string, stored: unknown, played: unknown): void => {
    const [s, p] = [words(stored), words(played)];
    if (s !== p) out.push(`${what}: stored ${s}, played ${p}`);
  };
  const run = parseRun(localStorage.getItem(TOUR_KEY));
  same('tour run', run ? { status: run.status, stage: run.stage, continues: run.continues, owed: run.bonusOwed === true } : null, c.run);
  const read = <T>(key: string, fallback: T): T => JSON.parse(localStorage.getItem(key) ?? 'null') as T | null ?? fallback;
  same('tour clears', read<{ tourClears?: number }>('Taming the Elements', {}).tourClears ?? 0, c.clears);
  same('survival best', read('tte.survivalBest', 0), c.survival);
  same('medals', read(BONUS_KEY, { gold: 0, silver: 0, bronze: 0 }), c.medals);
  const climb = read<{ season?: string; rung?: number; others?: { season: string; rung: number }[] }>('tte.climb', {});
  const rungs = new Map([climb, ...(climb.others ?? [])].flatMap((r) => (r.season === undefined ? [] : [[r.season, r.rung] as const])));
  for (const [s, rung] of c.rungs) same(`rung of ${s}`, rungs.get(s), rung);
  const daily = read<Record<string, Daily>>('tte.dailyChallengeBest', {});
  for (const [day, best] of c.daily) {
    const kept = daily[day];
    same(`daily best of ${day}`, kept && { won: kept.won, near: Math.abs(kept.timeSec - best.timeSec) < 0.5 }, { won: best.won, near: true });
  }
  return out;
}

/** A card just drawn says what is stored. */
export function cardFaults(c: Career, card: Element): string[] {
  const words = card.textContent;
  const out: string[] = [];
  const wants = (s: string): void => { if (!words.includes(s)) out.push(`#${card.id} does not say "${s}": ${words.slice(0, 300)}`); };
  const r = c.run;
  if (r && card.id === 'tourResume') wants(r.status === 'lost' && r.continues === 0 ? `ended at stage ${String(r.stage + 1)} of 9` : `stage ${String(r.stage + 1)} of 9, ${String(r.continues)} continue${r.continues === 1 ? '' : 's'} left`);
  if (r && card.id === 'tourStage') wants(`Stage ${String(r.stage + 1)} of 9`);
  if (r && card.id === 'tourLost') wants(`Defeat at Stage ${String(r.stage + 1)} of 9`);
  if (card.id === TOUR_ENDING_ID) {
    const title = titleForTourClears(c.clears);
    const shown = card.querySelector('#tourClearTitle')?.textContent ?? '';
    if (shown !== (title ? `Tour: ${title}` : '')) out.push(`victory title "${shown}" with ${String(c.clears)} clears`);
  }
  if (card.id === 'tourChallengesCard') {
    const quarter = /Ladder (\S+):/.exec(words)?.[1] ?? '';
    wants(`Rung ${String(c.rungs.get(quarter) ?? 1)} of 20`);
    for (const m of words.matchAll(/Best: (\d+) win/g)) if (Number(m[1]) !== c.survival) out.push(`challenges say best ${String(m[1])}, played ${String(c.survival)}`);
  }
  return out;
}
