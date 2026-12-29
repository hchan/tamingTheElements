// The tag entrance attack of a melee hero, in real fights: its box is there on the tick of the tag, before the arriving hero
// has ever been drawn, and a box is the only cue the renderer gets for that cast.
import { describe, expect, it } from 'vitest';
import {
  ARCADE_TEAM_BASE, ArcadeT, Cmd, DEFAULT_SIM_FLAGS, ROUND_INTRO_TICKS, characterId, createMatch, createRenderView, step,
} from '@core/index';
import { CharacterView } from './character-view';
import { PoseLayer } from './pose-layer';
import { PoseKind } from './pose-math';
import { rig, type FakeImage } from './pose-layer-test-kit';

/** A 2v2 Arcade fight, intro over, team 0 (ids 0 and 1) with a full meter and `partner` on its bench, leads drawn once. */
function fight(partner: string) {
  const hero = (slug: string) => ({ character: characterId(slug), xp: 0, lifePm: 1000 });
  const flags = { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic: true, withOverTime: true };
  const world = createMatch({ simVersion: 1, seed: 1, chapter: 1, difficulty: 1, flags, p1: [hero('sindarosa'), hero(partner)], p2: [hero('curomo'), hero('pax')] });
  for (let i = 0; i < ROUND_INTRO_TICKS; i++) step(world, [0, 0]);
  world.state.arcade[ARCADE_TEAM_BASE + ArcadeT.meter] = 3000;
  const view = createRenderView(world);
  const { scene, images } = rig();
  const views = new Map<number, CharacterView>();
  const layer = new PoseLayer({
    scene, view, characters: { peek: (id) => views.get(id) }, projectiles: { peek: () => undefined }, reduced: () => false,
  });
  let now = 0;
  /** One rendered frame; returns the images the pose layer showed for the first time in it. */
  const draw = (): FakeImage[] => {
    view.forEachCharacter((c) => {
      const v = views.get(c.id) ?? new CharacterView(scene);
      views.set(c.id, v);
      v.apply(c, view.tick, 1);
    });
    const before = new Set(images.filter((i) => i.visible));
    now += 20;
    layer.frame(now, 20);
    return images.filter((i) => i.visible && !before.has(i));
  };
  /** One sim tick, its events fed to the pose layer as the Arena does, then one drawn frame. */
  const play = (cmd = 0): FakeImage[] => { layer.consume(step(world, [cmd, 0])); return draw(); };
  const probe = layer as unknown as {
    s: { kind: Uint8Array; base: Float64Array };
    abil: { lungeOn: Uint8Array; settleAt: Float64Array };
  };
  /** The feet (box bottom centre) of hero `id` as last drawn. */
  const feet = (id: number): [number, number] => {
    const [x = 0, y = 0, w = 0, h = 0] = probe.s.base.slice(id * 4, id * 4 + 4);
    return [x + w / 2, y + h];
  };
  draw();
  for (let i = 0; i < 100; i++) play();
  return { play, probe, feet };
}

describe('the entrance attack of a melee hero that tags in', () => {
  it.each(['vortigal', 'durrok'])('%s lunges in with the cast pose, a dust puff at its feet and the settle after', (partner) => {
    const f = fight(partner);
    const shown = [...f.play(Cmd.swap1)];
    const [x, y] = f.feet(1);
    shown.push(...f.play());
    expect(f.probe.s.kind[1]).toBe(PoseKind.cast);
    expect(f.probe.abil.lungeOn[1]).toBe(1);
    // Dust motes start on the ground at the feet; the release flare is up by the body.
    expect(shown.filter((i) => Math.abs(i.x - x) < 60 && Math.abs(i.y - y) < 20).length).toBeGreaterThan(0);
    for (let i = 0; i < 40; i++) f.play();
    expect(f.probe.abil.lungeOn[1]).toBe(0);
    expect(f.probe.abil.settleAt[1]).toBeGreaterThan(0);
  });

  it('a hero whose entrance blow does not lunge takes the cast pose and flare, as a thrown one does', () => {
    const f = fight('nykra');
    const shown = f.play(Cmd.swap1);
    shown.push(...f.play());
    expect(f.probe.s.kind[1]).toBe(PoseKind.cast);
    expect(shown.length).toBeGreaterThan(0);
    expect(f.probe.abil.lungeOn[1]).toBe(0);
  });
});
