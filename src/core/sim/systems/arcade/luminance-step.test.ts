import { describe, expect, it } from 'vitest';
import { LUMINANCE_CYCLE_TICKS, LUMINANCE_PHASES } from '../../../data/arcade-luminance';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { clockHeld } from '../../clock';
import { EventSink, SimEventKind } from '../../events';
import { hash as stateHash } from '../../hash';
import { createMatch } from '../../match';
import { ARCADE_WORLD_BASE, ArcadeW } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { LUMINANCE_SIM_ON, luminanceStartPhase, stepLuminance } from './luminance';
import { skipIntro } from './round-testkit';

function duel(arcade: boolean, seed = 7): SimWorld {
  const w = createMatch({
    simVersion: 151, seed, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: arcade }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('fiara'), xp: 1 }],
    p2: [{ character: characterId('pax'), xp: 1 }],
  });
  return skipIntro(w);
}

/** Runs `n` ticks; on each tick where the traps slot would run (clock not held) the luminance step is called with the flag forced on. */
function phaseEvents(w: SimWorld, n: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    if (!clockHeld(w.state)) {
      const sink = new EventSink(0);
      stepLuminance(w, sink, true);
      for (const e of sink.events) if (e.kind === SimEventKind.luminancePhase) out.push(e['phase'] ?? -1);
    }
    step(w, [0, 0]);
  }
  return out;
}

describe('stepLuminance', () => {
  it('ships on', () => {
    expect(LUMINANCE_SIM_ON).toBe(true);
  });

  it('enabled: one event per phase, 8 per 6000 game ticks, in phase order from the start of the match seed', () => {
    const starts = new Set<number>();
    for (const seed of [7, 8]) {
      const start = luminanceStartPhase(seed);
      starts.add(start);
      const got = phaseEvents(duel(true, seed), LUMINANCE_CYCLE_TICKS);
      expect(got).toEqual(LUMINANCE_PHASES.map((_, i) => (start + i) % LUMINANCE_PHASES.length));
    }
    expect(starts.size).toBe(2);
  });

  it('enabled: nothing while the clock is held', () => {
    const w = duel(true);
    w.state.arcade[ARCADE_WORLD_BASE + ArcadeW.freezeUntil] = 1_000_000;
    expect(clockHeld(w.state)).toBe(true);
    expect(phaseEvents(w, 200)).toEqual([]);
  });

  it('enabled: nothing in Classic', () => {
    expect(phaseEvents(duel(false), 100)).toEqual([]);
  });

  it('a plain match emits it from step(): the opening phase first, then each next one', () => {
    const w = duel(true);
    const start = luminanceStartPhase(7);
    const got: number[] = [];
    for (let i = 0; i < 1600; i++) {
      for (const e of step(w, [0, 0])) if (e.kind === SimEventKind.luminancePhase) got.push(e['phase'] ?? -1);
    }
    expect(got).toEqual([0, 1, 2].map((i) => (start + i) % LUMINANCE_PHASES.length));
  });

  it('turned off: no event', () => {
    const w = duel(true);
    const sink = new EventSink(0);
    stepLuminance(w, sink, false);
    expect(sink.events).toEqual([]);
  });

  it('writes no state: extra calls leave the world hash equal to a world without them', () => {
    const a = duel(true);
    const b = duel(true);
    for (let i = 0; i < 1600; i++) {
      stepLuminance(a, new EventSink(0));
      step(a, [0, 0]);
      step(b, [0, 0]);
    }
    expect(stateHash(a.state)).toBe(stateHash(b.state));
  });
});
