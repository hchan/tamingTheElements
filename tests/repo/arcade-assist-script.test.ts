import { describe, expect, it } from 'vitest';
import { AssistEnd } from '../../src/core/data/arcade';
import { SimEventKind } from '../../src/core/sim/events';
import { hash } from '../../src/core/sim/hash';
import { createMatch } from '../../src/core/sim/match';
import { ASSIST_TEAM_BASE, AssistPhase, AssistT } from '../../src/core/sim/state';
import { step } from '../../src/core/sim/step';
import { Cmd } from '../../src/core/sim/commands';
import { assistScript } from '../../tools/gen/arcade-assist';
import type { ArcadeScript } from '../../tools/gen/arcade-moves';

// The input script for the future S17a assist golden (tools/gen/arcade-assist.ts, not registered in record-golden.ts):
// run headless with yAssist on, the assist phase must go non-none and the run must be deterministic.

interface Run {
  readonly hash: number;
  /** Ticks at which team 0's assist phase was entering or staying. */
  readonly phaseTicks: number;
  readonly called: number;
  readonly cast: number;
  readonly ended: readonly number[];
  readonly tagIns: number;
}

function play(script: ArcadeScript): Run {
  const world = createMatch(script.setup);
  const [in0, in1] = script.inputs;
  let phaseTicks = 0;
  let called = 0;
  let cast = 0;
  let tagIns = 0;
  const ended: number[] = [];
  for (let t = 0; t < in0.length; t++) {
    for (const e of step(world, [in0[t] ?? 0, in1[t] ?? 0])) {
      if (e.kind === SimEventKind.assistCalled) called++;
      else if (e.kind === SimEventKind.assistCast) cast++;
      else if (e.kind === SimEventKind.tagIn) tagIns++;
      else if (e.kind === SimEventKind.assistEnded) ended.push((e as unknown as { reason: number }).reason);
    }
    if ((world.state.assist[ASSIST_TEAM_BASE + AssistT.phase] ?? 0) !== AssistPhase.none) phaseTicks++;
  }
  return { hash: hash(world.state), phaseTicks, called, cast, ended, tagIns };
}

/** The script with every assist press removed (the test's red case). */
function withoutAssist(script: ArcadeScript): ArcadeScript {
  const strip = (cmds: readonly number[]): number[] => cmds.map((c) => c & ~Cmd.assist);
  return { ...script, inputs: [strip(script.inputs[0]), strip(script.inputs[1])] };
}

describe('arcade assist script (S17a golden input, dark)', () => {
  it('runs with yAssist on and the assist phase goes non-none', () => {
    const script = assistScript();
    expect(script.setup.flags.yAssist).toBe(true);
    const run = play(script);
    expect(run.called).toBeGreaterThanOrEqual(3);
    expect(run.cast).toBeGreaterThanOrEqual(1);
    expect(run.phaseTicks).toBeGreaterThan(0);
  });

  it('is deterministic: two runs end on the same hash', () => {
    expect(play(assistScript()).hash).toBe(play(assistScript()).hash);
  });

  it('assists run out, and a tag inside the window is refused while the later tag goes through', () => {
    const run = play(assistScript());
    expect(run.ended).toContain(AssistEnd.left);
    expect(run.tagIns).toBe(1);
  });

  it('a foe strike that misses the caller ends an assist by hitting the assistant (AssistEnd.hit)', () => {
    expect(play(assistScript()).ended).toContain(AssistEnd.hit);
  });

  it('without the assist presses the phase never starts (the check has teeth)', () => {
    const run = play(withoutAssist(assistScript()));
    expect(run.called).toBe(0);
    expect(run.phaseTicks).toBe(0);
  });
});
