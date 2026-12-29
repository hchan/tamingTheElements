import { describe, expect, it } from 'vitest';
import {
  ARCADE_WORLD_BASE, ArcadeW, Cmd, EntityFlag, RoundPhase, SimEventKind, characterId, createMatch, createRenderView, step,
  type SimEvent,
} from '@core/index';
import { arcadeSetup } from '../app/arcade-setup';
import { DEFAULT_PICK } from '../app/arcade-pick';
import { BenchSupportFeed } from './bench-support-feed';
import { BenchSupportStep } from './bench-support-wiring';

/** A real 3v3 match under the real rules, feeding the bench chips the way the Arena does. */
function match() {
  const pick = { ...DEFAULT_PICK, partner: characterId('pax'), partner2: characterId('curomo') };
  const world = createMatch(arcadeSetup(pick, 1, true, true));
  const view = createRenderView(world);
  const feed = new BenchSupportFeed();
  const support = new BenchSupportStep();
  const tick = (cmd = 0): readonly SimEvent[] => {
    const events = step(world, [cmd, 0]);
    support.feed(feed, view, events);
    return events;
  };
  const labels = (): string[] => feed.markers(view.tick, false).flat(2).map((m) => m.label);
  return { world, view, tick, labels };
}

describe('a tag while a number is on a bench chip (hud-pictures-left-between-rounds-1229)', () => {
  /** A 3v3 in the fight with the first benched hero hurt and just healed by the chord; `first` is that hero's id. */
  function healed() {
    const m = match();
    const bench = (): number[] => {
      const ids: number[] = [];
      m.view.forEachCharacter((c) => { if (c.team === 0 && (c.flags & EntityFlag.benched) !== 0) ids.push(c.id); });
      return ids;
    };
    for (let t = 0; t < 500 && m.view.arcade()?.phase !== RoundPhase.fight; t++) m.tick();
    const first = bench()[0] ?? -1;
    const max = m.world.state.maxHp[first] ?? 0;
    m.world.state.restCap[first] = max;
    m.world.state.hp[first] = max >> 2;
    m.tick(Cmd.elemental | Cmd.down);
    return { ...m, bench, first };
  }

  it('never leaves a healed hero\'s number on another hero\'s chip', () => {
    const m = healed();
    for (let t = 0; t < 30; t++) m.tick(); // the cast ends, the number stays up for 75 ticks
    expect(m.labels()).toHaveLength(1);
    m.tick(Cmd.swap1); // the healed hero comes in
    expect(m.bench()).not.toContain(m.first);
    expect(m.labels()).toEqual([]);
  });

  it('a heal pulse on the very tick its hero is tagged in shows on no chip', () => {
    const m = healed();
    for (let t = 0; t < 74; t++) m.tick(); // the heal pulses again 75 ticks after the cast
    const events = m.tick(Cmd.swap1);
    expect(events.some((e) => e.kind === SimEventKind.otPulse && e['id'] === m.first)).toBe(true);
    expect(m.bench()).not.toContain(m.first);
    expect(m.labels()).toEqual([]);
  });
});

describe('a new round on the bench chips (every-round-starts-clean-1228)', () => {
  it('a bench heal just before time runs out shows no number in the next round', () => {
    const m = match();
    for (let t = 0; t < 500 && m.view.arcade()?.phase !== RoundPhase.fight; t++) m.tick();
    // Hurt the benched partners so that the Down + element press heals one.
    m.view.forEachCharacter((c) => {
      if (c.team !== 0 || (c.flags & EntityFlag.benched) === 0) return;
      const max = m.world.state.maxHp[c.id] ?? 0;
      m.world.state.restCap[c.id] = max;
      m.world.state.hp[c.id] = max >> 2;
    });
    m.tick(Cmd.elemental | Cmd.down);
    expect(m.labels()).not.toEqual([]);
    m.world.state.arcade[ARCADE_WORLD_BASE + ArcadeW.roundTimer] = 1;

    let shownBefore: string[] = [];
    let started = false;
    for (let t = 0; t < 500 && !started; t++) {
      shownBefore = m.labels();
      started = m.tick().some((e) => e.kind === SimEventKind.roundStarted);
    }
    expect(started).toBe(true);
    // Still on the chip when the round turned over: the case under test, not a number that had already run out.
    expect(shownBefore).not.toEqual([]);
    expect(m.labels()).toEqual([]);
  });
});
