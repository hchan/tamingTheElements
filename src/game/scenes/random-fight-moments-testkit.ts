/**
 * The rare moments of a fight, set up on purpose in the drawn fight of random-fight-testkit.ts: the state is edited to the
 * brink, the two teams hold scripted buttons, and every drawn frame is checked as a random fight's are.
 * The test that uses it mocks what random-fight.dom.test.ts mocks.
 */
import {
  ARCADE_E, ARCADE_T, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeE, ArcadeT, ArcadeW, CcEnd, Cmd, controlledId, DAZE_TICKS, EntityKind, GUARD_MAX, METER_MAX, ROUNDS_TO_WIN,
  SimEventKind, SnagEvent, STATUS_SLOTS, STATUS_STRIDE, StatusId, WEATHER_CHARGE_FULL, World,
  type Agent, type CharacterId, type SimEvent, type SimEventKindValue, type SimState,
} from '@core/index';
import type { ArcadePick } from '../app/arcade-pick';
import { shownWords } from './random-fight-checks-testkit';
import { openFight, type FightPlan, type Settings, type Show } from './random-fight-testkit';

type Side = 0 | 1;

/** A drawn fight held by hand. */
export interface Ring {
  readonly s: SimState;
  /** Buttons each team holds. */
  readonly held: [number, number];
  readonly log: SimEvent[];
  hero: (team: Side) => number;
  /** All the team's heroes, benched or not. */
  heroes: (team: Side) => number[];
  clock: () => number;
  get: (field: keyof typeof ArcadeW) => number;
  set: (field: keyof typeof ArcadeW, value: number) => void;
  team: (team: Side, field: keyof typeof ArcadeT, value: number) => void;
  mine: (id: number, field: keyof typeof ArcadeE, value: number) => void;
  status: (id: number, status: number, ticks: number, mag?: number) => void;
  place: (team: Side, x: number, y: number, dir: number) => void;
  /** Draws `n` frames, or fewer once `until` holds; false when it never did. */
  run: (n: number, until?: () => boolean) => boolean;
  /** Presses `cmd` for three frames. */
  tap: (team: Side, cmd: number) => void;
  seen: (kind: SimEventKindValue, where?: (e: SimEvent) => boolean) => SimEvent | undefined;
  /** Records a condition the moment was meant to reach. */
  reach: (what: string, ok: boolean) => void;
  /** Draws past the round's intro into the fight. */
  fight: () => void;
  /** Ends the knockout or round-end wait after its first second. */
  hurry: () => void;
}

export interface Moment {
  readonly pick: ArcadePick;
  readonly cc?: boolean;
  readonly play: (r: Ring) => void;
}

const id = (race: string): CharacterId => race as CharacterId;
const duel = (player: string, enemy: string): ArcadePick => ({ player: id(player), enemy: id(enemy), level: 'normal' });
const trio = (): ArcadePick => ({ player: id('kindrel'), partner: id('curomo'), partner2: id('treenoc'), enemy: id('fiara'), enemyBench: [id('lavax'), id('cyclonius')], level: 'normal' });

/** The two fighters side by side, facing each other. */
function faceOff(r: Ring, gap = 90): void {
  r.place(0, 400, 320, 0);
  r.place(1, 400 + gap, 320, 4);
}

/** Holds `cmd` on and off (a new press every ten frames) until `until`. */
function pulse(r: Ring, team: Side, cmd: number, n: number, until: () => boolean): boolean {
  for (let i = 0; i < n && !until(); i++) {
    r.held[team] = i % 10 < 5 ? cmd : 0;
    r.run(1);
  }
  r.held[team] = 0;
  return until();
}

/** Knocks every hero of `teams` to no health; the sim counts it at the end of the next tick. */
function drop(r: Ring, teams: readonly Side[]): void {
  for (const t of teams) for (const id of r.heroes(t)) r.s.hp[id] = 0;
}

/** Ties every round by `tie` until the match is over: the rounds, then sudden death. */
function tiedToTheEnd(r: Ring, tie: () => void): void {
  for (let round = 0; round <= ROUNDS_TO_WIN && !r.seen(SimEventKind.matchEnded); round++) {
    r.fight();
    tie();
    r.hurry();
  }
  r.reach('the tied match ends', r.seen(SimEventKind.matchEnded) !== undefined);
  r.run(180);
}

export const MOMENTS = {
  guardBreak: {
    pick: duel('kindrel', 'curomo'),
    play: (r) => {
      r.fight();
      faceOff(r, 60);
      r.held[1] = Cmd.guard;
      r.mine(r.hero(1), 'guardDrain', GUARD_MAX - 1);
      r.reach('guard broken', pulse(r, 0, Cmd.primary, 200, () => r.seen(SimEventKind.guardBroken) !== undefined));
      r.run(80);
    },
  },
  patchHeal: {
    pick: duel('curomo', 'kindrel'),
    play: (r) => {
      r.fight();
      r.set('swapTo', 2);
      r.set('swapAt', r.clock() + 2);
      r.reach('the stage turns to water', r.run(60, () => r.get('swapAt') === 0 && r.get('stage') === 2));
      const at = ARCADE_WORLD_BASE + ArcadeW.patches;
      const [x = 0, y = 0, w = 0, h = 0] = r.s.arcade.slice(at, at + 4);
      const id = r.hero(0);
      r.s.hp[id] = (r.s.maxHp[id] ?? 0) - 30;
      r.place(0, x + w / 2 - (r.s.w[id] ?? 0) / 2, y + h / 2 - (r.s.h[id] ?? 0) / 2, 0);
      r.reach('patch heal', r.run(400, () => r.seen(SimEventKind.patchHeal) !== undefined));
      r.run(80);
    },
  },
  blockedBlast: {
    pick: duel('kindrel', 'curomo'),
    play: (r) => {
      r.fight();
      r.set('stage', 3);
      r.set('swapAt', 0);
      r.set('patchCount', 1);
      r.s.arcade.set([440, 200, 4, 300], ARCADE_WORLD_BASE + ArcadeW.patches);
      r.place(0, 300, 300, 0);
      r.place(1, 446, 300, 4);
      r.held[0] = Cmd.trap;
      r.reach('blast blocked', r.run(200, () => r.seen(SimEventKind.blastBlocked) !== undefined));
      r.held[0] = 0;
      r.run(80);
    },
  },
  apocalypse: {
    pick: duel('kindrel', 'curomo'),
    play: (r) => {
      r.fight();
      faceOff(r, 250);
      r.team(0, 'meter', METER_MAX);
      r.set('roundTimer', 400);
      r.held[0] = Cmd.super;
      r.reach('apocalypse', r.run(120, () => r.seen(SimEventKind.apocalypse) !== undefined));
      r.held[0] = 0;
      r.run(150);
    },
  },
  rootFreedBySun: {
    pick: duel('curomo', 'kindrel'),
    play: (r) => {
      r.fight();
      faceOff(r, 300);
      r.mine(r.hero(0), 'rootUntil', r.clock() + 300);
      r.run(30);
      r.team(1, 'weatherCharge', WEATHER_CHARGE_FULL);
      r.tap(1, Cmd.weather);
      r.reach('the sun frees the root', r.run(60, () => r.seen(SimEventKind.snag, (e) => e['reason'] === SnagEvent.freed) !== undefined));
      r.run(80);
    },
  },
  dazeMashedOut: {
    pick: duel('curomo', 'kindrel'),
    cc: true,
    play: (r) => {
      r.fight();
      faceOff(r, 300);
      r.status(r.hero(0), StatusId.dazed, DAZE_TICKS);
      const out = (): boolean => r.seen(SimEventKind.ccEnded, (e) => e['reason'] === CcEnd.mashed) !== undefined;
      for (let i = 0; i < 100 && !out(); i++) {
        r.held[0] = [Cmd.primary, 0, Cmd.secondary, 0, Cmd.dash, 0][i % 6] as number;
        r.run(1);
      }
      r.held[0] = 0;
      r.reach('daze mashed out', out());
      r.run(100);
    },
  },
  doubleKnockout: {
    pick: duel('kindrel', 'curomo'),
    play: (r) => {
      tiedToTheEnd(r, () => { drop(r, [0, 1]); });
      r.reach('double knockout', r.seen(SimEventKind.ko, (e) => e['team'] === -1) !== undefined);
    },
  },
  tiedTimeOut: {
    pick: duel('kindrel', 'curomo'),
    play: (r) => {
      tiedToTheEnd(r, () => { r.set('roundTimer', 2); });
      r.reach('time over', r.seen(SimEventKind.timeOver) !== undefined);
    },
  },
  weatherOnTheKnockoutTick: {
    pick: duel('kindrel', 'curomo'),
    play: (r) => {
      // Each team calls its weather on the very tick the other falls, then on the tick it falls itself.
      for (const [caller, fallen] of [[0, 1], [1, 1]] as const) {
        r.fight();
        r.team(caller, 'weatherCharge', WEATHER_CHARGE_FULL);
        r.mine(r.hero(caller), 'weatherReadyAt', 0);
        const before = r.log.length;
        r.held[caller] = Cmd.weather;
        drop(r, [fallen]);
        r.run(5);
        r.held[caller] = 0;
        const fresh = r.log.slice(before);
        const cast = fresh.find((e) => e.kind === SimEventKind.weatherChanged);
        const ko = fresh.find((e) => e.kind === SimEventKind.ko);
        // A weather that brings a new stage with it has the knockout counted on the next tick.
        r.reach(`weather and knockout together (${String(caller)} calls)`, cast !== undefined && ko !== undefined && ko.tick - cast.tick <= 1);
        r.hurry();
      }
      r.run(60);
    },
  },
  superFinish: {
    pick: duel('kindrel', 'curomo'),
    play: (r) => {
      r.fight();
      faceOff(r);
      r.s.hp[r.hero(1)] = 1;
      r.team(0, 'meter', METER_MAX);
      r.tap(0, Cmd.super);
      r.reach('a super knocks out the last fighter', r.run(300, () => r.seen(SimEventKind.ko) !== undefined) && r.seen(SimEventKind.superStarted) !== undefined);
      r.run(100);
      r.hurry();
      r.run(60);
    },
  },
  tagOnTheKnockoutTick: {
    pick: trio(),
    play: (r) => {
      r.fight();
      // Player 1 tags as their fighter falls; the enemy tags as their own does; then both tag as the whole other team falls.
      for (const [tagger, fallen] of [[0, 0], [1, 1]] as const) {
        r.held[tagger] = Cmd.swap2;
        r.s.hp[r.hero(fallen)] = 0;
        r.run(3);
        r.held[tagger] = 0;
        r.run(40);
      }
      r.held[0] = Cmd.swap3;
      r.held[1] = Cmd.swap3;
      drop(r, [1]);
      r.reach('knockout with a tag held', r.run(10, () => r.seen(SimEventKind.ko) !== undefined));
      r.held[0] = 0;
      r.held[1] = 0;
      r.hurry();
      r.run(60);
      r.reach('the tags happened', r.seen(SimEventKind.swapped) !== undefined);
    },
  },
  statusEndsOnTheBench: {
    pick: trio(),
    cc: true,
    play: (r) => {
      r.fight();
      faceOff(r, 300);
      const id = r.hero(0);
      r.status(id, StatusId.burning, 90, 2);
      r.status(id, StatusId.silenced, 90);
      r.mine(id, 'trapSlowUntil', r.clock() + 90);
      r.run(5);
      r.tap(0, Cmd.swap2);
      r.reach('tagged out with statuses', r.hero(0) !== id);
      r.status(id, StatusId.dazed, 40);
      r.mine(id, 'rootUntil', r.clock() + 60);
      r.run(100);
      r.reach('the root ran out on the bench', r.seen(SimEventKind.snag, (e) => e['reason'] === SnagEvent.expired && e['id'] === id) !== undefined);
      r.run(80);
      r.tap(0, Cmd.swap1);
      r.run(40);
      r.reach('tagged back', r.hero(0) === id);
    },
  },
} satisfies Record<string, Moment>;

export interface MomentReport {
  readonly problems: string[];
  /** What the moment meant to reach and did not. */
  readonly missed: string[];
  /** Spoken lines in order, and the words on screen each time `reach` was asked. */
  readonly lines: string[];
  readonly seen: string[];
}

export async function playMoment(moment: Moment, settings: Settings): Promise<MomentReport> {
  const plan: FightPlan = { seed: 7, pick: moment.pick, drive: ['random', 'random'], cc: moment.cc === true, summons: false, unevenFrames: false, pauses: false, cheats: false, settings: { reduceMotion: false, highContrast: false, showNumbers: true } };
  const show: Show = await openFight(plan, settings);
  const { a } = show.fight;
  const s = a.world.state;
  const held: [number, number] = [0, 0];
  for (const side of [0, 1] as const) a.agents[side] = { id: 'script', save: () => null, load: () => undefined, observe: () => held[side] } satisfies Agent;
  const log: SimEvent[] = [];
  const consume = a.pipeline.consume.bind(a.pipeline);
  a.pipeline.consume = (evs, opts) => { log.push(...evs); consume(evs, opts); };
  const missed: string[] = [];
  const seenWords: string[] = [];
  const AW = (f: keyof typeof ArcadeW): number => ARCADE_WORLD_BASE + ArcadeW[f];
  const run = (n: number, until?: () => boolean): boolean => {
    for (let i = 0; i < n; i++) {
      if (until?.()) return true;
      show.frame();
    }
    return until?.() ?? true;
  };
  const ring: Ring = {
    s, held, log,
    hero: (t) => controlledId(a.world, t),
    heroes: (t) => [...s.team.keys()].filter((id) => s.team[id] === t && s.kind[id] === EntityKind.character && (s.maxHp[id] ?? 0) > 0),
    clock: () => s.arcade[AW('gameTick')] ?? 0,
    get: (f) => s.arcade[AW(f)] ?? 0,
    set: (f, v) => { s.arcade[AW(f)] = v; },
    team: (t, f, v) => { s.arcade[ARCADE_TEAM_BASE + t * ARCADE_T + ArcadeT[f]] = v; },
    mine: (id, f, v) => { s.arcade[id * ARCADE_E + ArcadeE[f]] = v; },
    status: (id, status, ticks, mag = 0) => {
      for (let slot = 0; slot < STATUS_SLOTS; slot++) {
        const at = (id * STATUS_SLOTS + slot) * STATUS_STRIDE;
        if (s.status[at] !== 0) continue;
        s.status.set([status, id, ring.clock(), ring.clock() + ticks, mag], at);
        return;
      }
    },
    place: (t, x, y, dir) => {
      const id = controlledId(a.world, t);
      s.x[id] = x;
      s.px[id] = x;
      s.y[id] = y;
      s.py[id] = y;
      s.dir[id] = dir;
    },
    run,
    tap: (t, cmd) => {
      held[t] = cmd;
      run(3);
      held[t] = 0;
    },
    seen: (kind, where) => log.find((e) => e.kind === kind && (where?.(e) ?? true)),
    reach: (what, ok) => {
      if (!ok) missed.push(what);
      seenWords.push(`${what}: ${shownWords(show.fight.objects).join(' | ')}`);
    },
    fight: () => {
      run(2);
      if ((s.arcade[AW('phase')] ?? 0) === 0) s.arcade[AW('phaseUntil')] = (s.world[World.tick] ?? 0) + 1;
      if (!run(400, () => s.arcade[AW('phase')] === 1)) missed.push('the fight starts');
    },
    hurry: () => {
      run(60);
      for (let phase = s.arcade[AW('phase')] ?? 0; phase === 2 || phase === 3; phase = s.arcade[AW('phase')] ?? 0) {
        s.arcade[AW('phaseUntil')] = (s.world[World.tick] ?? 0) + 1;
        if (!run(200, () => s.arcade[AW('phase')] !== phase)) return;
      }
    },
  };
  moment.play(ring);
  const report = show.close();
  return { problems: [...report.problems].map(([what, where]) => `${what} @ ${where}`), missed, lines: show.heard.lines, seen: seenWords };
}
