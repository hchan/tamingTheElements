import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import {
  Cmd, DEFAULT_SIM_FLAGS, ROUND_INTRO_TICKS, SIM_VERSION, SimEventKind, characterId, createMatch, createRenderView, step,
  type MatchSetup, type SimEvent,
} from '@core/index';
import { ArcadeHudModel } from '../hud/arcade-hud';
import { EventFx } from './event-fx';
import type { FxSink } from './fx-sink';
import { createPhaserFxSink } from './phaser-fx-sink';

/**
 * Two fighters who trade blows stand within reach of each other, so their numbers start close together. Each number
 * belongs to the fighter who was hit: it must not add the other fighter's damage into its total.
 */

/** A scene stub whose text objects keep the label and visibility they were given. */
function fakeScene(): { scene: Phaser.Scene; texts: { text: string; visible: boolean }[] } {
  const texts: { text: string; visible: boolean }[] = [];
  const obj = (): unknown => {
    const t: Record<string, unknown> = { text: '', visible: true, x: 0, y: 0, alpha: 1, width: 60, height: 40, displayWidth: 60, displayHeight: 40, originX: 0.5, originY: 0.5 };
    const chain: unknown = new Proxy(t, {
      get: (o, k: string) =>
        k in o
          ? o[k]
          : (...a: unknown[]) => {
              if (k === 'setText') o['text'] = String(a[0]);
              if (k === 'setVisible') o['visible'] = a[0];
              return chain;
            },
    });
    texts.push(t as { text: string; visible: boolean });
    return chain;
  };
  const scene = {
    add: { text: obj, rectangle: obj },
    events: { on: () => undefined, once: () => undefined, off: () => undefined },
    scale: { width: 1280, height: 720 },
    cameras: { main: { zoom: 1, scrollX: 0, scrollY: 0, width: 1280, height: 720 } },
    registry: { get: () => undefined, set: () => undefined, remove: () => undefined },
  } as unknown as Phaser.Scene;
  return { scene, texts };
}

/** Two Sindarosas in reach who press attack on the same ticks, until the first tick on which each is hit. */
function trade() {
  const setup: MatchSetup = {
    simVersion: SIM_VERSION, seed: 7, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('sindarosa'), xp: 1 }],
    p2: [{ character: characterId('sindarosa'), xp: 1 }],
  };
  const world = createMatch(setup);
  for (let t = 0; t <= ROUND_INTRO_TICKS; t++) step(world, [0, 0]);
  const s = world.state;
  s.x[0] = 500; s.y[0] = 300; s.x[1] = 540; s.y[1] = 300;
  s.hp[0] = s.hp[1] = 10_000;
  const view = createRenderView(world);
  for (let t = 0; t < 100; t++) {
    const events: readonly SimEvent[] = step(world, [Cmd.primary, Cmd.primary]);
    const hits = events.filter((e) => e.kind === SimEventKind.hitConfirmed);
    if (hits.length === 2) return { world, view, events, hits };
  }
  throw new Error('no trade');
}

/** The real EventFx and the real sink's number calls, on the positions the Arena reads from the sim. */
function show(t: ReturnType<typeof trade>, reduced: boolean) {
  const { scene, texts } = fakeScene();
  const hud = new ArcadeHudModel();
  const at = (id: number) => {
    let p: { x: number; y: number; h: number } | undefined;
    t.view.forEachCharacter((c) => { if (c.id === id) p = { x: c.x + c.w / 2, y: c.y + c.h / 2, h: c.h }; });
    return p;
  };
  const real = createPhaserFxSink(scene, () => undefined, at, () => false, () => 0, (x, y, amount, scaled, counter, owner) => { hud.spawn(x, y, amount, scaled, counter, owner); });
  const numbersOnly = new Proxy({} as FxSink, {
    get: (_o, k: string) => (k === 'number' || k === 'pop' || k === 'superHit' ? real[k]?.bind(real) : () => undefined),
  });
  new EventFx(numbersOnly, { reducedMotion: () => reduced, arcade: true, maxLifeOf: (id) => t.world.state.maxHp[id] }).consume(t.events);
  return { texts: texts.filter((x) => x.visible && x.text !== '').map((x) => x.text), grey: hud.numbers.filter((n) => n.live).map((n) => n.amount) };
}

const dealt = (t: ReturnType<typeof trade>) => t.hits.map((e) => e['amount'] ?? 0);

describe('damage numbers of two fighters who trade blows', () => {
  it('shows one white number for each fighter, not one total', () => {
    const t = trade();
    expect(show(t, false).texts).toEqual(dealt(t).map((a) => String(Math.round(a))));
  });

  it('keeps the grey numbers of two fighters apart when one is over the other', () => {
    // Grounded bodies are 80 px apart, past the grey merge reach; a jump-in puts them closer, so the two spots are given here.
    const hud = new ArcadeHudModel();
    hud.spawn(500, 300, 12, false, false, 0);
    hud.spawn(540, 290, 30, false, false, 1);
    hud.spawn(505, 300, 5, false, false, 0);
    expect(hud.numbers.filter((n) => n.live).map((n) => n.amount)).toEqual([17, 30]);
  });

  it('shows one gold number for each fighter when the blows are super hits', () => {
    // The same real trade, shown at super strength: the sim cannot be driven into two supers landing on one tick.
    const real = trade();
    const t = { ...real, events: real.events.map((e) => ({ ...e, strength: 3 })) };
    expect(show(t, false).texts).toEqual(dealt(t).map((a) => String(Math.round(a))));
  });
});
