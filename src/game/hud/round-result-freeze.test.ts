import {
  characterId, Cmd, createMatch, createRenderView, DEFAULT_SIM_FLAGS, ROUND_INTRO_TICKS, SIM_VERSION, SimEventKind, SnagEvent, step,
  type SimEvent,
} from '@core/index';
import { describe, expect, it } from 'vitest';
import { ev, fakeScene } from '../fx/terrain-view-testkit';
import { ResultTally } from './round-result';
import { mountResultView } from './round-result-view';

/** A Freeze (with magic on, water's Element) roots its target like a Snag rope, but the result card counts only Snags. Real sim casts. */

/** A match past the round intro (magic pools refilled): Curomo (water, holds Snag) facing Pax, every tick fed to the result card. */
function fight(withMagic = true) {
  const world = createMatch({
    simVersion: SIM_VERSION, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('curomo'), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
  });
  for (let i = 0; i < ROUND_INTRO_TICKS + 600; i++) step(world, [0, 0]);
  const hud = fakeScene();
  (hud.scene.scale as unknown as { height: number }).height = 720;
  const view = createRenderView(world);
  const { result } = mountResultView(hud.scene, view, () => ({ reduceMotion: false }));
  const place = (): void => {
    const s = world.state;
    s.x[0] = 300; s.y[0] = 300; s.dir[0] = 0;
    s.x[1] = 450; s.y[1] = 300; s.dir[1] = 4;
  };
  const tick = (p1: number, p2: number): SimEvent[] => {
    const batch = [...step(world, [p1, p2])];
    result.consume(batch);
    return batch;
  };
  /** Presses `p1` once, then idles, until a root lands. */
  const root = (p1: number): void => {
    place();
    for (let i = 0; i < 120; i++) {
      if (tick(i === 0 ? p1 : 0, 0).some((e) => e.kind === SimEventKind.snag && e['reason'] === SnagEvent.rooted)) return;
    }
    throw new Error('no root landed');
  };
  return {
    freeze: (): void => { root(Cmd.elemental); },
    snag: (): void => { root(Cmd.secondary); },
    wait: (ticks: number): void => { for (let i = 0; i < ticks; i++) tick(0, 0); },
    endRound: () => {
      result.consume([ev(SimEventKind.roundEnded, view.tick, { winner: 0, won0: 1, won1: 0 })]);
      return { lines: result.state().lines.join('\n'), detail: result.detail() };
    },
  };
}

describe('the result card does not count a Freeze as a Snag', () => {
  it('reads SNAGS 1 for a round with one Freeze and one Snag', () => {
    const f = fight();
    f.freeze();
    f.wait(400); // the Freeze and its root immunity run out
    f.snag();
    const card = f.endRound();
    expect(card.lines).toMatch(/SNAGS 1\b/);
    expect(card.detail).toContain('1 snag.');
  });

  it('has no SNAGS text for a round with only a Freeze', () => {
    const f = fight();
    f.freeze();
    const card = f.endRound();
    expect(card.lines).not.toContain('SNAGS');
    expect(card.detail).not.toMatch(/snag/i);
  });

  it('counts a Snag with magic off', () => {
    const f = fight(false);
    f.snag();
    expect(f.endRound().lines).toMatch(/SNAGS 1\b/);
  });

  it('with magic off a water cast beside a rope root is a self Cleanse, so the Snag still counts', () => {
    const at = { tick: 5, sourceId: 0 };
    const batch: SimEvent[] = [
      { ...at, kind: SimEventKind.snag, seq: 0, id: 1, reason: SnagEvent.rooted },
      { ...at, kind: SimEventKind.elementalCast, seq: 1, element: 2, team: 0, cleared: 0 },
    ];
    const t = new ResultTally();
    for (const e of batch) t.consume(e, (id) => id, batch);
    expect(t.round.snags).toBe(1);
  });
});
