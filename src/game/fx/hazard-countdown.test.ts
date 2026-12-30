import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import {
  ARCADE_WORLD_BASE, ArcadeW, DEFAULT_SIM_FLAGS, RoundPhase, SimEventKind, characterId, createMatch, createRenderView, step, type SimWorld,
} from '@core/index';
import { hazardState, mountHazardView } from './hazard-view';

/** The warning countdown drawn by the real view over the real sim: it must start empty and fill with that hazard's own warning time. */
const [FIRE, EARTH] = [1, 3] as const;
type Call = readonly [string, readonly number[]];

function recorder(log: Call[]): unknown {
  const g: unknown = new Proxy({}, { get: (_o, p) => (...args: number[]) => { if (p === 'clear') log.length = 0; else log.push([String(p), args]); return g; } });
  return g;
}

function match(kind: number) {
  const world: SimWorld = createMatch({
    simVersion: 54, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId('pax'), xp: 1 }], p2: [{ character: characterId('pax'), xp: 1 }],
  });
  const s = world.state;
  const set = (f: number, v: number): void => { s.arcade[ARCADE_WORLD_BASE + f] = v; };
  for (const [f, v] of [[ArcadeW.round, 1], [ArcadeW.phase, RoundPhase.fight], [ArcadeW.phaseUntil, 0], [ArcadeW.stage, kind], [ArcadeW.patchCount, 0]] as const) set(f, v);
  const view = createRenderView(world);
  const gLog: Call[] = [];
  const handlers: (() => void)[] = [];
  const events = { on: (_e: string, f: () => void) => { handlers.push(f); return events; }, once: () => events, off: () => events };
  const text: unknown = new Proxy({}, { get: (_o, p) => (p === 'width' || p === 'displayWidth' ? 120 : p === 'height' || p === 'displayHeight' ? 36 : () => text) });
  let made = 0;
  const arena = {
    events, cameras: { main: { shake: () => undefined, zoom: 1, worldView: { x: 0, y: 0, width: 1920, height: 720 } } }, scale: { width: 1280, height: 720 },
    add: { graphics: () => recorder(made++ === 0 ? gLog : []), text: () => text },
    registry: { get: () => undefined, set: () => undefined },
  } as unknown as Phaser.Scene;
  const mount = (): void => { mountHazardView(arena, view, () => true, () => undefined); };
  const frame = () => {
    const out = step(world, [0, 0]);
    for (const f of handlers) f();
    return out;
  };
  const toWarn = (): void => {
    for (let i = 0; i < 3000; i++) if (frame().some((e) => e.kind === SimEventKind.hazardWarn)) return;
    throw new Error('no hazard warning');
  };
  /** The lava countdown's filled share of its track (the 8 px bar), 0..1. */
  const fireShare = (): number => {
    const h = view.arcade()?.hazard[4] ?? 0;
    const bar = gLog.find((c) => c[0] === 'fillRect' && c[1][2] === 8);
    return (bar?.[1][3] ?? Number.NaN) / (h - 20);
  };
  return { set, mount, frame, toWarn, fireShare, marker: () => hazardState(arena)?.[0], warnLeft: () => view.arcade()?.hazard[6] ?? 0 };
}

describe('the hazard countdown follows its own warning', () => {
  it('a lava warning after a cut-off rockfall warning starts empty', () => {
    const m = match(EARTH);
    m.mount();
    m.toWarn();
    for (let i = 0; i < 20; i++) m.frame();
    m.set(ArcadeW.stage, FIRE); // a cast Weather turns the arena: the sim drops the rockfall
    m.frame();
    expect(m.marker()).toBeUndefined();
    m.toWarn();
    expect(m.marker()?.kind).toBe(FIRE);
    expect(m.fireShare()).toBeLessThan(0.05);
  });

  it('a view that first draws halfway through a warning shows it half gone', () => {
    const m = match(FIRE);
    m.toWarn();
    for (let i = 0; i < 23; i++) m.frame();
    m.mount();
    m.frame();
    expect(m.warnLeft()).toBe(25);
    expect(m.fireShare()).toBeCloseTo(0.5, 1);
  });
});
