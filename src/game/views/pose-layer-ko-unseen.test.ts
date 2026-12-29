// KO ghosts in real fights: the sim can knock out a hero that the last drawn frame did not show on stage, so its image holds
// nothing (never drawn) or an old picture. No ghost may be made of such an image.
import { describe, expect, it } from 'vitest';
import {
  Cmd, DEFAULT_SIM_FLAGS, ROUND_INTRO_TICKS, SimEventKind, characterId, createMatch, createRenderView, step,
  type Command, type SimEvent,
} from '@core/index';
import { CharacterView } from './character-view';
import { PoseLayer } from './pose-layer';
import { rig, type FakeImage } from './pose-layer-test-kit';

/** A 2v2 Arcade fight (ids: 0 and 1 are team 0, 2 and 3 team 1), intro over, the leads 70 px apart and drawn once. */
function fight(p1: readonly [string, string], foe: string) {
  const hero = (slug: string) => ({ character: characterId(slug), xp: 0, lifePm: 1000 });
  const flags = { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, withMagic: true, withOverTime: true };
  const world = createMatch({ simVersion: 1, seed: 1, chapter: 1, difficulty: 1, flags, p1: p1.map(hero), p2: [hero(foe), hero('pax')] });
  const s = world.state;
  for (let i = 0; i < ROUND_INTRO_TICKS; i++) step(world, [0, 0]);
  s.x[2] = (s.x[0] ?? 0) + 70;
  const view = createRenderView(world);
  const { scene, images } = rig();
  const views = new Map<number, CharacterView>();
  const layer = new PoseLayer({
    scene, view, characters: { peek: (id) => views.get(id) }, projectiles: { peek: () => undefined }, reduced: () => false,
  });
  let now = 0;
  const draw = (): void => {
    view.forEachCharacter((c) => {
      const v = views.get(c.id) ?? new CharacterView(scene);
      views.set(c.id, v);
      v.apply(c, view.tick, 1);
    });
    now += 20;
    layer.frame(now, 20);
  };
  /** One sim tick with these commands, its events fed to the pose layer as the Arena does, before any drawing. */
  const tick = (a = 0, b = 0): readonly SimEvent[] => {
    const events = step(world, [a as Command, b as Command]);
    layer.consume(events);
    return events;
  };
  const died = (events: readonly SimEvent[], id: number): boolean => events.some((e) => e.kind === SimEventKind.died && e.sourceId === id);
  const image = (id: number): FakeImage => views.get(id)?.image as unknown as FakeImage;
  draw();
  return { s, layer, images, tick, draw, died, image };
}

describe('the KO ghost of a hero the last frame did not show', () => {
  it('a wound that knocks out a benched hero (Talon Rake) drops no ghost where its partner now stands', () => {
    const f = fight(['lavax', 'treenoc'], 'vortigal');
    f.tick(0, Cmd.secondary);
    // Past the rake's hit-stun, so the tag is taken.
    for (let i = 0; i < 25; i++) { f.tick(); f.draw(); }
    f.tick(Cmd.swap1);
    f.draw();
    expect(f.image(0).visible).toBe(false);
    let down = false;
    for (let i = 0; i < 90 && !down; i++) {
      f.s.hp[0] = 1;
      down = f.died(f.tick(), 0);
      if (!down) f.draw();
    }
    expect(down).toBe(true);
    expect(f.layer.state.ghosts).toBe(0);
  });

  it('a last hero burnt by Molten Hide thorns before its first drawn frame leaves no see-through ghost', () => {
    const f = fight(['lavax', 'treenoc'], 'brazgor');
    f.tick(0, Cmd.secondary);
    f.tick();
    f.draw();
    f.s.hp[0] = 0;
    f.s.hp[1] = 1;
    // Two ticks in one slow frame: the lead falls and its partner comes in, then the partner's entrance blow meets the thorns.
    expect(f.died(f.tick(), 0)).toBe(true);
    expect(f.died(f.tick(), 1)).toBe(true);
    expect(f.image(1).texture.key).toBe('__DEFAULT');
    expect(f.layer.state.ghosts).toBe(0);
  });

  it('a hero whose wound pulses it out on the tick it tags out drops no ghost over the arriving partner', () => {
    const raked = () => {
      const f = fight(['lavax', 'treenoc'], 'vortigal');
      f.tick(0, Cmd.secondary);
      return f;
    };
    // The first fight finds the tick of the wound's first pulse; the second tags out on that very tick.
    const probe = raked();
    let pulse = 1;
    while (pulse < 90 && !probe.tick().some((e) => e.kind === SimEventKind.damage && e['target'] === 0 && e['amount'] === 3)) pulse++;
    const f = raked();
    for (let i = 1; i < pulse; i++) { f.tick(); f.draw(); }
    f.s.hp[0] = 1;
    const events = f.tick(Cmd.swap1);
    const kinds = events.map((e) => e.kind);
    expect(f.died(events, 0)).toBe(true);
    expect(kinds.indexOf(SimEventKind.tagIn)).toBeGreaterThanOrEqual(0);
    expect(kinds.indexOf(SimEventKind.tagIn)).toBeLessThan(kinds.indexOf(SimEventKind.died));
    expect(f.layer.state.ghosts).toBe(0);
  });

  it('a hero knocked out on stage still falls, as the picture it was last drawn with', () => {
    const f = fight(['lavax', 'treenoc'], 'vortigal');
    f.s.hp[1] = 0;
    expect(f.died(f.tick(), 1)).toBe(true);
    // Longer than any ghost lasts, so only the lead's own fall is counted below.
    for (let i = 0; i < 40; i++) { f.tick(); f.draw(); }
    f.s.hp[0] = 0;
    const shown = new Set(f.images.filter((i) => i.visible));
    expect(f.died(f.tick(), 0)).toBe(true);
    expect(f.layer.state.ghosts).toBe(1);
    const ghost = f.images.find((i) => i.visible && !shown.has(i));
    expect(ghost?.texture.key).toBe(f.image(0).texture.key);
    expect(ghost?.texture.key).not.toBe('__DEFAULT');
  });
});
