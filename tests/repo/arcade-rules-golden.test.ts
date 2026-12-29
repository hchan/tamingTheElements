import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SimEventKind as K, type SimEvent } from '../../src/core/sim/events';
import { createMatch } from '../../src/core/sim/match';
import { EntityKind, MAX_ENTITIES } from '../../src/core/sim/state';
import { step } from '../../src/core/sim/step';
import { rleDecode } from '../../src/core/replay/rle';
import { parseReplay, serializeReplay, setupFromHeader } from '../../src/core/replay/format';
import { recordArcadeScript, type ArcadeScript } from '../../tools/gen/arcade-moves';
import { restWallScript, timeOverScript, topWallScript } from '../../tools/gen/arcade-rules';

// The three goldens of the SIM_VERSION 192 rules (tools/gen/arcade-rules.ts). The replay test hashes them; this file
// replays each committed file and asserts from the events and the state that the script still reaches its rule, so a sim
// change that makes a script miss one fails here by name instead of leaving the golden green and empty.

interface Hero {
  readonly id: number;
  readonly hp: number;
  readonly cap: number;
  readonly timer: number;
}
interface Tick {
  readonly t: number;
  readonly before: readonly Hero[];
  readonly after: readonly Hero[];
  readonly events: readonly SimEvent[];
}

function committed(script: ArcadeScript): string {
  return readFileSync(new URL(`../fixtures/replays/${script.file}.replay.json`, import.meta.url), 'utf8');
}

function play(script: ArcadeScript): Tick[] {
  const replay = parseReplay(committed(script));
  const world = createMatch(setupFromHeader(replay.header));
  const s = world.state;
  const heroes = (): Hero[] =>
    Array.from({ length: MAX_ENTITIES }, (_, id) => id)
      .filter((id) => s.kind[id] === EntityKind.character)
      .map((id) => ({ id, hp: s.hp[id] ?? 0, cap: s.restCap[id] ?? 0, timer: s.expireTick[id] ?? 0 }));
  const in0 = rleDecode(replay.inputs[0]);
  const in1 = rleDecode(replay.inputs[1]);
  return Array.from({ length: replay.header.tickCount }, (_, t) => {
    const before = heroes();
    const events = step(world, [in0[t] ?? 0, in1[t] ?? 0]);
    return { t, before, after: heroes(), events };
  });
}

const eventsOf = (ticks: readonly Tick[], kind: number): SimEvent[] => ticks.flatMap((k) => k.events.filter((e) => e.kind === kind));

describe('SIM_VERSION 192 rule goldens', () => {
  it.each([restWallScript(), topWallScript(), timeOverScript()])('$file is what tools/gen/arcade-rules.ts records', (script) => {
    expect(committed(script)).toBe(serializeReplay(recordArcadeScript(script)));
  });

  it('arcade-rest-walls: a rest tick stops the timer of a hero above its cap and takes no health', () => {
    const stopped = play(restWallScript()).flatMap((k) =>
      k.before.flatMap((b) => {
        const a = k.after.find((h) => h.id === b.id);
        return a !== undefined && b.timer !== 0 && a.timer === 0 && b.hp > b.cap ? [{ before: b.hp, after: a.hp }] : [];
      }),
    );
    expect(stopped.length).toBeGreaterThan(0);
    for (const s of stopped) expect(s.after).toBe(s.before);
  });

  it('arcade-rest-walls: a point-blank shot into the left wall hits, and a parried one flies back to its caster', () => {
    const ticks = play(restWallScript()).slice(1600);
    const parried = eventsOf(ticks, K.parried);
    expect(parried.map((e) => e['reflected'])).toEqual([1]);
    const parryTick = parried[0]?.tick ?? 0;
    // Entity 1 is pax on the wall, entity 2 the caster hyalia.
    expect(eventsOf(ticks, K.damage).map((e) => [e['target'], e.tick > parryTick])).toEqual([[1, false], [2, true]]);
  });

  it('arcade-top-wall: the tall shot fired straight up under the top wall hits', () => {
    const ticks = play(topWallScript());
    expect(eventsOf(ticks, K.damage).map((e) => [e['target'], e['attacker']])).toEqual([[0, 1]]);
  });

  it('arcade-time-over: three drawn time overs, the third in sudden death, end the match without a winner', () => {
    const ticks = play(timeOverScript());
    expect(eventsOf(ticks, K.timeOver)).toHaveLength(3);
    expect(eventsOf(ticks, K.roundEnded).map((e) => [e['winner'], e['won0'], e['won1']])).toEqual([[-1, 1, 1], [-1, 2, 2], [-1, 3, 3]]);
    expect(eventsOf(ticks, K.matchEnded).map((e) => e['winner'])).toEqual([-1]);
  });
});
