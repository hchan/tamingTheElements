import { describe, expect, it } from 'vitest';
import {
  ARCADE_WORLD_BASE, ArcadeW, Cmd, EntityFlag, RoundPhase, SimEventKind, TICK_MS, characterId, createMatch, createRenderView, step,
  type RenderProjectile,
} from '@core/index';
import { arcadeSetup } from '../app/arcade-setup';
import { DEFAULT_PICK } from '../app/arcade-pick';
import { PoseLayer } from './pose-layer';
import { FakeImage, harness, rig, sheetsWith, type PoseLayerDepsPeek } from './pose-layer-test-kit';

/** A real match under the real rules, drawn by the real pose layer. */
function match() {
  const world = createMatch(arcadeSetup({ ...DEFAULT_PICK, player: characterId('rokcore') }, 1, true, true));
  const view = createRenderView(world);
  const shots = new Map<number, { image: FakeImage; glow: FakeImage }>();
  const layer = new PoseLayer({
    scene: rig().scene,
    view,
    characters: { peek: () => undefined },
    projectiles: {
      peek: (id) => {
        let v = shots.get(id);
        if (!v) { v = { image: new FakeImage(), glow: new FakeImage() }; shots.set(id, v); }
        return v as unknown as ReturnType<PoseLayerDepsPeek>;
      },
    },
    reduced: () => false,
  });
  let now = 0;
  return {
    world,
    layer,
    /** One sim tick with player one holding `cmd`, then one drawn frame. */
    tick(cmd = 0) {
      const events = step(world, [cmd, 0]);
      layer.consume([...events]);
      now += TICK_MS;
      layer.frame(now, TICK_MS);
      return events;
    },
    flying(): number {
      const list: RenderProjectile[] = [];
      view.forEachProjectile((p) => { list.push(p); });
      return list.length;
    },
    phase: () => view.arcade()?.phase,
  };
}

describe('a new round in the pose layer (every-round-starts-clean-1228)', () => {
  it('a shot still in the air when time runs out leaves no fading copy in the next round', () => {
    const m = match();
    for (let t = 0; t < 500 && m.phase() !== RoundPhase.fight; t++) m.tick();
    for (let t = 0; t < 300 && m.flying() === 0; t++) m.tick(t % 20 < 2 ? Cmd.secondary : 0);
    expect(m.flying()).toBeGreaterThan(0);
    m.world.state.arcade[ARCADE_WORLD_BASE + ArcadeW.roundTimer] = 1;

    let ghostsBefore = 0;
    let shotsBefore = 0;
    let started = false;
    for (let t = 0; t < 500 && !started; t++) {
      ghostsBefore = m.layer.state.ghosts;
      shotsBefore = m.flying();
      started = m.tick().some((e) => e.kind === SimEventKind.roundStarted);
    }
    expect(started).toBe(true);
    // The shot hung in the air through the round end: the case under test, not one that had already hit something.
    expect(shotsBefore).toBeGreaterThan(0);
    expect(ghostsBefore).toBe(0);
    expect(m.flying()).toBe(0);
    expect(m.layer.state.ghosts).toBe(0);
  });

  it('a hero put back on its mark by a new round does not walk on the spot', () => {
    const h = harness({ arcade: true, vx: 0, sheets: sheetsWith([['idle', 'E'], ['walk', 'E']]) });
    for (let i = 0; i < 30; i++) h.step(TICK_MS);
    expect(h.img.frame.name).toMatch(/^idle/);
    // The last round left the hero 40 px off its mark: too near to count as a teleport, so only the new round says it moved.
    Object.assign(h.c, { x: h.c.x + 40, px: h.c.x + 40 });
    h.consume([{ tick: h.sim.tick, sourceId: -1, kind: SimEventKind.roundStarted, seq: 0 }]);
    const drawn: string[] = [];
    for (let i = 0; i < 30; i++) {
      h.step(TICK_MS);
      drawn.push(h.img.frame.name);
    }
    expect(drawn.filter((n) => !n.startsWith('idle'))).toEqual([]);
  });

  it('a hero still faded when the round turns over starts the next one with no shimmer-end flash', () => {
    const h = harness({ arcade: true, vx: 0 });
    h.c.flags = EntityFlag.translucent;
    for (let i = 0; i < 3; i++) h.step(TICK_MS);
    h.consume([{ tick: h.sim.tick, sourceId: -1, kind: SimEventKind.roundStarted, seq: 0 }]);
    h.c.flags = 0; // the reset wipes the fade without the hero ever leaving the stage
    h.step(TICK_MS);
    expect(h.cv.washAlpha).toBe(0);
  });
});
