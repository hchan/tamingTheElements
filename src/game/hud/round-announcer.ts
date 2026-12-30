import { METER_BAR, ROUND_INTRO_TICKS, ROUNDS_TO_WIN, RoundPhase, SimEventKind, TICK_MS, type RenderArcade, type SimEvent } from '@core/index';
import type { Announcement } from '../a11y/announcer';
import { eventKey } from '../fx/event-deduper';
import { ceilSecs } from './stun-secs';

/**
 * Pure Arcade round announcer (FUN-DESIGN 2.10 and section 3, WP-arcade-announcer-view; no Phaser): turns the round
 * events of `systems/arcade/round.ts` into the big centred banner ("ROUND 1", "FIGHT!", "K.O.", "TIME", "PERFECT", the
 * round and match result) and into lines for the screen-reader live region. Banner times are view ticks (`W.tick`), so a
 * banner holds while the sim is paused and steps with e2e. `round-view.ts` draws it; this file holds the rules.
 */

/** The events the announcer reacts to: every round event, and the Arcade match end. */
export const ROUND_EVENT_KINDS: readonly number[] = [
  SimEventKind.roundStarted, SimEventKind.fight, SimEventKind.ko, SimEventKind.timeOver, SimEventKind.roundEnded,
  SimEventKind.matchEnded,
];
/**
 * "FIGHT!" stays this many ticks (0.6 s, incl. its fade-out); the others hold until the next banner replaces them. qa-r47..r49: at 1 s it
 * was still up when the first hit landed and its big letters sat under the damage number.
 */
export const FIGHT_BANNER_TICKS = 30;
/** A first hit during FIGHT! shortens it to end this many ticks later (0.12 s, the banner's fade-out), so it never sits over the action. */
export const FIGHT_CUT_TICKS = 6;
export const HOLD = Number.MAX_SAFE_INTEGER;
/** Round events remembered: far more than a rollback can reach back over. */
const SEEN_ROUND_EVENTS = 64;
export { TICK_MS };
/** Scale-in of a new banner: from 1 + BANNER_IN_SCALE down to 1 over BANNER_IN_MS (ease-out); none with reduced motion. */
export const BANNER_IN_MS = 600;
const BANNER_IN_SCALE = 1;
/** The timer turns to its warning style from this many game ticks left (10 s). */
export const TIMER_LOW_TICKS = 500;

/** Where the announcer's output goes: the banner (shown while view tick < `until`) and the live region. */
export interface RoundSink {
  /** A banner from view tick `from`; `from` is kept when the main text did not change, so it does not scale in again. */
  banner(main: string, sub: string, from: number, until: number): void;
  say(line: Announcement): void;
}

const RESULT: Readonly<Record<string, string>> = { '0': 'YOU WIN', '1': 'YOU LOSE', '-1': 'DRAW' };
const MATCH: Readonly<Record<string, string>> = { '0': 'VICTORY', '1': 'DEFEAT', '-1': 'DRAW' };
/** Two players at one screen, or a watched replay: "you" would be Player 1 only, so the winner is named. */
const TWO_RESULT: Readonly<Record<string, string>> = { '0': 'PLAYER 1 WINS', '1': 'PLAYER 2 WINS', '-1': 'DRAW' };

export class RoundAnnouncer {
  /**
   * The round events shown, with the winner each named: online a rollback hands one on late, and can give the same
   * result to the other side.
   */
  private readonly seen = new Map<string, number | undefined>();
  private round = 0;
  private won: [number, number] = [0, 0];
  private perfect = false;
  private main = '';
  private from = 0;
  private fightUntil = 0;
  private finalKey = '';

  /** `sudden` reads the sim's sudden-death slot (RenderArcade.sudden); it is set before `roundStarted` is emitted. */
  constructor(
    private readonly sink: RoundSink,
    private readonly sudden: () => boolean = () => false,
    /** The round's summary (`round-result.ts`), spoken after the verdict and the score; '' says nothing more. */
    private readonly detail: (winner: number) => string = () => '',
    /** Local two-player or a replay: banners and lines name the player, never "you". */
    private readonly localTwo = false,
    /** Online: a shown `roundEnded` comes from predicted ticks, so its line waits for `sayRound` from the confirmed fight. */
    private readonly confirmedLater = false,
  ) {}

  /** The live-region line of the round that `e` (`roundEnded`) closed: who won it, the score and `more` (its summary). */
  sayRound(e: SimEvent, more: string): void {
    const n = String(this.round);
    const w = e['winner'] ?? -1;
    this.won = [e['won0'] ?? 0, e['won1'] ?? 0];
    const mine = w === 0 ? `You win round ${n}.` : `You lose round ${n}.`;
    const said = w < 0 ? `Round ${n} is a draw.` : this.localTwo ? `Player ${String(w + 1)} wins round ${n}.` : mine;
    this.sink.say({ key: `roundEnded${n}`, text: `${said} Rounds ${String(this.won[0])} to ${String(this.won[1])}.${more === '' ? '' : ` ${more}`}`, important: false, keep: true });
  }

  /**
   * Catch-up when the view loads after the round already started (its code is a lazy chunk): an intro in progress, or
   * the world before its first tick (round 0, which starts round 1), shows its "ROUND n" banner. A later phase shows no
   * banner, but the round number and score are still taken, for the lines that name them.
   */
  sync(a: Pick<RenderArcade, 'round' | 'phase' | 'roundsWon'> & { sudden?: boolean }, tick: number): void {
    this.won = [a.roundsWon[0], a.roundsWon[1]];
    this.round = Math.max(1, a.round);
    if (a.phase === RoundPhase.intro) this.intro(this.round, tick, false, a.sudden === true);
  }

  /**
   * Once per round, the first frame the fight timer is in its final seconds: a live-region line, with "Super ready" when
   * the player's team (0) holds a full bar (two players: whichever do, by name). View-only; the sim has no event for it.
   */
  finalSeconds(a: Pick<RenderArcade, 'round' | 'phase' | 'timer' | 'meter'>): void {
    if (!finalSecondsActive(a.timer, a.phase, a.round)) return;
    const key = `final${String(a.round)}`;
    if (this.finalKey === key) return;
    this.finalKey = key;
    const ready = a.meter[0] >= METER_BAR;
    const text = this.localTwo ? finalSecondsTwoLine(ready, a.meter[1] >= METER_BAR) : finalSecondsLine(ready);
    this.sink.say({ key, text, important: false });
  }

  consume(events: readonly SimEvent[]): void {
    for (const e of events) {
      // The first hit while FIGHT! is up ends it early (sim-neutral, HUD only).
      if (e.kind === SimEventKind.hitConfirmed && this.main === 'FIGHT!' && e.tick < this.fightUntil - FIGHT_CUT_TICKS) {
        this.fightUntil = e.tick + FIGHT_CUT_TICKS;
        this.sink.banner('FIGHT!', '', this.from, this.fightUntil);
        continue;
      }
      if (!ROUND_EVENT_KINDS.includes(e.kind)) continue;
      if (!this.firstSeen(e)) continue;
      this.on(e);
    }
  }

  /** An online rollback took shown events back: a K.O. that did not happen leaves no banner and no PERFECT. */
  withdraw(gone: readonly SimEvent[]): void {
    if (!gone.some((e) => e.kind === SimEventKind.ko)) return;
    // What was taken back may come back under the same id.
    for (const e of gone) this.seen.delete(eventKey(e));
    this.perfect = false;
    if (this.main !== 'K.O.' && this.main !== 'DOUBLE K.O.') return;
    this.main = '';
    this.sink.banner('', '', this.from, 0);
  }

  private firstSeen(e: SimEvent): boolean {
    const key = eventKey(e);
    if (this.seen.has(key) && this.seen.get(key) === e['winner']) return false;
    this.seen.set(key, e['winner']);
    if (this.seen.size > SEEN_ROUND_EVENTS) this.seen.delete(this.seen.keys().next().value as string);
    return true;
  }

  private show(main: string, sub: string, tick: number, until: number): void {
    if (main !== this.main) this.from = tick;
    this.main = main;
    this.fightUntil = until;
    this.sink.banner(main, sub, this.from, until);
  }

  private intro(round: number, tick: number, say: boolean, sudden: boolean): void {
    this.round = round;
    this.perfect = false;
    const final = !sudden && this.won[0] === ROUNDS_TO_WIN - 1 && this.won[1] === ROUNDS_TO_WIN - 1;
    const main = sudden ? 'SUDDEN DEATH' : final ? 'FINAL ROUND' : `ROUND ${String(round)}`;
    this.show(main, '', tick, tick + 1 + ROUND_INTRO_TICKS);
    if (say) {
      const text = sudden ? 'Sudden death. One hit may decide the match.' : final ? 'Final round.' : `Round ${String(round)}.`;
      this.sink.say({ key: `round${String(round)}`, text, important: sudden });
    }
  }

  private on(e: SimEvent): void {
    const t = e.tick;
    const n = String(this.round);
    switch (e.kind) {
      case SimEventKind.roundStarted:
        this.intro(e['round'] ?? this.round + 1, t, true, this.sudden());
        return;
      case SimEventKind.fight:
        this.show('FIGHT!', '', t, t + FIGHT_BANNER_TICKS);
        this.sink.say({ key: `fight${n}`, text: 'Fight!', important: true });
        return;
      case SimEventKind.ko: {
        // `team` is the KO'd team (-1: both); `perfect` when the winner is still at full HP.
        const team = e['team'] ?? -1;
        // PERFECT is praise: only for the player's own flawless win (the KO'd team is the foe's), never on a round that was lost.
        // Two players at one screen: both are players, so whichever wins flawlessly.
        this.perfect = e['perfect'] === 1 && (team === 1 || (this.localTwo && team === 0));
        const tail = this.perfect ? ' Perfect.' : '';
        this.show(team < 0 ? 'DOUBLE K.O.' : 'K.O.', this.perfect ? 'PERFECT' : '', t, HOLD);
        const one = this.localTwo ? `K.O. Player ${String(2 - team)} knocked out Player ${String(team + 1)}.` : team === 1 ? 'K.O. You knocked out the enemy.' : 'K.O. You were knocked out.';
        const who = team < 0 ? 'Double K.O.' : one;
        this.sink.say({ key: `ko${n}`, text: who + tail, important: true, closes: true });
        return;
      }
      case SimEventKind.timeOver:
        this.show('TIME', '', t, HOLD);
        this.sink.say({ key: `time${n}`, text: 'Time over.', important: true, closes: true });
        return;
      case SimEventKind.roundEnded: {
        const w = e['winner'] ?? -1;
        this.won = [e['won0'] ?? 0, e['won1'] ?? 0];
        const result = w < 0 ? `ROUND ${n} DRAW` : `${(this.localTwo ? TWO_RESULT : RESULT)[String(w)] ?? ''} ROUND ${n}`;
        this.show(this.perfect ? 'PERFECT' : this.main || 'TIME', result, t, HOLD);
        if (!this.confirmedLater) this.sayRound(e, this.detail(w));
        return;
      }
      default: {
        // matchEnded: the live line is the shared one (announcementsFor), which carries the round score in Arcade.
        const w = e['winner'] ?? -1;
        this.show((this.localTwo ? TWO_RESULT : MATCH)[String(w)] ?? 'DRAW', `${String(e['won0'] ?? this.won[0])} - ${String(e['won1'] ?? this.won[1])}`, t, HOLD);
      }
    }
  }
}

/** Scale of a banner `ageMs` after it appeared: an ease-out scale-in; 1 with reduced motion (the text stays). */
export function bannerScale(ageMs: number, reduced: boolean): number {
  if (reduced || ageMs >= BANNER_IN_MS) return 1;
  const k = 1 - Math.max(0, ageMs) / BANNER_IN_MS;
  return 1 + BANNER_IN_SCALE * k * k;
}

/** Whole seconds left on the round timer (rounded up), two digits: 4500 ticks is "90". */
export function timerLabel(ticks: number): string {
  return String(ceilSecs(ticks)).padStart(2, '0');
}

/** The sudden-death round's timer: a word (not only a colour) in front of the seconds, a smaller size and its own colour. */
const SUDDEN_TIMER_COLOR = '#c07ab0';
export const TIMER_COLOR = '#e0dacb';
export const LOW_TIMER_COLOR = '#d98a78';
/** Sudden death is two short lines: one 32 px line was wider than the gap between the life bars and drew over them. */
const SUDDEN_TIMER_PX = 18;
const SUDDEN_LINE_SPACING = -10;

/** Text, colour and font size of the round timer: `SUDDEN 59` in magenta in the sudden-death round, red under 10 s otherwise. */
export function timerStyle(ticks: number, sudden: boolean): { text: string; color: string; px: number; lineSpacing: number } {
  const label = timerLabel(ticks);
  if (sudden) return { text: `SUDDEN\n${label}`, color: SUDDEN_TIMER_COLOR, px: SUDDEN_TIMER_PX, lineSpacing: SUDDEN_LINE_SPACING };
  return { text: label, color: ticks <= TIMER_LOW_TICKS ? LOW_TIMER_COLOR : TIMER_COLOR, px: TIMER_PX, lineSpacing: 0 };
}

/** Round-win pips under the timer: ROUNDS_TO_WIN per team, team 0 left of the centre, team 1 right; filled once won. */
export const PIP_Y = 60;
/** 24 px discs (was 18): readable at a glance at 720p and on a phone (WP-HC1). */
export const PIP_R = 12;
export const PIP_STEP = 26;
/** Gap from the centre line to the nearest pip's centre. */
export const PIP_INNER = 18;
export const TIMER_X = 640;
export const TIMER_Y = 4;
export const TIMER_PX = 34;

export interface Pip {
  readonly x: number;
  readonly team: 0 | 1;
  readonly won: boolean;
}

/** The x centre of one team's pair of pips (for its WINS caption). */
export function pipPairCentre(team: 0 | 1): number {
  const mid = PIP_INNER + ((ROUNDS_TO_WIN - 1) * PIP_STEP) / 2;
  return team === 0 ? TIMER_X - mid : TIMER_X + mid;
}

/** The pips for `won` rounds per team; team 0 fills from the centre outward on its side, team 1 likewise. */
export function pips(won: readonly [number, number]): Pip[] {
  const out: Pip[] = [];
  for (const team of [0, 1] as const) {
    for (let i = 0; i < ROUNDS_TO_WIN; i++) {
      const dx = PIP_INNER + i * PIP_STEP;
      out.push({ x: team === 0 ? TIMER_X - dx : TIMER_X + dx, team, won: won[team] > i });
    }
  }
  return out;
}

/** The cue shown under the round pips in the final seconds. */
export const FINAL_SECONDS_CUE = 'FINAL SECONDS';
/** One pulse of the timer lasts this many view ticks (1 s); it grows by up to FINAL_PULSE_SCALE. */
const FINAL_PULSE_TICKS = 50;
export const FINAL_PULSE_SCALE = 0.15;

/** True while a fight (normal or sudden-death round) has TIMER_LOW_TICKS or fewer game ticks left. */
export function finalSecondsActive(ticks: number, phase: number, round: number): boolean {
  return round > 0 && phase === RoundPhase.fight && ticks <= TIMER_LOW_TICKS;
}

/** Timer scale at view tick `tick`: a 1 s triangle pulse in the final seconds; 1 when not active or with reduced motion. */
export function timerPulse(tick: number, active: boolean, reduced: boolean): number {
  if (!active || reduced) return 1;
  const phase = ((tick % FINAL_PULSE_TICKS) + FINAL_PULSE_TICKS) % FINAL_PULSE_TICKS;
  const half = FINAL_PULSE_TICKS / 2;
  return 1 + FINAL_PULSE_SCALE * (1 - Math.abs(phase - half) / half);
}

/** The screen-reader line for the final seconds. */
export function finalSecondsLine(superReady: boolean): string {
  return superReady ? 'Final seconds. Super ready.' : 'Final seconds.';
}

/** The same line with two players at one screen: "Super ready" names who holds a full bar. */
export function finalSecondsTwoLine(one: boolean, two: boolean): string {
  return `Final seconds.${one ? ' Player 1: super ready.' : ''}${two ? ' Player 2: super ready.' : ''}`;
}
