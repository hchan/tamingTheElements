import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CcEnd, CcKind, RunEnd, SUPER_FREEZE_TICKS } from '../../src/core/data/arcade';
import { characterId } from '../../src/core/data/ids';
import { DEFAULT_SIM_FLAGS } from '../../src/core/flags';
import { createObservationView } from '../../src/core/agents/agent';
import { ArcadeTactics } from '../../src/core/agents/scripted-ai/arcade';
import { AI_NORMAL, ZONER } from '../../src/core/agents/scripted-ai/arcade-ai';
import { SETUP } from '../../src/core/agents/scripted-ai/arcade-test-kit';
import { skipIntro } from '../../src/core/sim/systems/arcade/round-testkit';
import { Cmd } from '../../src/core/sim/commands';
import { SimEventKind, type SimEvent } from '../../src/core/sim/events';
import { createMatch } from '../../src/core/sim/match';
import { cooldownIdx, EntityFlag, EntityKind, MAX_ENTITIES } from '../../src/core/sim/state';
import { step } from '../../src/core/sim/step';
import { trapSlowPm } from '../../src/core/sim/systems/arcade/stun';
import { controlledId } from '../../src/core/sim/systems/movement';
import { rleDecode } from '../../src/core/replay/rle';
import { parseReplay, serializeReplay, setupFromHeader } from '../../src/core/replay/format';
import { arcadeScripts, recordArcadeScript } from '../../tools/gen/arcade-moves';

// Coverage by events: the scripted Arcade goldens (tools/gen/arcade-moves.ts) exist to put every Arcade mechanic under
// the hash checkpoints. This replays them and asserts from the event stream that each mechanic still fires, so a sim
// change that makes a script miss (a blast that no longer lands, a parry window that moved) fails here by name instead
// of leaving a golden that quietly stopped covering it.

const DIR = new URL('../fixtures/replays/', import.meta.url);
const FILES = ['arcade-moves', 'arcade-weather', 'arcade-tag', 'arcade-tag3', 'arcade-traps', 'arcade-elemental', 'arcade-cc', 'arcade-ot', 'arcade-run'] as const;
const K = SimEventKind;

interface Run {
  readonly events: SimEvent[];
  /** Casts that ran on a tick whose raw command did not hold the button: the press was buffered. */
  readonly bufferedCasts: number;
  /** Ticks on which a benched character's HP rose (the bench recovery of FUN-DESIGN 2.6). */
  readonly benchHeals: number;
  /** Ticks on which a character moved under a Puddle's slow (WP 39). */
  readonly slowTicks: number;
  readonly ticks: number;
}

function load(name: string): ReturnType<typeof parseReplay> {
  return parseReplay(readFileSync(new URL(`${name}.replay.json`, DIR), 'utf8'));
}

/** Re-simulates a golden from its recorded inputs, collecting every event and counting buffered casts. */
function run(name: string): Run {
  const replay = load(name);
  const world = createMatch(setupFromHeader(replay.header));
  const [in0, in1] = [rleDecode(replay.inputs[0]), rleDecode(replay.inputs[1])];
  const events: SimEvent[] = [];
  const stamp = new Map<number, number>();
  let bufferedCasts = 0;
  let benchHeals = 0;
  let slowTicks = 0;
  const s = world.state;
  for (let t = 0; t < replay.header.tickCount; t++) {
    const cmds = [in0[t] ?? 0, in1[t] ?? 0] as const;
    const hp = Array.from(s.hp);
    events.push(...step(world, cmds));
    for (let id = 0; id < MAX_ENTITIES; id++) {
      const f = s.flags[id] ?? 0;
      const benched = (f & (EntityFlag.alive | EntityFlag.benched | EntityFlag.dead)) === (EntityFlag.alive | EntityFlag.benched);
      if (benched && s.kind[id] === EntityKind.character && (s.hp[id] ?? 0) > (hp[id] ?? 0)) benchHeals++;
      if (s.kind[id] === EntityKind.character && (f & EntityFlag.alive) !== 0 && trapSlowPm(s, id) < 1000) slowTicks++;
    }
    for (const team of [0, 1]) {
      const id = controlledId(world, team);
      if (id < 0) continue;
      for (const [slot, bit] of [[0, Cmd.primary], [1, Cmd.secondary]] as const) {
        const key = id * 2 + slot;
        const at = world.state.abil[cooldownIdx(id, slot)] ?? 0;
        // A cast stamps its cooldown into the future; with the button already released, the buffer replayed the press.
        if (at > (stamp.get(key) ?? 0) && ((cmds[team] ?? 0) & bit) === 0) bufferedCasts++;
        stamp.set(key, at);
      }
    }
  }
  return { events, bufferedCasts, benchHeals, slowTicks, ticks: replay.header.tickCount };
}

const runs = FILES.map(run);
const all = runs.flatMap((r) => r.events);
const of = (kind: number, from: readonly SimEvent[] = all): SimEvent[] => from.filter((e) => e.kind === kind);
const moves = runs[0]?.events ?? [];
const weatherRun = runs[1]?.events ?? [];
const tagRun = runs[2]?.events ?? [];
const tag3Run = runs[3]?.events ?? [];
const trapsRun = runs[4];
const elemRun = runs[5]?.events ?? [];
const ccRun = runs[6]?.events ?? [];
const otRun = runs[7]?.events ?? [];
const runRun = runs[8]?.events ?? [];
/** Over-time pulses of status `sid` (18 burning, 19 venom, 20 mending) in the arcade-ot golden. */
const otPulses = (sid: number): SimEvent[] => of(K.otPulse, otRun).filter((e) => e['status'] === sid);
/** Crowd-control starts of `cc` (a CcKind) and ends of `cc` for `reason` (a CcEnd) in the arcade-cc golden. */
const ccStart = (cc: number): number => of(K.ccStarted, ccRun).filter((e) => e['cc'] === cc).length;
const ccEnd = (cc: number, reason: number): number => of(K.ccEnded, ccRun).filter((e) => e['cc'] === cc && e['reason'] === reason).length;
/** Elemental casts (FUN-DESIGN 2.24) of `element` in the elemental golden. */
const elemCasts = (element: number): SimEvent[] => of(K.elementalCast, elemRun).filter((e) => e['element'] === element);
/** Hits dealt or taken by the caster of the first `element` cast while that timed buff ran (cast to `elementalEnded`). */
const hitsUnderBuff = (element: number): number => {
  const cast = elemCasts(element)[0];
  const end = of(K.elementalEnded, elemRun).find((e) => e.sourceId === cast?.sourceId && e['element'] === element);
  if (cast === undefined || end === undefined) return 0;
  return of(K.hitConfirmed, elemRun).filter((h) => h.tick > cast.tick && h.tick <= end.tick && (h.attacker === cast.sourceId || h.target === cast.sourceId)).length;
};
/** `tagIn` events whose outgoing character died on the same tick (the KO entrance) or not (a manual tag). */
const koEntrance = (e: SimEvent): boolean => of(K.died).some((d) => d.tick === e.tick && d.sourceId === e.from);
const hits = of(K.hitConfirmed);
/** The `superId` of the latest `superStarted` at or before `tick` within one run (ticks restart per golden, so use the run's own events). */
const superHits = (events: readonly SimEvent[], superId: number): number =>
  of(K.hitConfirmed, events).filter((h) => h.strength === 3 && of(K.superStarted, events).filter((e) => e.tick <= h.tick).at(-1)?.['superId'] === superId).length;

/** Hits that land on the tick a trap of `kind` fired on a foe (overlap), from that trap's owner. */
const trapHits = (kind: number): number =>
  of(K.trapTriggered, trapsRun?.events).filter((t) => t['trap'] === kind && t['reason'] === 0)
    .filter((t) => of(K.hitConfirmed, trapsRun?.events).some((h) => h.tick === t.tick && h.attacker === t.sourceId)).length;

describe('scripted Arcade goldens: every mechanic fires', () => {
  const mechanics: readonly (readonly [string, () => number])[] = [
    ['buffered cast', () => runs.reduce((n, r) => n + r.bufferedCasts, 0)],
    ['combo of 3+ hits with damage scaling', () => hits.filter((e) => (e.combo ?? 0) >= 3 && (e.scalePm ?? 1000) < 1000).length],
    ['combo ended with 3+ hits', () => of(K.comboEnded).filter((e) => (e.hits ?? 0) >= 3).length],
    ['counter hit', () => hits.filter((e) => e.counter === 1).length],
    ['dash', () => of(K.dashed).length],
    ['perfect dodge', () => of(K.perfectDodge).length],
    ['guard with chip', () => of(K.guarded).filter((e) => (e.chip ?? 0) > 0).length],
    ['guard break', () => of(K.guardBroken).length],
    ['parry with projectile reflection', () => of(K.parried).filter((e) => e.reflected === 1).length],
    ['8-way diagonal shot landing', () => hits.filter((e) => e.strength !== 3 && e.dir !== undefined && e.dir % 2 === 1).length],
    ['super cinematic freeze', () => of(K.hitStop).filter((e) => e.cause === 2 && e.ticks === SUPER_FREEZE_TICKS).length],
    ['super hits', () => hits.filter((e) => e.strength === 3).length],
    ['super ended', () => of(K.superEnded).length],
    ['Eye of the Storm (Vortex) super hits', () => superHits(moves, 4)],
    ['Hellfire Lance (Inferno Beam) super hits', () => superHits(tagRun, 1)],
    ['clash that destroys both (void against air)', () => of(K.clash).filter((e) => e.winner === -1).length],
    ['clash won by element (fire over air)', () => of(K.clash).filter((e) => e.winner === e.a && e.ea === 0 && e.eb === 1).length],
    ['round KO', () => of(K.ko).length],
    ['time over', () => of(K.timeOver).length],
    ['match ended', () => of(K.matchEnded).length],
    ['tag swap', () => of(K.tagIn).filter((e) => !koEntrance(e)).length],
    ['entrance attack', () => of(K.tagIn).filter((e) => e.entrance === 1).length],
    ['KO entrance', () => of(K.tagIn).filter(koEntrance).length],
    ['bench recovery', () => runs.reduce((n, r) => n + r.benchHeals, 0)],
    ['terrain swap telegraph after a weather cast', () => of(K.terrainSwap).length],
    ['terrain layout drawn for a swap and for each round', () => of(K.terrainChanged).length],
    ['a hero of the stage element steps onto a patch', () => of(K.patchEntered).filter((e) => e.stage === 2).length],
    ['an earth hero walks over a rock', () => of(K.patchEntered).filter((e) => e.stage === 3).length],
    ['a charge starts and arrives with a hit', () => of(K.chargeStarted).length * of(K.chargeEnded).filter((e) => e['reason'] === 1).length],
    ['a rock stops a shot', () => of(K.projectileBlocked).length],
    ['a Fire Bomb fires on a foe and hits', () => trapHits(1)],
    ['a Spike fires on a foe and hits', () => trapHits(3)],
    ['a Gust fires on a foe', () => of(K.trapTriggered).filter((e) => e['trap'] === 4 && e['reason'] === 0).length],
    ['a Puddle slows a foe', () => trapsRun?.slowTicks ?? 0],
    ['a trap times out', () => of(K.trapTriggered).filter((e) => e['reason'] === 1).length],
    ['a fire shot douses a trap', () => of(K.trapTriggered).filter((e) => e['reason'] === 2).length],
    ['Ember is called and hits land under it', () => hitsUnderBuff(1)],
    ['Stoneskin is called and hits land on it', () => hitsUnderBuff(3)],
    ['Gale is called and runs out', () => elemCasts(4).length * of(K.elementalEnded, elemRun).filter((e) => e['element'] === 4).length],
    ['Cleanse clears a debuff', () => elemCasts(2).filter((e) => Number(e['cleared']) > 0).length],
    ...[1, 2, 3, 4].map((h): [string, () => number] => [
      `a stage hazard of element ${String(h)} is warned and strikes`,
      () => of(K.hazardWarn).filter((e) => e['hazard'] === h).length * of(K.hazardStrike).filter((e) => e['hazard'] === h).length,
    ]),
    ['a stacked burn pulse (amount above one stack)', () => otPulses(18).filter((e) => Number(e['amount']) > 1).length],
    ['a venom pulse', () => otPulses(19).length],
    ['a mending pulse halved by venom', () => { const m = otPulses(20); return m.some((e) => e['amount'] === 1) && m.some((e) => Number(e['amount']) > 1) ? 1 : 0; }],
    ['Cleanse ends burning (otEnded cleansed)', () => of(K.otEnded, otRun).filter((e) => e['status'] === 18 && e['reason'] === 1).length],
    ['a Tornado dazes and a hit breaks it', () => ccStart(CcKind.daze) * ccEnd(CcKind.daze, CcEnd.broken)],
    ['Ground Shock knocks down and a Dash quick-rises', () => ccStart(CcKind.downed) * ccEnd(CcKind.downed, CcEnd.quickRise)],
    ['an Icicles hit ices a chilled foe and a hit shatters it', () => ccStart(CcKind.iced) * ccEnd(CcKind.iced, CcEnd.shattered)],
    ['Ember silences and Cleanse ends it', () => ccStart(CcKind.silenced) * ccEnd(CcKind.silenced, CcEnd.cleansed)],
    ['a lava vent hurts a fighter', () => of(K.hazardHit).filter((e) => e['hazard'] === 1).length],
    ['a rockfall hurts a fighter', () => of(K.hazardHit).filter((e) => e['hazard'] === 3).length],
  ];

  it.each(mechanics)('%s', (_name, count) => {
    expect(count()).toBeGreaterThan(0);
  });

  it('the super is paid for with a meter the fight built', () => {
    const first = of(K.superStarted)[0];
    expect(first?.tick).toBe(11784);
    const built = of(K.meterLevel).filter((e) => e.team === 0 && e.tick < (first?.tick ?? 0));
    expect(built.length).toBe(7);
  });

  it('a KO lands during a super (the KO hit-stop comes from a strength-3 hit, and the super ends with it)', () => {
    const ko = of(K.hitStop).filter((e) => e.cause === 3);
    const finisher = hits.find((e) => e.strength === 3 && ko.some((s) => s.tick === e.tick && s.sourceId === e.sourceId));
    expect(finisher?.strength).toBe(3);
    expect(of(K.superEnded).some((e) => e.tick === finisher?.tick)).toBe(true);
    expect(of(K.died).some((e) => e.tick === finisher?.tick)).toBe(true);
  });

  it('a weather is called for each of the five kinds', () => {
    const kinds = new Set(of(K.weatherChanged).map((e) => e.weather));
    expect([...kinds].sort()).toEqual([1, 2, 3, 4, 5]);
  });

  it('a hit lands under the eclipse with the weather factor', () => {
    const eclipse = of(K.weatherChanged, weatherRun).find((e) => e.weather === 5);
    const hit = of(K.hitConfirmed, weatherRun).find((e) => e.tick > (eclipse?.tick ?? Infinity));
    expect(eclipse?.weather).toBe(5);
    // chaos bolt: 40 base * 1.1 (level 1) * 1.2 (eclipse favours void) against air at x1.0
    expect(hit?.amount).toBeCloseTo(52.8, 6);
  });

  it('the clash survivor flies on with its damage cut and lands', () => {
    const won = of(K.clash, weatherRun).find((e) => e.winner !== -1);
    if (!won) throw new Error('no clash with a survivor');
    const hit = of(K.hitConfirmed, weatherRun).find((e) => e.sourceId === won.winner && e.tick > won.tick);
    expect(hit?.sourceId).toBe(won.winner);
  });

  it('the rounds run best of three: a KO win, a time-over loss, a super KO win', () => {
    const rounds = of(K.roundEnded, moves);
    expect(rounds.map((e) => e.winner)).toEqual([0, 1, 0]);
    expect(rounds.map((e) => [e.won0, e.won1])).toEqual([[1, 0], [1, 1], [2, 1]]);
    expect(of(K.roundStarted, moves).map((e) => e.round)).toEqual([1, 2, 3]);
    expect(of(K.matchEnded, moves)[0]).toMatchObject({ winner: 0, won0: 2, won1: 1 });
    const timeOver = of(K.timeOver, moves)[0]?.tick ?? 0;
    const koTicks = of(K.ko, moves).map((e) => e.tick);
    expect(koTicks).toHaveLength(2);
    expect(koTicks[0]).toBeLessThan(timeOver);
    expect(koTicks[1]).toBeGreaterThan(timeOver);
  });

  it('the tag team: a tag combo, a KO entrance, and a 2v2 round that ends only when both heroes are down', () => {
    const tag = of(K.tagIn, tagRun).find((e) => !koEntrance(e));
    // The Tornado fired before the tag lands first, then the entrance Fire Blast lands inside its stun: hit 2 of a combo.
    const [first, second] = of(K.hitConfirmed, tagRun).filter((e) => e.tick > (tag?.tick ?? Infinity));
    expect(first).toMatchObject({ attacker: tag?.from, combo: 1 });
    expect(second).toMatchObject({ attacker: tag?.to, combo: 2 });
    const deaths = of(K.died, tagRun).filter((e) => e.team === 1);
    const ko = of(K.ko, tagRun)[0];
    // One KO entrance per round: the lead falls (partner enters), then the partner falls (round KO); round 2 repeats the lead's fall.
    expect(of(K.tagIn, tagRun).filter(koEntrance)).toMatchObject([
      { team: 1, from: deaths[0]?.sourceId, entrance: 1 },
      { team: 1, from: deaths[2]?.sourceId, entrance: 1 },
    ]);
    expect(ko).toMatchObject({ team: 1 });
    expect(deaths).toHaveLength(3);
    expect(deaths[1]?.tick).toBe(ko?.tick);
    expect(of(K.roundStarted, tagRun).map((e) => e.round)).toEqual([1, 2]);
  });

  it('the 3v3 tag team: Tag 2 reaches the third hero, KO entrances bring both bench heroes, the round ends at the third KO', () => {
    // p1 ids 0..2, p2 3..5 (roster order). Tag 2 from hero 0 brings hero 2; Tag 1 then brings the first living one in roster order.
    const tags = of(K.tagIn, tag3Run).filter((e) => e.team === 0);
    expect(tags.map((e) => [e.from, e.to])).toEqual([[0, 2], [2, 0], [0, 1]]);
    const deaths = of(K.died, tag3Run).filter((e) => e.team === 1);
    expect(deaths.map((e) => e.sourceId)).toEqual([3, 4, 5]);
    expect(of(K.tagIn, tag3Run).filter((e) => e.team === 1).map((e) => [e.tick, e.from, e.to])).toEqual([
      [deaths[0]?.tick, 3, 4],
      [deaths[1]?.tick, 4, 5],
    ]);
    const ko = of(K.ko, tag3Run);
    expect(ko).toHaveLength(1);
    expect(ko[0]).toMatchObject({ team: 1, tick: deaths[2]?.tick });
    expect(of(K.roundEnded, tag3Run)[0]).toMatchObject({ winner: 0 });
  });

  it('Run Away and Run Towards: both heroes run, a second press, a direction press and the end all stop a run', () => {
    const starts = of(K.runStarted, runRun);
    expect(starts.map((e) => [e.sourceId, e['away']])).toEqual([[0, 1], [1, 0], [0, 1], [1, 0]]);
    const reasons = (id: number): unknown[] => of(K.runEnded, runRun).filter((e) => e.sourceId === id).map((e) => e['reason']);
    expect(reasons(0)).toEqual([RunEnd.broken, RunEnd.expired]);
    expect(reasons(1)).toEqual([RunEnd.broken, RunEnd.expired]);
  });

  it('the committed goldens are what the scripts record today', () => {
    for (const script of arcadeScripts()) {
      const committed = readFileSync(new URL(`${script.file}.replay.json`, DIR), 'utf8');
      expect(serializeReplay(recordArcadeScript(script))).toBe(committed);
    }
  });
});

// Rime Urchin (signature-slot3-morblass, live since SIM_VERSION 163): the scripted goldens above plant only the element traps, so the
// Morblass AI is driven here against a motionless foe 110 px away; the urchin must be planted (a trap command, a trapPlaced event) and arm.
describe('Morblass plants the Rime Urchin', () => {
  it('the AI plants it and it arms', () => {
    const w = skipIntro(createMatch({
      ...SETUP, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true },
      p1: [{ character: characterId('morblass'), xp: 1 }],
      p2: [{ character: characterId('fiara'), xp: 1 }],
    }));
    const s = w.state;
    s.x[0] = 400; s.y[0] = 300; s.x[1] = 510; s.y[1] = 300; s.hp[0] = 10_000; s.hp[1] = 10_000;
    const ai = new ArcadeTactics(AI_NORMAL, ZONER);
    const events: SimEvent[] = [];
    let plantCmds = 0;
    for (let i = 0; i < 400; i++) {
      const cmd = ai.apply(createObservationView(w, 0), 0);
      if ((cmd & Cmd.trap) !== 0) plantCmds++;
      events.push(...step(w, [cmd, 0]));
    }
    expect([plantCmds, of(K.trapPlaced, events).length, of(K.trapArmed, events).length]).toEqual([1, 1, 1]);
    expect(of(K.trapPlaced, events).length).toBeGreaterThan(0);
    expect(of(K.trapArmed, events).length).toBeGreaterThan(0);
  });
});
