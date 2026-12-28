import { describe, expect, it } from 'vitest';
import { ARCADE_WORLD_BASE, ASSIST_TABLE, ArcadeW, Cmd, DEFAULT_SIM_FLAGS, SIM_VERSION, SimEventKind, characterId, createMatch, step } from '@core/index';
import { assistFrameData } from './training-frame-data';
import { frameDataText } from './training-panel-model';

/** Calls the assist whenever it can and returns, in game ticks after the first call, when the partner left and the next call was taken. */
function measure(partner: string): { left: number; next: number } {
  const member = (hero: string): { character: ReturnType<typeof characterId>; xp: number } => ({ character: characterId(hero), xp: 0 });
  const w = createMatch({
    simVersion: SIM_VERSION, seed: 7, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, yAssist: true }, chapter: 1, difficulty: 1,
    p1: [member('sindarosa'), member(partner)], p2: [member('pax')],
  });
  let call = -1;
  let left = -1;
  for (let i = 0; i < 2000; i++) {
    // The game clock before this step: the tick the step plays.
    const at = w.state.arcade[ARCADE_WORLD_BASE + ArcadeW.gameTick] ?? 0;
    const events = step(w, [i % 2 === 0 ? Cmd.assist : 0, 0]);
    if (events.some((e) => e.kind === SimEventKind.assistCalled)) {
      if (call >= 0) return { left, next: at - call };
      call = at;
    } else if (call >= 0 && left < 0 && events.some((e) => e.kind === SimEventKind.assistEnded)) {
      left = at - call;
    }
  }
  throw new Error(`no second call for ${partner}`);
}

describe('Training frame data: the Assist row against the sim', () => {
  it.each(['pax', 'rokcore', 'fiara'])('%s: Active is the time out, and the total is the wait to the next call', (partner) => {
    const fd = assistFrameData(partner);
    if (!fd) throw new Error(`no assist row for ${partner}`);
    const sim = measure(partner);
    expect(fd.active).toBe(ASSIST_TABLE.find((r) => r.hero === partner)?.stayTicks);
    expect(fd.active).toBe(sim.left);
    expect(fd.startup + fd.active + fd.recovery).toBe(sim.next);
    expect(frameDataText(fd)).toContain(`(total ${String(sim.next)}f)`);
  });
});
