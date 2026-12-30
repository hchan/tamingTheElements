import {
  createSimState, EntityFlag, EntityKind, HP_PM, SUDDEN_HP_PM, teamHpPm, type SimEvent, type SimEventKind,
} from '@core/index';
import { playerName } from '../platform/local-side';
import { plural } from '../platform/text';
import { FreezeRoots } from './freeze-root';

/**
 * Pure rules of the round and match result card ("YOU WIN" / "YOU LOSE" / "DRAW" with the score and what happened),
 * presentation only: it reads sim events, never writes sim state. `round-result-view.ts` draws it; the round announcer
 * speaks the `detailOf` text. "You" is team 0, as everywhere else in the round HUD. Event kinds are numbers checked by
 * type here, as in `arcade-cues.ts`.
 */

type Kinds = typeof SimEventKind;
const ROUND_STARTED: Kinds['roundStarted'] = 53;
const HIT: Kinds['hitConfirmed'] = 41;
const SUPER: Kinds['superStarted'] = 50;
const KO: Kinds['ko'] = 55;
const TIME_OVER: Kinds['timeOver'] = 56;
const SNAG: Kinds['snag'] = 69;
const TRAP_TRIGGERED: Kinds['trapTriggered'] = 72;
const DAMAGE: Kinds['damage'] = 22;
const HAZARD: Kinds['hazardHit'] = 78;
const OT_PULSE: Kinds['otPulse'] = 82;
/** `SnagEvent.rooted` and `TrapReason.overlap` (a trap that caught a foe), as numbers. */
const SNAG_ROOTED = 0;
const TRAP_OVERLAP = 0;
const SPIKE_TRAP = 3;

/** A root that follows its owner's own spike trap going off in the same ticks is that trap's bite (Ashen Maw), not a Snag rope. */
const isTrapBite = (snag: SimEvent, batch: readonly SimEvent[]): boolean =>
  batch.some((o) => o.kind === TRAP_TRIGGERED && o['trap'] === SPIKE_TRAP && o.sourceId === snag.sourceId && o.tick === snag.tick && o.seq < snag.seq);

/** The round card stays 1.2 s (view ticks, the sim's ROUND_END_TICKS; tests/repo/round-result-ticks-drift.test.ts pins them equal) so "ROUND 2" then has the whole 1.4 s intro; the match card holds until the results screen replaces it. */
export const RESULT_TICKS = 60;

export type Tone = 'win' | 'lose' | 'draw';
/** How a round ended. */
export type How = '' | 'ko' | 'double' | 'time';

/** What one team (team 0 unless said) did to its foe, and the foe to it, from the events of one round (or of the match). */
export interface Tally {
  dealt: number;
  taken: number;
  hits: number;
  combo: number;
  snags: number;
  traps: number;
  supers: number;
}

export const emptyTally = (): Tally => ({ dealt: 0, taken: 0, hits: 0, combo: 0, snags: 0, traps: 0, supers: 0 });

/** Who a `damage` or `hazardHit` event took health from. */
const loserOf = (e: SimEvent): number => (e.kind === DAMAGE ? (e['target'] ?? -1) : e.sourceId);

/**
 * Health each fighter had before the tick, spent down by the tick's events, so a killing blow counts only what was left.
 * `note` every fighter after every tick, events or not: that picks up the heals that raise no event.
 */
export class HealthLedger {
  private readonly left: number[] = [];

  note(id: number, hp: number): void {
    this.left[id] = Math.max(0, hp);
  }

  /** `events` with each loss cut to what its fighter still had; a fighter never noted is taken at the event's word. */
  capped(events: readonly SimEvent[]): readonly SimEvent[] {
    return events.map((e) => {
      if (e.kind === OT_PULSE && e['heal'] === 1) {
        const id = e['id'] ?? -1;
        const had = this.left[id];
        if (had !== undefined) this.left[id] = had + (e['amount'] ?? 0);
        return e;
      }
      if (e.kind !== DAMAGE && e.kind !== HAZARD) return e;
      const id = loserOf(e);
      const had = this.left[id];
      if (had === undefined) return e;
      const took = Math.min(had, Math.max(0, e['amount'] ?? 0));
      this.left[id] = had - took;
      return { ...e, amount: took };
    });
  }
}

/** Counts the events of a match into a round tally (reset at each round start) and a match tally. */
export class ResultTally {
  round = emptyTally();
  match = emptyTally();
  how: How = '';
  perfect = false;
  private readonly freezes: FreezeRoots;

  /** `me`: whose numbers these are (two players at one screen have a tally each). */
  constructor(magic: () => boolean = () => false, private readonly me: 0 | 1 = 0) {
    this.freezes = new FreezeRoots(magic);
  }

  /** `teamOf` maps a character id to its team (-1 when unknown); `batch` is the events `e` came with, which tell a Freeze root from a Snag. */
  consume(e: SimEvent, teamOf: (id: number) => number, batch: readonly SimEvent[] = []): void {
    if (e.kind === ROUND_STARTED) {
      this.round = emptyTally();
      this.how = '';
      this.perfect = false;
    } else if (e.kind === KO) {
      this.how = (e['team'] ?? -1) < 0 ? 'double' : 'ko';
      this.perfect = e['perfect'] === 1;
    } else if (e.kind === TIME_OVER) {
      this.how = 'time';
    } else if (e.kind === DAMAGE || e.kind === HAZARD) {
      // Health lost, whatever took it (blows, burns, block chip, thorns, hazards); the caller caps it at what was left.
      const amount = Math.max(0, e['amount'] ?? 0);
      const victim = teamOf(loserOf(e));
      if (victim === 1 - this.me) this.add((t) => { t.dealt += amount; });
      else if (victim === this.me) this.add((t) => { t.taken += amount; });
    } else if (e.kind === HIT) {
      if (teamOf(e['target'] ?? -1) === 1 - this.me) {
        this.add((t) => {
          t.hits++;
          t.combo = Math.max(t.combo, e['combo'] ?? 0);
        });
      }
    } else if (e.kind === SNAG) {
      const freeze = this.freezes.record(e, batch);
      if (!freeze && !isTrapBite(e, batch) && e['reason'] === SNAG_ROOTED && teamOf(e['id'] ?? -1) === 1 - this.me) this.add((t) => t.snags++);
    } else if (e.kind === TRAP_TRIGGERED) {
      // `team` is the trap owner's; only one that caught a foe counts.
      if (e['team'] === this.me && e['reason'] === TRAP_OVERLAP) this.add((t) => t.traps++);
    } else if (e.kind === SUPER) {
      if (teamOf(e['caster'] ?? -1) === this.me) this.add((t) => t.supers++);
    }
  }

  /** An online rollback took `e` back: a super that was not cast is not counted. */
  withdraw(e: SimEvent, teamOf: (id: number) => number): void {
    if (e.kind === SUPER && teamOf(e['caster'] ?? -1) === this.me) this.add((t) => t.supers--);
  }

  private add(f: (t: Tally) => void): void {
    f(this.round);
    f(this.match);
  }
}

/**
 * Roster health left in percent, unrounded, scored by the sim's own time-over rule (`teamHpPm`) so the card agrees with
 * the winner. In sudden death the rule measures against the life each hero started the round with; that start is shown as
 * the tenth of maximum life it is, as the life bars do.
 */
export function healthPct(chars: readonly { hp: number; maxHp: number }[], sudden = false): number {
  const s = createSimState();
  chars.forEach((c, id) => {
    s.kind[id] = EntityKind.character;
    s.flags[id] = EntityFlag.alive;
    s.hp[id] = Math.max(0, c.hp);
    s.maxHp[id] = c.maxHp;
  });
  const { score, full } = teamHpPm(s, 0, sudden);
  if (full === 0) return 0;
  return sudden ? (score * 100 * SUDDEN_HP_PM) / (full * HP_PM) : (score * 100) / full;
}

/** The health numbers as shown: whole percent, with decimals only where two different scores would otherwise read the same. */
function healthShown(health: readonly number[]): string[] {
  const at = (digits: number): string[] => health.map((h) => String(Number(h.toFixed(digits))));
  let digits = 0;
  while (digits < 3 && health.length > 1 && health[0] !== health[1] && at(digits)[0] === at(digits)[1]) digits++;
  return at(digits);
}

export interface ResultInput {
  /** The round number, or 0 for the match card. */
  readonly round: number;
  /** 0 you, 1 the foe, -1 a draw. */
  readonly winner: number;
  readonly won: readonly [number, number];
  readonly how: How;
  readonly perfect: boolean;
  readonly healthPct: number;
  readonly tally: Tally;
  /**
   * Two players at one screen: Player 2's numbers (`healthPct` and `tally` above are then Player 1's). The card names the
   * winner and gives both.
   */
  readonly player2?: { readonly healthPct: number; readonly tally: Tally } | undefined;
}

export interface ResultCard {
  readonly tone: Tone;
  /** The small line over the title: "ROUND 2" or "MATCH". */
  readonly kicker: string;
  /** YOU WIN, YOU LOSE or DRAW. */
  readonly title: string;
  /** How it ended and the score: "PERFECT K.O.  -  ROUNDS 1 - 0". */
  readonly headline: string;
  /** The stat lines. */
  readonly lines: readonly string[];
  /** The summary for the live region, without the verdict (the announcer says that). */
  readonly detail: string;
}

/** The match card says the verdict; a round card says which round and how it went (YOU LOSE after round 1 of 3 read as game over). */
const TITLE: Readonly<Record<Tone, string>> = { win: 'YOU WIN', lose: 'YOU LOSE', draw: 'DRAW' };
const ROUND_VERDICT: Readonly<Record<Tone, string>> = { win: 'WON', lose: 'LOST', draw: 'DRAW' };
const HOW: Readonly<Record<How, string>> = { '': '', ko: 'K.O.', double: 'DOUBLE K.O.', time: 'TIME OVER' };

export const toneOf = (winner: number): Tone => (winner === 0 ? 'win' : winner === 1 ? 'lose' : 'draw');


type Side = { readonly healthPct: number; readonly tally: Tally };

const hitsWord = (n: number): string => (n === 1 ? 'HIT' : 'HITS');

/** The kinds counted on the extras line, with their words on the card and aloud. */
const EXTRAS = [
  { key: 'snags', label: 'SNAGS', said: (n: number) => plural(n, 'snag') },
  { key: 'traps', label: 'TRAPS', said: (n: number) => `${plural(n, 'trap')} sprung` },
  { key: 'supers', label: 'SUPERS', said: (n: number) => plural(n, 'super') },
] as const;

/** The stat lines and spoken sentences for the one player at this screen. */
function oneStats({ healthPct: left, tally: t }: Side): { lines: string[]; said: string[] } {
  const [health = ''] = healthShown([left]);
  const extras = EXTRAS.filter((x) => t[x.key] > 0);
  const dealt = Math.round(t.dealt);
  const taken = Math.round(t.taken);
  return {
    lines: [
      `HEALTH LEFT ${health}%`,
      `DAMAGE ${String(dealt)} DEALT  /  ${String(taken)} TAKEN`,
      `LONGEST COMBO ${String(t.combo)}  /  ${String(t.hits)} ${hitsWord(t.hits)}`,
      ...(extras.length > 0 ? [extras.map((x) => `${x.label} ${String(t[x.key])}`).join('  /  ')] : []),
    ],
    said: [
      `Health left ${health} percent.`,
      `Dealt ${String(dealt)} damage, took ${String(taken)}.`,
      `Longest combo ${String(t.combo)}.`,
      ...extras.map((x) => `${x.said(t[x.key])}.`),
    ],
  };
}

/** The same for two players at one screen: both players' numbers, side by side. What one dealt is what the other took. */
function twoStats(one: Side, two: Side): { lines: string[]; said: string[] } {
  const sides = [one, two];
  const each = (f: (s: Side) => string): string => sides.map((s, n) => `P${String(n + 1)} ${f(s)}`).join('  /  ');
  const aloud = (f: (s: Side) => string): string => sides.map((s, n) => `${playerName(n)} ${f(s)}`).join(', ');
  const extras = EXTRAS.filter((x) => sides.some((s) => s.tally[x.key] > 0));
  const health = healthShown(sides.map((s) => s.healthPct));
  const left = (f: (value: string, n: number) => string, between: string): string => health.map(f).join(between);
  return {
    lines: [
      `HEALTH LEFT  ${left((v, n) => `P${String(n + 1)} ${v}%`, '  /  ')}`,
      `DAMAGE DEALT  ${each((s) => String(Math.round(s.tally.dealt)))}`,
      `COMBO  ${each((s) => `${String(s.tally.combo)} (${String(s.tally.hits)} ${hitsWord(s.tally.hits)})`)}`,
      ...(extras.length > 0 ? [extras.map((x) => `${x.label} ${sides.map((s, n) => `P${String(n + 1)} ${String(s.tally[x.key])}`).join(' ')}`).join('  /  ')] : []),
    ],
    said: [
      `Health left: ${left((v, n) => `${playerName(n)} ${v} percent`, ', ')}.`,
      `Damage dealt: ${aloud((s) => String(Math.round(s.tally.dealt)))}.`,
      `Longest combo: ${aloud((s) => String(s.tally.combo))}.`,
      ...sides.map((s, n) => {
        const own = EXTRAS.filter((x) => s.tally[x.key] > 0).map((x) => x.said(s.tally[x.key]));
        return own.length > 0 ? `${playerName(n)}: ${own.join(', ')}.` : '';
      }),
    ],
  };
}

/** The card for a finished round (`round` > 0) or match (`round` 0). */
export function resultCard(i: ResultInput): ResultCard {
  const two = i.player2 !== undefined;
  // Two players at one screen: a player won whoever it was, so the card wears the winning colour.
  const tone = two && i.winner === 1 ? 'win' : toneOf(i.winner);
  const t = i.tally;
  const match = i.round <= 0;
  const perfect = i.perfect && (i.winner === 0 || (two && i.winner === 1)); // a foe's flawless win is no praise for you
  const how = match ? '' : perfect && i.how === 'ko' ? 'PERFECT K.O.' : HOW[i.how];
  const score = `${match ? 'FINAL ' : ''}ROUNDS ${String(i.won[0])} - ${String(i.won[1])}`;
  const named = i.winner < 0 ? 'DRAW' : `PLAYER ${String(i.winner + 1)} WINS`;
  const own: Side = { healthPct: i.healthPct, tally: t };
  const { lines, said } = i.player2 ? twoStats(own, i.player2) : oneStats(own);
  const how_ = match ? '' : i.how === 'ko' ? (perfect ? 'Perfect knockout' : 'Knockout') : i.how === 'double' ? 'Double knockout' : i.how === 'time' ? 'Time over' : '';
  const detail = [how_ === '' ? '' : `${how_}.`, ...said].filter((x) => x !== '').join(' ');
  return {
    tone,
    kicker: match ? 'MATCH' : two ? `ROUND ${String(i.round)}  -  ${score}` : score,
    title: two ? named : match ? TITLE[tone] : `ROUND ${String(i.round)} ${ROUND_VERDICT[tone]}`,
    headline: match ? score : how,
    lines, detail,
  };
}
