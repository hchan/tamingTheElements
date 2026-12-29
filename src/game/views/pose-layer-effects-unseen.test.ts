// Effects placed from a hero's picture at the moment of an event, in real fights: the sim can raise the event for a hero that
// the last drawn frame did not show on stage (it tagged in during the same slow frame), so there is no picture to go by yet.
import { describe, expect, it } from 'vitest';
import {
  ARCADE_TEAM_BASE, ArcadeT, Cmd, DEFAULT_SIM_FLAGS, ROUND_INTRO_TICKS, SimEventKind, characterId, createMatch,
  createRenderView, step, type SimEvent,
} from '@core/index';
import { CharacterView } from './character-view';
import { PoseLayer } from './pose-layer';
import { rig, type FakeImage } from './pose-layer-test-kit';

/** A 2v2 Arcade fight (ids: 0 and 1 are team 0, 2 and 3 team 1), intro over, team 0 with a full meter, leads drawn once. */
function fight(gap = 400) {
  const hero = (slug: string) => ({ character: characterId(slug), xp: 0, lifePm: 1000 });
  const flags = { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic: true, withOverTime: true };
  const world = createMatch({ simVersion: 1, seed: 1, chapter: 1, difficulty: 1, flags, p1: [hero('sindarosa'), hero('treenoc')], p2: [hero('vortigal'), hero('pax')] });
  const s = world.state;
  for (let i = 0; i < ROUND_INTRO_TICKS; i++) step(world, [0, 0]);
  s.x[2] = (s.x[0] ?? 0) + gap;
  s.arcade[ARCADE_TEAM_BASE + ArcadeT.meter] = 3000;
  const view = createRenderView(world);
  const { scene, images } = rig();
  const views = new Map<number, CharacterView>();
  const layer = new PoseLayer({
    scene, view, characters: { peek: (id) => views.get(id) }, projectiles: { peek: () => undefined }, reduced: () => false,
  });
  let now = 0;
  /** One rendered frame `ms` after the last; returns the images the pose layer showed for the first time in it. */
  const draw = (ms = 20): FakeImage[] => {
    view.forEachCharacter((c) => {
      const v = views.get(c.id) ?? new CharacterView(scene);
      views.set(c.id, v);
      v.apply(c, view.tick, 1);
    });
    const before = new Set(images.filter((i) => i.visible));
    now += ms;
    layer.frame(now, ms);
    return images.filter((i) => i.visible && !before.has(i));
  };
  /** One sim tick with these commands, its events fed to the pose layer as the Arena does, before any drawing. */
  const tick = (a = 0, b = 0): readonly SimEvent[] => {
    const events = step(world, [a, b]);
    layer.consume(events);
    return events;
  };
  const image = (id: number): FakeImage => views.get(id)?.image as unknown as FakeImage;
  /** How far (px) `glow` sits from the middle of the box hero `id` was drawn in (effects hang there; poses move only the picture). */
  const off = (id: number, glow: FakeImage): number => {
    const [x = 0, y = 0, w = 0, h = 0] = (layer as unknown as { s: { base: Float64Array } }).s.base.slice(id * 4, id * 4 + 4);
    return Math.hypot(glow.x - (x + w / 2), glow.y - (y + h / 2));
  };
  draw();
  return { s, layer, tick, draw, image, off };
}

describe('the Super glow of a hero that tags in and casts on one tick (delayed hyper)', () => {
  it('is never painted away from the hero, not even before the hero is first drawn', () => {
    const f = fight();
    let chained = false;
    for (let i = 1; i < 60 && !chained; i++) {
      const events = f.tick(i % 2 === 1 ? Cmd.super : 0);
      chained = events.some((e) => e.kind === SimEventKind.tagIn) && events.some((e) => e.kind === SimEventKind.superStarted && e['caster'] === 1);
      if (!chained) f.draw();
    }
    expect(chained).toBe(true);
    const first = f.draw();
    expect(f.image(1).visible).toBe(true);
    for (const i of first) expect(f.off(1, i)).toBeLessThan(50);
    const next = f.draw();
    expect(next.length).toBeGreaterThan(0);
    for (const i of next) expect(f.off(1, i)).toBeLessThan(50);
  });
});

describe('the entrance blow of a hero that tags in (it lands on the tick of the tag, before the hero is drawn)', () => {
  it('turns the flinch away from where the attacker stands, and the strike toward the target', () => {
    // The foe stands just LEFT of team 0, so the arriving hero strikes it from the right.
    const f = fight(-60);
    for (let i = 0; i < 330; i++) { f.tick(); f.draw(); }
    const events = f.tick(Cmd.swap1);
    const hit = events.find((e) => e.kind === SimEventKind.hitConfirmed);
    expect([hit?.['attacker'], hit?.['target']]).toEqual([1, 2]);
    const layer = f.layer as unknown as { s: { kindDir: Int8Array }; abil: { strikeDir: Int8Array } };
    expect(layer.s.kindDir[2]).toBe(-1);
    expect(layer.abil.strikeDir[1]).toBe(-1);
  });
});
