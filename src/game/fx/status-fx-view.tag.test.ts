import { describe, expect, it } from 'vitest';
import {
  Cmd, DEFAULT_SIM_FLAGS, StatusId, World, characterId, createMatch, createRenderView, step, type Command, type SimWorld,
} from '@core/index';
import type { StatusCueElement, StatusCueKind } from './status-fx';
import { mountStatusFxView, statusFxState } from './status-fx-view';
import { fakeScene } from './terrain-view-testkit';

/** Past round 1's intro, when the tag is allowed. */
const INTRO_TICKS = 100;

/** Writes a timed freeze on entity `id` straight into its first status slot: [id, source, start, expire, magnitude]. */
function freeze(w: SimWorld, id: number): void {
  const now = w.state.world[World.tick] ?? 0;
  w.state.status.set([StatusId.tornado, id, now, now + 400, 0], id * 8 * 5);
}

/** 2v2 Versus on the real sim: hero 0 has a partner (1) on the bench. */
function setup() {
  const w: SimWorld = createMatch({
    simVersion: 18, seed: 4, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: ['sindarosa', 'cyclonius'].map((c) => ({ character: characterId(c), xp: 1 })),
    p2: ['pax', 'curomo'].map((c) => ({ character: characterId(c), xp: 1 })),
  });
  for (let i = 0; i < INTRO_TICKS; i++) step(w, [0, 0]);
  const view = createRenderView(w);
  const arena = fakeScene();
  const load = arena.scene.load as unknown as Record<string, unknown>;
  Object.assign(load, { on: () => load, once: () => load, off: () => load, isLoading: () => true });
  const cues: [StatusCueKind, StatusCueElement][] = [];
  mountStatusFxView(arena.scene, view, () => false, (k, e) => cues.push([k, e]));
  const frames = (n: number, p1: Command = 0): void => {
    for (let i = 0; i < n; i++) {
      step(w, [i === 0 ? p1 : 0, 0]);
      arena.events.emit('postupdate', 0, 16);
    }
  };
  return { w, arena, cues, frames };
}

describe('status fx when a hero tags out with a status', () => {
  it('does not show or sound the status ending on the partner who tagged in', () => {
    const t = setup();
    t.frames(1);
    freeze(t.w, 0);
    t.frames(30);
    expect(statusFxState(t.arena.scene)?.loops.map((l) => l.id)).toEqual([0]);
    t.cues.length = 0;
    t.frames(2, Cmd.swap1);
    expect(statusFxState(t.arena.scene)?.loops).toEqual([]);
    expect(statusFxState(t.arena.scene)?.fades).toEqual([]);
    expect(statusFxState(t.arena.scene)?.rings).toEqual([]);
    expect(t.cues).toEqual([]);
    // Nothing at all is drawn: no shrinking feet ring and no lifting embers where the partner now stands.
    expect(t.arena.made.flatMap((o) => (o as unknown as { calls?: string[] }).calls ?? []).filter((c) => c !== 'setBlendMode')).toEqual([]);
  });
});
