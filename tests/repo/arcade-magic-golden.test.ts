import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MAGIC_MAX, MAGIC_REGEN, MAGIC_SPELLS, MAGIC_START, MagicSpell } from '../../src/core/data/arcade-magic';
import { Cmd } from '../../src/core/sim/commands';
import { SimEventKind as K, type SimEvent } from '../../src/core/sim/events';
import { createMatch } from '../../src/core/sim/match';
import { step } from '../../src/core/sim/step';
import { magicOf } from '../../src/core/sim/systems/arcade/magic';
import { rleDecode } from '../../src/core/replay/rle';
import { parseReplay, serializeReplay, setupFromHeader } from '../../src/core/replay/format';
import { magicScript } from '../../tools/gen/arcade-magic';
import { recordArcadeScript } from '../../tools/gen/arcade-moves';

// The arcade-magic golden (withMagic flag, docs/design/archon-magic.md slice M9) exists to put the magic pool and every
// spell under the hash checkpoints. This replays the committed file and asserts from the events and the pool that each
// event still fires, so a sim change that makes the script miss one fails here by name.

const RAW = readFileSync(new URL('../fixtures/replays/arcade-magic.replay.json', import.meta.url), 'utf8');
const replay = parseReplay(RAW);

interface Tick {
  readonly t: number;
  /** Pools (team 0, team 1) before and after the step. */
  readonly before: readonly [number, number];
  readonly after: readonly [number, number];
  readonly events: readonly SimEvent[];
  readonly cmd0: number;
}

function play(): Tick[] {
  const world = createMatch(setupFromHeader(replay.header));
  const in0 = rleDecode(replay.inputs[0]);
  const in1 = rleDecode(replay.inputs[1]);
  const out: Tick[] = [];
  for (let t = 0; t < replay.header.tickCount; t++) {
    const before = [magicOf(world.state, 0), magicOf(world.state, 1)] as const;
    const cmds = [in0[t] ?? 0, in1[t] ?? 0] as const;
    const events = step(world, cmds);
    out.push({ t, before, after: [magicOf(world.state, 0), magicOf(world.state, 1)], events, cmd0: cmds[0] });
  }
  return out;
}

const ticks = play();
const eventsOf = (kind: number): { tick: Tick; e: SimEvent }[] => ticks.flatMap((tick) => tick.events.filter((e) => e.kind === kind).map((e) => ({ tick, e })));
/** A cast spent `spell`'s cost on its tick (up to this tick's regen on top). */
const spentOn = (tick: Tick, spell: MagicSpell): boolean => {
  const drop = tick.before[0] - tick.after[0];
  const cost = MAGIC_SPELLS[spell].cost;
  return drop >= cost - MAGIC_REGEN && drop <= cost;
};
const onlyTick = (found: { tick: Tick; e: SimEvent }[]): Tick => {
  expect(found).toHaveLength(1);
  return (found[0] as { tick: Tick }).tick;
};

describe('arcade-magic golden: every magic event fires', () => {
  it('the committed file is what tools/gen/arcade-magic.ts records', () => {
    expect(RAW).toBe(serializeReplay(recordArcadeScript(magicScript())));
  });

  it('runs withMagic in Arcade', () => {
    expect(replay.header.flags).toBe('experimentalRunBoost,experimentalRunStunBreak,rulesetArcade,withMagic'); // the two Run flags are on by default since SIM_VERSION 192
  });

  it('Remove: void destroys the foe Fire Bomb (doused) and pays one orb', () => {
    const cast = onlyTick(eventsOf(K.elementalCast).filter(({ e }) => e['element'] === 5));
    expect(spentOn(cast, MagicSpell.Remove)).toBe(true);
    expect(cast.events.some((e) => e.kind === K.trapTriggered && e['reason'] === 2)).toBe(true);
  });

  it('Heal: the bench hero is healed (otPulse heal) and one orb is paid', () => {
    const heal = eventsOf(K.otPulse).filter(({ e }) => e['heal'] === 1 && (e['amount'] as number) > 0);
    expect(heal).toHaveLength(1);
    expect(spentOn((heal[0] as { tick: Tick }).tick, MagicSpell.Heal)).toBe(true);
  });

  it('Freeze: the water hero roots the foe (snag rooted, elementalCast water) and pays two orbs', () => {
    const cast = onlyTick(eventsOf(K.elementalCast).filter(({ e }) => e['element'] === 2));
    expect(cast.events.some((e) => e.kind === K.snag && e['reason'] === 0)).toBe(true);
    expect(spentOn(cast, MagicSpell.Freeze)).toBe(true);
  });

  it('partner Cleanse: a cleanse event with a target, one orb paid', () => {
    const partner = eventsOf(K.cleanse).filter(({ e }) => e['target'] !== undefined);
    expect(partner).toHaveLength(1);
    expect(spentOn((partner[0] as { tick: Tick }).tick, MagicSpell.PartnerCleanse)).toBe(true);
  });

  it('short refusal: an elemental press on a pool under the cost casts nothing and spends nothing', () => {
    const casts = new Set(eventsOf(K.elementalCast).map(({ tick }) => tick.t));
    const presses = ticks.filter((k, i) => (k.cmd0 & Cmd.elemental) !== 0 && ((ticks[i - 1]?.cmd0 ?? 0) & Cmd.elemental) === 0 && (k.cmd0 & Cmd.down) === 0);
    const refused = presses.filter((k) => ![0, 1, 2, 3].some((d) => casts.has(k.t + d)) && k.before[0] < MAGIC_SPELLS[MagicSpell.Freeze].cost);
    expect(refused).toHaveLength(1);
    const k = refused[0] as Tick;
    expect(k.after[0] - k.before[0]).toBeLessThanOrEqual(MAGIC_REGEN);
    expect(k.after[0]).toBeGreaterThanOrEqual(k.before[0]);
  });

  it('regen to full: a team that never casts reaches MAGIC_MAX', () => {
    expect(ticks.some((k) => k.after[1] === MAGIC_MAX)).toBe(true);
  });

  it('round reset: round 2 starts both pools at MAGIC_START after they were above it', () => {
    const second = eventsOf(K.roundStarted).filter(({ e }) => e['round'] === 2);
    expect(second).toHaveLength(1);
    const k = (second[0] as { tick: Tick }).tick;
    expect(k.after).toEqual([MAGIC_START, MAGIC_START]);
    expect(ticks[k.t - 1]?.after[1]).toBe(MAGIC_MAX);
  });
});
