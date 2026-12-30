import { describe, expect, it } from 'vitest';
import {
  ARCADE_WORLD_BASE, ArcadeW, DEFAULT_SIM_FLAGS, RoundPhase, SimEventKind, characterId, createMatch, createSnapshotBuf, restore, snapshot, step,
  type SimEvent,
} from '@core/index';
import { HealWatch } from './heal-fx';

describe('heal pulse and a hazard hit an online rollback takes back', () => {
  it('health given back by the correction is not shown as a heal', () => {
    const world = createMatch({
      simVersion: 54, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
      p1: [{ character: characterId('pax'), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
    });
    const s = world.state;
    for (const [f, v] of [[ArcadeW.round, 1], [ArcadeW.phase, RoundPhase.fight], [ArcadeW.phaseUntil, 0], [ArcadeW.stage, 1], [ArcadeW.patchCount, 0]] as const) s.arcade[ARCADE_WORLD_BASE + f] = v;
    let warn: SimEvent | undefined;
    for (let i = 0; i < 3000 && !warn; i++) warn = step(world, [0, 0]).find((e) => e.kind === SimEventKind.hazardWarn);
    const inLane = (warn?.['x'] ?? 0) + 8;
    const before = createSnapshotBuf(s);
    let hit: SimEvent | undefined;
    for (let i = 0; i < 200 && !hit; i++) {
      s.x[0] = inLane;
      snapshot(s, before);
      hit = step(world, [0, 0]).find((e) => e.kind === SimEventKind.hazardHit && e.sourceId === 0);
    }
    expect(hit).toBeDefined();
    const watch = new HealWatch();
    const full = (s.hp[0] ?? 0) + (hit?.['amount'] ?? 0);
    watch.read(0, full, 1);
    watch.read(0, s.hp[0] ?? 0, 2);
    // The correction: the fighter had left the lane, so the strike tick runs again without the hit.
    restore(s, before);
    s.x[0] = inLane + 600;
    expect(step(world, [0, 0]).some((e) => e.kind === SimEventKind.hazardHit)).toBe(false);
    watch.takeBack([hit as SimEvent]);
    expect(s.hp[0]).toBe(full);
    expect(watch.read(0, s.hp[0] ?? 0, 3)).toBe(0);
  });
});
