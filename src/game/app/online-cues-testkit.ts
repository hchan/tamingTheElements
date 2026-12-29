/**
 * Headless measurement of the presentation cues under online rollback: two sessions on a late, lossy link, each feeding the
 * Arena's cue consumers the way the Arena does, against the same consumers fed by a straight run of the confirmed inputs.
 * A cue the straight run has is "owed"; online it is shown once, never or twice. A cue with no counterpart was predicted only.
 */
import {
  CHARACTERS, characterId, Cmd, createMatch, createObservationView, createRenderView, LockstepSession, ROLLBACK_WINDOW, seedSfc32,
  EntityFlag, SimEventKind, step, type Command, type MatchSetup, type RenderView, type SimEvent, type SimWorld,
} from '@core/index';
import { announcementsFor, LowHealthWatch } from '../a11y/announcer';
import { MovedStingers, pickCues } from '../audio/arcade-cues';
import { CastDetector } from '../audio/cast-sounds';
import { ClashFx } from '../fx/clash-fx';
import { DefenceFx } from '../fx/defence-fx';
import { EventFx } from '../fx/event-fx';
import { HealWatch } from '../fx/heal-fx';
import { TerrainFx } from '../fx/terrain-fx';
import { WeatherFx } from '../fx/weather-fx';
import { collectSide } from '../hud/bars';
import { RoundAnnouncer } from '../hud/round-announcer';
import { PlayOnce } from '../net/play-once';
import { arcadeBot } from './arcade-setup';
import { onlineSetup } from './online-pick';

/** A cue as shown: its kind, who and what it is about, and the tick it belongs to. */
export interface Cue { readonly label: string; readonly key: string; readonly tick: number }

export interface Tally { owed: number; once: number; never: number; twice: number; predicted: number }

const SUBJECT = ['attacker', 'target', 'caster', 'team', 'id', 'cause', 'element', 'weather'] as const;
const nameOfKind = new Map<number, string>(Object.entries(SimEventKind).map(([n, k]) => [k, n]));
/** Who and what a cue is about; the winner only names a result (a clash burst with a corrected winner is still that clash). */
const subjectOf = (e: SimEvent): string =>
  `${String(e.sourceId)}:${SUBJECT.map((f) => String(e[f])).join()}${e.kind === SimEventKind.roundEnded || e.kind === SimEventKind.matchEnded ? `:${String(e['winner'])}` : ''}`;

/** A sink whose every method marks that something was shown. */
const anySink = (mark: () => void): never => new Proxy({}, { get: () => mark }) as never;

/** The event-driven cue consumers, one set per screen. `feed` takes the events as the Arena hands them on. */
export function eventCues(view: RenderView, side: 0 | 1, shown: Cue[]) {
  let hit = false;
  const mark = (): void => { hit = true; };
  const teamOf = (id: number): number => {
    let team = 0;
    view.forEachCharacter((c) => { if (c.id === id) team = c.team; });
    return team;
  };
  const still = (): boolean => false;
  const defence = new DefenceFx(anySink(mark), {
    reducedMotion: still, teamOf, magic: () => view.magicCleanse !== undefined, guarding: (id) => view.arcade()?.guarding(id) === true,
  });
  const terrain = new TerrainFx(anySink(mark));
  const clash = new ClashFx(anySink(mark), still);
  const weather = new WeatherFx(anySink(mark), still);
  const round = new RoundAnnouncer(anySink(mark), () => view.arcade()?.sudden === true, () => '', false, true);
  const hits = new EventFx(anySink(mark), { reducedMotion: still, arcade: true, teamOf });
  const stingers = new MovedStingers();
  const meterBars = [0, 0];
  const consumers: readonly (readonly [string, (e: SimEvent) => void])[] = [
    ['event', (e) => { if (e.kind !== SimEventKind.moved && e.kind !== SimEventKind.blocked) mark(); }],
    ['defence', (e) => { defence.consume([e]); }],
    ['terrain', (e) => { terrain.consume([e]); }],
    ['clash', (e) => { clash.consume([e]); }],
    ['weather', (e) => { weather.consume([e]); }],
    ['round', (e) => { round.consume([e]); }],
    ['hit', (e) => { hits.consume([e]); }],
    ['stinger', (e) => { if (!stingers.repeat(e)) pickCues(e, mark, () => view.arcade()?.sudden === true); }],
    ['say', (e) => { if (announcementsFor([e], teamOf, () => undefined, () => undefined, false, side, false, meterBars).length > 0) mark(); }],
  ];
  return {
    feed(events: readonly SimEvent[]): void {
      for (const e of events) {
        for (const [name, consume] of consumers) {
          hit = false;
          consume(e);
          // Read through a call: the consumers set it, which the compiler does not see.
          const sudden = e.kind === SimEventKind.roundStarted && view.arcade()?.sudden === true ? ':sudden' : '';
          if ((hit as boolean)) shown.push({ label: `${name}:${nameOfKind.get(e.kind) ?? String(e.kind)}${sudden}`, key: subjectOf(e), tick: e.tick });
        }
      }
    },
    withdraw(gone: readonly SimEvent[]): void {
      weather.withdraw(gone);
      round.withdraw(gone);
      hits.withdraw(gone);
    },
  };
}

/** Frames between two looks at the health bars (the Arena's `LOW_HEALTH_POLL_FRAMES`). */
const POLL = 10;

/** The cues read off the present state each update: low health, cast and ready sounds. */
export function stateCues(view: RenderView, side: 0 | 1, shown: Cue[], heal = new HealWatch()) {
  const low = new LowHealthWatch();
  const casts = new CastDetector();
  let updates = 0;
  return (tick: number, events: readonly SimEvent[]): void => {
    heal.consume(events);
    view.forEachCharacter((c) => {
      if ((c.flags & (EntityFlag.benched | EntityFlag.dead)) !== 0) heal.forget(c.id);
      else if (heal.read(c.id, c.hp, tick) > 0) shown.push({ label: 'state:healed', key: `${String(c.team)}:${String(c.id)}`, tick });
    });
    for (const c of casts.detectCasts(view)) shown.push({ label: 'state:cast', key: `${String(c.team)}:${c.id}`, tick });
    for (const team of casts.ready.detect(view)) shown.push({ label: 'state:ready', key: String(team), tick });
    if (++updates % POLL !== 0) return;
    const hero = collectSide(view, side).active;
    if (low.update(hero === undefined ? undefined : hero.hp / Math.max(1, hero.maxHp))) shown.push({ label: 'state:lowHealth', key: String(side), tick });
  };
}

/** How far apart the same cue may be: a rollback window, and for the polled health warning a second more. */
const windowOf = (label: string): number => (label === 'state:lowHealth' ? ROLLBACK_WINDOW + 50 : label.startsWith('state:') ? ROLLBACK_WINDOW + POLL : ROLLBACK_WINDOW);

/** Adds one screen's owed and shown cues to the tallies; `missed` lists the faults by name. */
export function compare(owed: readonly Cue[], shown: readonly Cue[], tallies: Map<string, Tally>, missed: string[], where: string): void {
  const of = (label: string): Tally => {
    let t = tallies.get(label);
    if (!t) tallies.set(label, (t = { owed: 0, once: 0, never: 0, twice: 0, predicted: 0 }));
    return t;
  };
  const left = new Map<string, Cue[]>();
  for (const s of shown) {
    const k = `${s.label}|${s.key}`;
    const at = left.get(k);
    if (at) at.push(s);
    else left.set(k, [s]);
  }
  const matched: { owed: Cue; times: number; ticks: number[] }[] = [];
  for (const o of owed) {
    const at = left.get(`${o.label}|${o.key}`) ?? [];
    let best = -1;
    for (let i = 0; i < at.length; i++) {
      const d = Math.abs((at[i] as Cue).tick - o.tick);
      if (d <= windowOf(o.label) && (best < 0 || d < Math.abs((at[best] as Cue).tick - o.tick))) best = i;
    }
    const ticks = best >= 0 ? at.splice(best, 1).map((s) => s.tick) : [];
    matched.push({ owed: o, times: ticks.length, ticks });
  }
  for (const rest of left.values()) {
    for (const s of rest) {
      const again = matched.find((m) => m.times > 0 && m.owed.label === s.label && m.owed.key === s.key && Math.abs(m.owed.tick - s.tick) <= windowOf(s.label));
      if (again) {
        again.times++;
        again.ticks.push(s.tick);
      } else of(s.label).predicted++;
    }
  }
  for (const m of matched) {
    const t = of(m.owed.label);
    t.owed++;
    if (m.times === 1) t.once++;
    else {
      if (m.times === 0) t.never++;
      else t.twice++;
      missed.push(`${m.owed.label} ${where} tick ${String(m.owed.tick)} ${m.owed.key}: ${String(m.times)} (shown at ${m.ticks.join()})`);
    }
  }
}

const HEROES: readonly string[] = CHARACTERS.filter((c) => String(c.id) !== 'dummy').map((c) => String(c.id));

interface Conditions {
  readonly latency: number;
  readonly jitter: number;
  readonly loss: number;
  readonly duplicate: number;
  readonly reorder: number;
  readonly reorderDelay: number;
}
type Transport = ConstructorParameters<typeof LockstepSession>[0]['transport'];
/** Makes the lossy link; the test passes `createFakePair` in, as this file may not import src/testing. */
export type Link = (seed: number, conditions: Conditions) => { readonly a: Transport; readonly b: Transport; advance(): void };

const NETS: readonly (Conditions & { inputDelay: number })[] = [
  { latency: 2, jitter: 1, loss: 0.02, duplicate: 0.02, reorder: 0.05, reorderDelay: 2, inputDelay: 2 },
  { latency: 3, jitter: 3, loss: 0.1, duplicate: 0.05, reorder: 0.15, reorderDelay: 4, inputDelay: 2 },
  { latency: 5, jitter: 3, loss: 0.05, duplicate: 0.02, reorder: 0.1, reorderDelay: 3, inputDelay: 1 },
  { latency: 6, jitter: 2, loss: 0.02, duplicate: 0, reorder: 0.05, reorderDelay: 3, inputDelay: 3 },
  { latency: 4, jitter: 6, loss: 0.15, duplicate: 0.05, reorder: 0.2, reorderDelay: 5, inputDelay: 1 },
];

/** Teams of 1 to 3 heroes each, drawn from the whole roster. */
export function cueSetup(seed: number): MatchSetup {
  const r = seedSfc32(seed, 'cue-roster');
  const pick = (): string => HEROES[r.int(HEROES.length)] as string;
  const size = 1 + (seed % 3);
  const team = () => ({ race: characterId(pick()), bench: Array.from({ length: size - 1 }, () => characterId(pick())), seed });
  return onlineSetup(team(), team());
}

/**
 * How the two players play: `mixed` uses every move; `turtle` has one side hold its guard while the other hits it (guard
 * breaks); `sudden` only moves about until the sudden-death round, so the rounds before it are draws.
 */
export type CueStyle = 'mixed' | 'turtle' | 'sudden';

/** The netbot (supers, weather, tags, defence) with bursts of mashing on top, so every move gets used. */
function mixed(setup: MatchSetup, seed: number, side: 0 | 1): (w: SimWorld) => Command {
  const r = seedSfc32(seed * 2 + side, 'cue-input');
  const bot = arcadeBot(setup, side, 2);
  let observed: ReturnType<typeof createObservationView> | undefined;
  let plan = 0;
  let left = 0;
  const tap = (p: number, c: number): number => (r.chance(p) ? c : 0);
  return (w) => {
    if (left-- <= 0) {
      plan = r.int(8);
      left = 4 + r.int(20);
    }
    observed ??= createObservationView(w, side);
    const smart = bot.observe(observed, 0); // the scripted AI reads no tick
    const toward = (w.state.x[1 - side] ?? 0) > (w.state.x[side] ?? 0) ? Cmd.right : Cmd.left;
    const away = toward === Cmd.left ? Cmd.right : Cmd.left;
    if (plan === 0) return left > 2 ? Cmd.guard : tap(0.5, Cmd.run);
    if (plan === 1) return tap(0.5, Cmd.guard) | tap(0.15, Cmd.primary);
    if (plan === 2) return away | tap(0.2, Cmd.dash) | tap(0.15, Cmd.trap) | tap(0.1, Cmd.run) | tap(0.15, Cmd.secondary);
    if (plan === 3) return toward | tap(0.35, Cmd.primary) | tap(0.1, Cmd.dash) | tap(0.1, Cmd.super) | tap(0.05, Cmd.swap1) | tap(0.05, Cmd.swap2);
    if (plan === 4) return smart | tap(0.1, Cmd.elemental) | tap(0.08, Cmd.cleanse) | tap(0.05, Cmd.weather) | tap(0.1, Cmd.charge);
    return smart;
  };
}

function player(setup: MatchSetup, seed: number, side: 0 | 1, style: CueStyle): (w: SimWorld) => Command {
  const all = mixed(setup, seed, side);
  if (style === 'mixed') return all;
  const r = seedSfc32(seed * 2 + side, 'cue-style');
  const turtle = seed % 2 === side;
  let view: RenderView | undefined;
  return (w) => {
    const toward = (w.state.x[1 - side] ?? 0) > (w.state.x[side] ?? 0) ? Cmd.right : Cmd.left;
    if (style === 'turtle') {
      if (turtle) return r.chance(0.03) ? toward : Cmd.guard;
      return toward | (r.chance(0.3) ? Cmd.primary : 0) | (r.chance(0.15) ? Cmd.secondary : 0) | (r.chance(0.05) ? Cmd.super : 0);
    }
    view ??= createRenderView(w);
    if (view.arcade()?.sudden === true) return all(w);
    return (r.chance(0.5) ? Cmd.left : Cmd.right) | (r.chance(0.05) ? Cmd.dash : 0) | (r.chance(0.1) ? Cmd.guard : 0);
  };
}

export interface CueRun { readonly ticks: number; readonly rollbacks: number; readonly diverged: number }

/** Plays match `seed` online and straight, adding both screens' cues to `tallies`. */
export function measureMatch(link: Link, seed: number, ticks: number, tallies: Map<string, Tally>, missed: string[], style: CueStyle = 'mixed'): CueRun {
  const setup = cueSetup(seed);
  const profile = NETS[seed % NETS.length] as (typeof NETS)[number];
  const net = link(seed, profile);
  const sides = ([0, 1] as const).map((side) => {
    const world = createMatch(setup);
    const view = createRenderView(world);
    const session = new LockstepSession({
      world, side, transport: side === 0 ? net.a : net.b, tickLimit: ticks, hashInterval: 50, rollbackWindow: ROLLBACK_WINDOW,
      inputDelay: profile.inputDelay,
    });
    const shown: Cue[] = [];
    const cues = eventCues(view, side, shown);
    const heal = new HealWatch();
    const once = new PlayOnce(undefined, (gone) => { cues.withdraw(gone); }, (gone) => { heal.takeBack(gone); });
    return { side, world, session, shown, cues, state: stateCues(view, side, shown, heal), input: player(setup, seed, side, style), once };
  });
  for (let wall = 0; wall < ticks * 4 && !sides.every((s) => s.session.status === 'ended'); wall++) {
    net.advance();
    for (const s of sides) {
      if (s.session.status === 'ended') continue;
      const r = s.session.update(s.input(s.world));
      const events = s.once.fresh(r.events, r.retracted);
      if (!r.stepped && events.length === 0) continue;
      s.cues.feed(events);
      s.state(s.session.simTick - 1, events);
    }
  }
  const played = Math.min(...sides.map((s) => s.session.simTick));
  const log = (sides[0] as (typeof sides)[number]).session.commandLog();
  const world = createMatch(setup);
  const view = createRenderView(world);
  const refs = ([0, 1] as const).map((side) => {
    const owed: Cue[] = [];
    return { owed, cues: eventCues(view, side, owed), state: stateCues(view, side, owed) };
  });
  for (let t = 0; t < played; t++) {
    const events = step(world, [log[0][t] ?? 0, log[1][t] ?? 0]);
    for (const ref of refs) {
      ref.cues.feed(events);
      ref.state(t, events);
    }
  }
  for (const s of sides) compare((refs[s.side] as (typeof refs)[number]).owed, s.shown.filter((c) => c.tick < played), tallies, missed, `seed ${String(seed)} side ${String(s.side)}`);
  return {
    ticks: played,
    rollbacks: sides.reduce((n, s) => n + s.session.stats.rollbacks, 0),
    diverged: sides.filter((s) => s.session.status !== 'ended').length,
  };
}

export const tallyTable = (tallies: ReadonlyMap<string, Tally>): string =>
  ['cue | owed | once | never | twice | predicted only', ...[...tallies].sort(([a], [b]) => a.localeCompare(b))
    .map(([label, t]) => [label, t.owed, t.once, t.never, t.twice, t.predicted].join(' | '))].join('\n');
