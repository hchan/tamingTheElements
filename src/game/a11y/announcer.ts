import { SimEventKind, StatusId, SUPER_SPECS, TrapKind, TrapReason, type SimEvent } from '@core/index';
import { ffSet } from '../platform/ff-list';
import { codeLabel } from '../platform/input/bindings';
import { elementalShown } from '../platform/cleanse-info';
import { eventsFor, playerName, teamFor } from '../platform/local-side';
import { TICKS_PER_SEC } from '../hud/stun-secs';
import { plural } from '../platform/text';
import { TRAP_WORDS } from '../fx/trap-fx';
import { GEM_POWERUPS } from '../app/gem-powerups';
import { gemTakenView } from '../hud/gem-taken-view';
import { signatureTrapName } from '../hud/kit-names';
import { luminancePhaseLabel } from '../hud/luminance-chip';
import { isBoardMoveLine } from '../app/board-lines';

/** A line for the screen-reader live region. `important` lines bypass throttling and are assertive. */
export interface Announcement {
  readonly key: string;
  readonly text: string;
  readonly important: boolean;
  /** Low-priority chatter (trap lines): dropped first when the queue is over its cap. */
  readonly low?: boolean;
  /** Answers one button press ("Weather not ready"): spoken now or never, and it replaces an older waiting one, so it cannot arrive late and read as the answer to a later key. */
  readonly transient?: boolean;
  /** News that must be heard (a knockout, a tag, a round result): ahead of waiting chatter, never dropped for room, and silenced only by the same words. */
  readonly keep?: boolean;
  /** Closes a round or the match (K.O., time, the winner): chatter still waiting is old news and is dropped, kept lines are folded in. */
  readonly closes?: boolean;
}

/** Pure: sim events to announcements. Hits are deliberately silent (they would flood a screen reader). `teamOf` maps an entity id to its team (trap armed events carry only the owner). */
export function announcementsFor(
  simEvents: readonly SimEvent[],
  simTeamOf: (entity: number) => number = () => 0,
  nameOf: (entity: number) => string | undefined = () => undefined,
  heroIdOf: (entity: number) => string | undefined = () => undefined,
  /** The match runs `withMagic`: water's elemental is Freeze. */
  magic = false,
  /** The local side: its lines are "Your", the other's "Enemy" (an online guest is 1). */
  side: 0 | 1 = 0,
  /** Two players at one screen: nobody is "you", so every line names Player 1 or 2, and both get their own lines. */
  localTwo = false,
  /** The bar count last heard per team; the caller keeps it for the match, this call updates it. */
  meterBars: number[] = [0, 0],
): Announcement[] {
  // From here on team 0 is "mine".
  const events = eventsFor(simEvents, side);
  const teamOf = (entity: number): number => teamFor(simTeamOf(entity), side);
  const out: Announcement[] = [];
  for (const e of events) {
    switch (e.kind) {
      case SimEventKind.swapped: {
        // Classic 2v2 emits only `swapped`; Arcade also emits `tagIn` (announced by the tag view), so skip it there.
        if (events.some((o) => o.kind === SimEventKind.tagIn && o['to'] === e['to'])) break;
        const to = nameOf(e['to'] ?? -1);
        if (to === undefined) break;
        const mine = (e['team'] ?? 0) === 0;
        // An auto-swap after a death follows "defeated": "Pax steps in." reads better than "Tagged in Pax." (nobody pressed tag).
        const afterDeath = events.some((o) => o.kind === SimEventKind.died && (o['team'] ?? 0) === (e['team'] ?? 0));
        const one = afterDeath ? (mine ? `${to} steps in.` : `The enemy sends in ${to}.`) : mine ? `Tagged in ${to}.` : `The enemy tagged in ${to}.`;
        const text = localTwo ? `${playerName(e['team'] ?? 0)} ${afterDeath ? 'sends' : 'tagged'} in ${to}.` : one;
        out.push({ key: `swapped${mine ? 'Mine' : 'Foe'}`, text, important: false });
        break;
      }
      case SimEventKind.captured:
        out.push({ key: 'snagged', text: 'Snagged the opponent.', important: false, keep: true });
        break;
      case SimEventKind.captureFailed:
        out.push({ key: 'snagFailed', text: 'Snag failed.', important: false });
        break;
      case SimEventKind.died:
        // Arcade: the same death is already told by the tag view ("Lavax is down. Rokcore steps in.") or by the round's "K.O." line.
        if (events.some((o) => (o.kind === SimEventKind.tagIn && o['from'] === e.sourceId) || (o.kind === SimEventKind.ko && (o['team'] === -1 || o['team'] === e['team'])))) break;
        out.push(
          e['team'] === 0
            ? { key: 'heroDied', text: `${possessive(0, localTwo)} elemental was defeated.`, important: false, keep: true }
            : { key: 'foeDied', text: localTwo ? `${possessive(1, true)} elemental was defeated.` : 'Enemy elemental defeated.', important: false, keep: true },
        );
        break;
      case SimEventKind.matchEnded: {
        const w = e['winner'] ?? -1;
        // Arcade (best of 3) carries the round score.
        const rounds = e['won0'] === undefined ? '' : ` Rounds ${String(e['won0'])} to ${String(e['won1'] ?? 0)}.`;
        out.push({
          key: 'matchEnded',
          text: (w < 0 ? 'The match ended in a draw.' : localTwo ? `Player ${String(w + 1)} wins the match.` : w === 0 ? 'Victory. You won the match.' : 'Defeat. You lost the match.') + rounds,
          important: true,
          closes: true,
        });
        break;
      }
      case SimEventKind.trapPlaced:
      case SimEventKind.trapArmed:
      case SimEventKind.trapTriggered: {
        // A swarm the other side's Cleanse scattered is told by the Cleanse line, not twice.
        if (isScatteredSwarm(e) && events.some((o) => o.kind === SimEventKind.cleanse && (o['team'] ?? 0) !== e['team'])) break;
        const a = trapAnnouncement(e, teamOf, heroIdOf, localTwo);
        if (a) out.push(a);
        break;
      }
      case SimEventKind.gemTaken: {
        const a = gemAnnouncement(e, localTwo);
        if (a) out.push(a);
        break;
      }
      case SimEventKind.elementalCast: {
        const a = elementalAnnouncement(e, magic, localTwo);
        if (a) out.push(a);
        break;
      }
      case SimEventKind.cleanse: {
        const cleared = e['cleared'] ?? 0;
        const mine = (e['team'] ?? 0) === 0;
        const what = plural(cleared, 'debuff');
        const who = localTwo ? playerName(e['team'] ?? 0) : mine ? 'You' : 'Enemy';
        const theirs = localTwo ? possessive(mine ? 1 : 0, true) : mine ? 'the enemy' : 'your';
        const nothing = localTwo ? `${who} cleansed, nothing was on them.` : mine ? 'You cleansed, nothing was on you.' : 'Enemy cleansed, nothing was on them.';
        // A Cleanse also breaks up an enemy Mote Swarm in reach (the sim emits that first, in the same tick): say so.
        const text = events.some((o) => isScatteredSwarm(o) && o['team'] !== (e['team'] ?? 0))
          ? `${who} cleansed ${cleared > 0 ? `${what} and ` : 'and '}scattered ${theirs} ${TRAP_WORDS[TrapKind.minion] ?? ''}.`
          : cleared > 0 ? `${who} cleansed ${what}.` : nothing;
        out.push({ key: `cleanse${mine ? 'Mine' : 'Foe'}`, text, important: false });
        break;
      }
      case SimEventKind.otPulse: {
        // `status` is a StatusId (over-time.ts emits the status id). Only a damage pulse of burning on your own fighter; the foe's burn and heal pulses stay silent.
        if (e['status'] !== StatusId.burning || e['heal'] !== 0) break;
        const team = teamOf(e['id'] ?? -1);
        if (team === 0) out.push({ key: 'burningMine', text: localTwo ? 'Player 1 is burning.' : 'You are burning.', important: false, low: true });
        else if (localTwo && team === 1) out.push({ key: 'burningFoe', text: 'Player 2 is burning.', important: false, low: true });
        break;
      }
      case SimEventKind.superStarted: {
        const name = SUPER_SPECS[e['superId'] ?? 0]?.name;
        if (name === undefined) break;
        const team = teamOf(e['caster'] ?? -1);
        const mine = team === 0;
        const title = name.toLowerCase().replace(/(^| )([a-z])/g, (_m, sp: string, c: string) => sp + c.toUpperCase());
        out.push({ key: mine ? 'superMine' : 'superFoe', text: `${possessive(team, localTwo)} super: ${title}.`, important: false });
        break;
      }
      case SimEventKind.apocalypse:
        out.push(allHitAnnouncement(e, teamOf, localTwo));
        break;
      case SimEventKind.meterLevel: {
        // One bar pays for a Super, so speak when your meter first holds one; the foe, hits and combos stay silent. Two players: each their own.
        const team = e['team'] ?? 0;
        const had = meterBars[team] ?? 0;
        meterBars[team] = e['bars'] ?? 0;
        if (had > 0 || meterBars[team] === 0 || (team !== 0 && !localTwo)) break;
        out.push({ key: team === 0 ? 'superReady' : 'superReady2', text: localTwo ? `${playerName(team)}: super ready.` : 'Super ready.', important: false });
        break;
      }
      case SimEventKind.luminancePhase: {
        // The opening phase is read too: the chip cannot be heard. Keyed by phase, so a rollback that moves the event says it once.
        const label = luminancePhaseLabel(e['phase'] ?? -1);
        if (label !== undefined) out.push({ key: `dayPhase${String(e['phase'])}`, text: `${label}.`, important: false, low: true });
        break;
      }
      default:
        break;
    }
  }
  return out;
}


/** Whose thing it is: "Your" / "Enemy" from the local side, or "Player N's" with two players at one screen. */
const possessive = (team: number, localTwo: boolean): string => (localTwo ? `${playerName(team)}'s` : team === 0 ? 'Your' : 'Enemy');

/** The late super that hits every enemy is seen only as a shake and a wash, and starts no `superStarted`: this is its one line. */
function allHitAnnouncement(e: SimEvent, teamOf: (entity: number) => number, localTwo: boolean): Announcement {
  const team = teamOf(e['caster'] ?? -1);
  const mine = team === 0;
  const whom = localTwo ? `all of ${possessive(mine ? 1 : 0, true)} team` : mine ? 'all enemies' : 'your whole team';
  const what = (e['hits'] ?? 0) > 0 ? `hits ${whom}` : 'did no damage';
  return { key: mine ? 'allHitMine' : 'allHitFoe', text: `${possessive(team, localTwo)} super ${what}.`, important: false };
}

/** A Mote Swarm a hit or a Cleanse broke up (not one that ran out or lost its owner). */
function isScatteredSwarm(e: SimEvent): boolean {
  return e.kind === SimEventKind.trapTriggered && e['trap'] === TrapKind.minion && e['reason'] === TrapReason.broken;
}

/** The Mote Swarm moves and never "arms": its own words for coming out and for each way of ending (the other trap lines are unchanged). */
function swarmAnnouncement(e: SimEvent, who: string, name: string, own: boolean, side: string): Announcement | undefined {
  if (e.kind === SimEventKind.trapPlaced) return { key: `${side}Placed`, text: `${who} ${name} is loose.`, important: false, low: true };
  if (e.kind === SimEventKind.trapArmed) return undefined;
  const reason = e['reason'] ?? TrapReason.overlap;
  if (reason === TrapReason.timeout) return own ? { key: `${side}Expired`, text: `${who} ${name} ran out.`, important: false, low: true } : undefined;
  const [step, end] = reason === TrapReason.broken ? ['Broken', 'was scattered'] : reason === TrapReason.doused ? ['Doused', 'faded'] : ['Triggered', 'triggered'];
  return { key: `${side}${step}`, text: `${who} ${name} ${end}.`, important: false, low: true };
}

/**
 * Word-only trap lines (polite, never important). Your own traps: placed, armed, triggered, expired, doused, broken; the foe's: placed,
 * triggered, doused and broken, not armed or expired (chatter; with two players at one screen both are "own"). Keys carry the side, the trap kind and the step (two kinds never silence each other), so the Announcer's repeat window
 * (6 s per key) and 3-line queue keep a trap spam quiet.
 */
function trapAnnouncement(e: SimEvent, teamOf: (entity: number) => number, heroIdOf: (entity: number) => string | undefined, localTwo: boolean): Announcement | undefined {
  // trapArmed carries no team: its sourceId is the owner entity.
  const team = e['team'] ?? teamOf(e.sourceId);
  const mine = team === 0;
  const own = mine || localTwo;
  // A live signature trap wears the name the bar and hero panel show (Fiara's is the Fire Bomb kind, so the kind alone would say "Fire Bomb").
  const hero = heroIdOf(e.sourceId);
  const name = (hero === undefined ? undefined : signatureTrapName(hero)) ?? TRAP_WORDS[e['trap'] ?? 0] ?? 'trap';
  const who = possessive(team, localTwo);
  const kind = String(e['trap'] ?? 0);
  const side = mine ? `trapMine${kind}` : `trapFoe${kind}`;
  if (e['trap'] === TrapKind.minion) return swarmAnnouncement(e, who, name, own, side);
  if (e.kind === SimEventKind.trapPlaced) return { key: `${side}Placed`, text: `${who} ${name} placed.`, important: false, low: true };
  if (e.kind === SimEventKind.trapArmed) return own ? { key: `${side}Armed`, text: `${who} ${name} is armed.`, important: false, low: true } : undefined;
  const reason = e['reason'] ?? TrapReason.overlap;
  if (reason === TrapReason.doused) return { key: `${side}Doused`, text: `${who} ${name} doused.`, important: false, low: true };
  if (reason === TrapReason.broken) return { key: `${side}Broken`, text: `${who} ${name} broken.`, important: false, low: true };
  if (reason === TrapReason.timeout) return own ? { key: `${side}Expired`, text: `${who} ${name} expired.`, important: false, low: true } : undefined;
  return { key: `${side}Triggered`, text: `${who} ${name} triggered.`, important: false, low: true };
}

/** Elemental ability lines (FUN-DESIGN 2.24) by element kind (1 fire, 2 water, 3 earth, 4 air): the name, then what it does. */
const ELEMENTAL_LINES: readonly (readonly [string, string])[] = [
  ['', ''],
  ['Ember', 'attack up'],
  ['Tidecall', 'debuffs cleared'],
  ['Stoneskin', 'armour up'],
  ['Gale', 'speed up'],
];

/** "Your Fire gem: Homing shot." / "Enemy Earth gem fizzled." Polite; words carry the element and the power-up, never colour alone. */
function gemAnnouncement(e: SimEvent, localTwo: boolean): Announcement | undefined {
  const v = gemTakenView(e);
  if (!v) return undefined;
  const mine = v.team === 0;
  const label = `${v.element.slice(0, 1).toUpperCase()}${v.element.slice(1)} gem`;
  const power = GEM_POWERUPS[v.element]?.find((p) => p.id === v.powerUpId)?.name;
  const who = possessive(v.team, localTwo);
  const text = power === undefined ? `${who} ${label} fizzled.` : `${who} ${label}: ${power}.`;
  return { key: `gem${mine ? 'Mine' : 'Foe'}${v.element}${power === undefined ? 'Fizzle' : ''}`, text, important: false };
}

/** "Your Gale: speed up." / "Enemy Tidecall: 2 debuffs cleared." (with magic, "Your Freeze: foe rooted."). Polite; the key carries the side and the element. */
function elementalAnnouncement(e: SimEvent, magic: boolean, localTwo: boolean): Announcement | undefined {
  const kind = e['element'] ?? 0;
  const line = ELEMENTAL_LINES[kind];
  if (!line || line[0] === '') return undefined;
  const mine = (e['team'] ?? 0) === 0;
  const cleared = e['cleared'] ?? 0;
  // With magic the sim emits water's cast only when the Freeze lands, and it roots the other side's hero.
  const freeze = magic && kind === 2;
  const name = freeze ? elementalShown('Cleanse', true) : line[0];
  const rooted = localTwo ? `${playerName(mine ? 1 : 0)} is rooted` : mine ? 'foe rooted' : 'you are rooted';
  const what = freeze ? rooted
    : kind === 2 ? (cleared > 0 ? `${plural(cleared, 'debuff')} cleared` : 'nothing to clear') : line[1];
  return { key: `elemental${mine ? 'Mine' : 'Foe'}${String(kind)}`, text: `${possessive(e['team'] ?? 0, localTwo)} ${name}: ${what}.`, important: false };
}

/** A Tag press during the bench cooldown: "Tag ready in 3 seconds." `ticksLeft` is in 50 Hz ticks; undefined when it is ready. */
export function tagNotReady(ticksLeft: number): Announcement | undefined {
  if (ticksLeft <= 0) return undefined;
  const s = Math.ceil(ticksLeft / TICKS_PER_SEC);
  return { key: 'tagNotReady', text: `Tag ready in ${plural(s, 'second')}.`, important: false };
}

export const MATCH_START: Announcement = {
  key: 'matchStart',
  /** Read when said: the key is physical (KeyP), and its name is what this keyboard prints there. */
  get text() {
    return `Match started. Press Shift ${codeLabel('KeyP')} to pause.`;
  },
  important: true,
};

/** The same line for an online match, which neither side can pause. */
export const MATCH_START_ONLINE: Announcement = { ...MATCH_START, text: 'Match started.' };

export const LOW_HEALTH: Announcement = { key: 'lowHealth', text: 'Low health.', important: false };

/** The same line for one of two players at one screen; a key each, so neither silences the other. */
export const lowHealthOf = (team: 0 | 1): Announcement => ({ ...LOW_HEALTH, key: team === 0 ? 'lowHealth' : 'lowHealth2', text: `${playerName(team)}: low health.` });

/** Fires once when health drops to the critical line and re-arms only after it recovers past `rearmAbove`. */
export class LowHealthWatch {
  private armed = true;
  private second: LowHealthWatch | undefined;

  constructor(
    private readonly criticalAt = 0.25,
    private readonly rearmAbove = 0.4,
  ) {}

  /** Player 2's own watch (two players at one screen), with the same thresholds. */
  get playerTwo(): LowHealthWatch {
    return (this.second ??= new LowHealthWatch(this.criticalAt, this.rearmAbove));
  }

  /** `fraction` is 0..1, or undefined when there is no active hero. True exactly when to announce. */
  update(fraction: number | undefined): boolean {
    if (fraction === undefined) return false;
    if (fraction > this.rearmAbove) this.armed = true;
    if (this.armed && fraction <= this.criticalAt && fraction > 0) {
      this.armed = false;
      return true;
    }
    return false;
  }
}

export interface AnnouncerOptions {
  /** Minimum gap between two spoken lines. */
  readonly minGapMs?: number;
  /** The same key is not repeated inside this window. */
  readonly repeatMs?: number;
  /** Most lines kept waiting; older ones are dropped first. */
  readonly maxQueue?: number;
}

/** Gap between spoken lines when `?ff=fastAnnounce` is on (dev and test builds only): e2e specs wait on lines without 1.5 s real-time spacing. */
export const FAST_ANNOUNCE_GAP_MS = 50;

/** The Announcer options for a page: `?ff=fastAnnounce` shrinks the line gap, but only in dev or test builds; production keeps the 1500 ms default. */
export function announcerOptionsFor(search: string, devOrTest: boolean): AnnouncerOptions {
  return devOrTest && ffSet(search).has('fastAnnounce') ? { minGapMs: FAST_ANNOUNCE_GAP_MS } : {};
}

/** Most spoken lines kept in the test history. */
export const ANNOUNCER_HISTORY_CAP = 200;

/** Wraps a speak callback so every spoken line is also appended to `log` (oldest dropped past the cap). With no log (production: no test hook) it returns `speak` unchanged. */
export function withHistory(speak: (text: string, assertive: boolean) => void, log: string[] | undefined): (text: string, assertive: boolean) => void {
  if (log === undefined) return speak;
  return (text, assertive) => {
    log.push(text);
    if (log.length > ANNOUNCER_HISTORY_CAP) log.shift();
    speak(text, assertive);
  };
}

/**
 * True when the whole line only says what is on the Board square under the cursor (`boardLine` kind `cursor`; the test builds
 * its lines there). A frame's joined line that also reports something else does not count.
 */
export function isBoardCursorLine(text: string): boolean {
  return /^(?:(?:Fire|Water|Air|Earth) square|The Nexus), (?:empty|[^,.]+, \d+(?:\.\d+)? health)\.$/.test(text);
}

/** What the repeat window remembers: the key, and for a kept line its words too (two knockouts share a key). */
const heardAs = (a: Announcement): string => (a.keep === true ? `${a.key}:${a.text}` : a.key);

/**
 * Throttle in front of a live region: no flood, no repeats of the same line (Board move lines excepted), important lines
 * (match start/end) go out at once, carrying any lines still waiting. Only the newest Board cursor line waits, outside the
 * queue cap. Time is injected.
 */
export class Announcer {
  /** `announcementsFor`'s memory of the meters: one Announcer lives as long as one arena. */
  readonly meterBars: number[] = [0, 0];
  private lastSent = Number.NEGATIVE_INFINITY;
  private readonly lastByKey = new Map<string, number>();
  /** When a heal was last reported, spoken or not (see `say`). */
  private lastHeal = Number.NEGATIVE_INFINITY;
  private queue: Announcement[] = [];
  /**
   * The Board square last read out, so going back to it is silent only while it is still the newest one heard. Told apart by
   * key, which names the square: two empty squares of one element read the same, and each must be heard.
   */
  private lastCursor: { readonly key: string; readonly at: number } | undefined;
  private readonly minGap: number;
  private readonly repeat: number;
  private readonly maxQueue: number;

  constructor(
    private readonly speak: (text: string, assertive: boolean) => void,
    private readonly now: () => number,
    opts: AnnouncerOptions = {},
  ) {
    this.minGap = opts.minGapMs ?? 1500;
    this.repeat = opts.repeatMs ?? 6000;
    this.maxQueue = opts.maxQueue ?? 3;
  }

  say(a: Announcement): void {
    const t = this.now();
    if (a.key === 'healed') {
      // A water patch or a mend heals about once a second: read the steady heal once, again only after a quiet repeat window.
      const heard = this.lastHeal;
      this.lastHeal = t;
      if (this.queue.some((q) => q.key === a.key)) return;
      if (this.lastByKey.has(a.key) && t - heard < this.repeat) return;
    }
    const prev = this.lastByKey.get(heardAs(a));
    if (a.transient === true) {
      // Direct feedback to a key: spoken at once (it may skip the gap), never queued; the same line repeats at most once per window.
      if (prev === undefined || t - prev >= this.repeat) this.send(a, t);
      return;
    }
    if (!a.important && isBoardCursorLine(a.text)) {
      // The cursor has left the waiting square, whether or not the new one is read.
      this.queue = this.queue.filter((q) => !isBoardCursorLine(q.text));
      if (this.lastCursor?.key === a.key && t - this.lastCursor.at < this.repeat) return;
    } else if (!a.important && !isBoardMoveLine(a.text) && prev !== undefined && t - prev < this.repeat) {
      // (A Board move line repeats word for word when one hero moves twice to the same kind of square: a new move, not a repeat.)
      return;
    }
    if (a.important) {
      if (a.closes === true) this.queue = this.queue.filter((q) => q.keep === true);
      // Lines still waiting (e.g. a capture on the same tick as the win) are folded in, so none is lost.
      const waiting = this.queue.map((q) => q.text);
      const square = this.queue.find((q) => isBoardCursorLine(q.text));
      if (square !== undefined) this.lastCursor = { key: square.key, at: t };
      this.queue = [];
      this.send({ ...a, text: [...waiting, a.text].join(' ') }, t);
      return;
    }
    if (this.queue.length === 0 && t - this.lastSent >= this.minGap) {
      this.send(a, t);
      return;
    }
    // A line already waiting is not read a second time (a Board move line with the same words is a new move).
    if (!isBoardMoveLine(a.text) && this.queue.some((q) => q.key === a.key && q.text === a.text)) return;
    const chatter = a.keep === true ? this.queue.findIndex((q) => q.keep !== true) : -1;
    this.queue.splice(chatter < 0 ? this.queue.length : chatter, 0, a);
    // Over the cap: drop trap chatter first (oldest first), then the oldest line; a kept line is never dropped.
    // The waiting cursor line (at most one) is not counted and never dropped here.
    const counted = (q: Announcement): boolean => q.keep !== true && !isBoardCursorLine(q.text);
    while (this.queue.filter(counted).length > this.maxQueue) {
      const trap = this.queue.findIndex((q) => q.low === true);
      this.queue.splice(trap < 0 ? this.queue.findIndex(counted) : trap, 1);
    }
  }

  /** Call each frame: releases the next waiting line once the gap has passed. */
  flush(): void {
    const t = this.now();
    const next = this.queue[0];
    if (next === undefined || t - this.lastSent < this.minGap) return;
    this.queue.shift();
    this.send(next, t);
  }

  /** The texts still waiting, oldest first. */
  get queued(): string[] {
    return this.queue.map((q) => q.text);
  }

  get pending(): number {
    return this.queue.length;
  }

  private send(a: Announcement, t: number): void {
    this.lastSent = t;
    this.lastByKey.set(heardAs(a), t);
    if (isBoardCursorLine(a.text)) this.lastCursor = { key: a.key, at: t };
    this.speak(a.text, a.important);
  }
}

export interface LiveRegion {
  speak(text: string, assertive: boolean): void;
  destroy(): void;
}

/** Visually hidden polite and assertive regions. Text is re-inserted so an identical line is read again. */
/** How long an assertive line stays in its region before it is cleared (ms), so "Fight!" does not sit there for the whole match. */
const ASSERTIVE_CLEAR_MS = 4000;

export function createLiveRegion(
  doc: Document = document,
  defer: (fn: () => void) => void = (fn) => void setTimeout(fn, 30),
  clearLater: (fn: () => void, ms: number) => void = (fn, ms) => void setTimeout(fn, ms),
): LiveRegion {
  const make = (id: string, role: 'status' | 'alert', live: 'polite' | 'assertive'): HTMLElement => {
    const n = doc.createElement('div');
    n.id = id;
    n.className = 'srOnly';
    n.setAttribute('role', role);
    n.setAttribute('aria-live', live);
    n.setAttribute('aria-atomic', 'true');
    doc.body.append(n);
    return n;
  };
  const polite = make('liveRegion', 'status', 'polite');
  const assertive = make('liveRegionAssertive', 'alert', 'assertive');
  let alive = true;
  let spoken = 0;
  return {
    speak(text, isAssertive) {
      const target = isAssertive ? assertive : polite;
      target.textContent = '';
      const mine = isAssertive ? ++spoken : spoken;
      defer(() => {
        if (!alive) return;
        target.textContent = text;
        // Read once, then emptied (unless a newer assertive line replaced it meanwhile).
        if (isAssertive) clearLater(() => { if (alive && spoken === mine) target.textContent = ''; }, ASSERTIVE_CLEAR_MS);
      });
    },
    destroy() {
      alive = false;
      polite.remove();
      assertive.remove();
    },
  };
}
