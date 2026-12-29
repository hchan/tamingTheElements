import {
  ARCADE_E, ARCADE_WORLD_BASE, ArcadeE, ArcadeW, characterId, Cmd, createMatch, createRenderView, DEFAULT_SIM_FLAGS, RoundPhase, ROUND_TIMER_TICKS,
  SIM_VERSION, SimEventKind, step, type Command, type SimEvent, type SimFlags,
} from '@core/index';
import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { BREAK_LIFE_TICKS, breakIds, chevronMarks, shardMarks, streakMarks, type Mark } from './run-cue';
import { createRunCue } from './run-cue-view';

const BOX = { x: 100, y: 100, w: 80, h: 120 };
const xs = (marks: readonly Mark[]): number[] => marks.flatMap((m) => [m.x0, m.x1, m.x2]);
const radius = (marks: readonly Mark[]): number => Math.max(...marks.map((m) => Math.hypot(m.x2 - 140, m.y2 - 160)));
const ev = (kind: number, sourceId: number, payload: Record<string, number> = {}): SimEvent => ({ tick: 1, seq: 0, kind: kind as SimEvent['kind'], sourceId, ...payload });

describe('Run cue shapes', () => {
  it('trails the streak behind the way the hero moves, and reshapes it by phase', () => {
    expect(Math.max(...xs(streakMarks(BOX, 1, 0, 0, false)))).toBeLessThan(140);
    expect(Math.min(...xs(streakMarks(BOX, -1, 0, 0, false)))).toBeGreaterThan(140);
    expect(streakMarks(BOX, 1, 0, 0, false)).not.toEqual(streakMarks(BOX, 1, 0, 1, false));
  });

  it('keeps the reduced-motion chevrons behind the hero, at its feet, in two shapes of two strokes', () => {
    const east = chevronMarks(BOX, false, false);
    expect(east).toHaveLength(8);
    expect(Math.max(...xs(east))).toBeLessThan(140);
    expect(Math.min(...xs(chevronMarks(BOX, true, false)))).toBeGreaterThan(140);
    expect(Math.min(...east.map((m) => m.y0))).toBeGreaterThan(BOX.y + BOX.h / 2);
  });

  it('bursts the shards outwards and fades them; with reduced motion they only fade', () => {
    expect(radius(shardMarks(140, 160, 60, 8, false, false))).toBeGreaterThan(radius(shardMarks(140, 160, 60, 0, false, false)));
    expect(radius(shardMarks(140, 160, 60, 8, true, false))).toBe(radius(shardMarks(140, 160, 60, 0, true, false)));
    expect(shardMarks(140, 160, 60, 20, false, false)[0]?.alpha).toBeLessThan(1);
    expect(shardMarks(140, 160, 60, BREAK_LIFE_TICKS, false, false)).toEqual([]);
  });

  it('paints white under high contrast', () => {
    const all = [...streakMarks(BOX, 1, 0, 0, true), ...chevronMarks(BOX, false, true), ...shardMarks(140, 160, 60, 0, false, true)];
    expect(new Set(all.map((m) => m.color))).toEqual(new Set([0xffffff]));
  });

  it('reads a break from the mark on the run start, whatever else the batch holds', () => {
    const started = ev(SimEventKind.runStarted, 0, { broke: 1 });
    expect(breakIds([started])).toEqual([0]);
    expect(breakIds([ev(SimEventKind.runStarted, 0, { broke: 0 })])).toEqual([]);
    // A rollback hands the break and the stun's end on the next tick over together.
    expect(breakIds([started, { ...ev(SimEventKind.recovered, 0, { id: 0 }), tick: 2 }])).toEqual([0]);
  });
});

/** A real match, the cue fed by its events and view, and a Graphics that only counts fills. */
function cue(flags: Partial<SimFlags>) {
  const world = createMatch({
    simVersion: SIM_VERSION, seed: 9, chapter: 1, difficulty: 1, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true, ...flags },
    p1: [{ character: characterId('fiara'), xp: 1 }],
    p2: [{ character: characterId('brazgor'), xp: 1 }],
  });
  const a = world.state.arcade;
  a[ARCADE_WORLD_BASE + ArcadeW.round] = 1;
  a[ARCADE_WORLD_BASE + ArcadeW.phase] = RoundPhase.fight;
  a[ARCADE_WORLD_BASE + ArcadeW.phaseUntil] = 0;
  a[ARCADE_WORLD_BASE + ArcadeW.roundTimer] = ROUND_TIMER_TICKS;
  const view = createRenderView(world);
  for (let i = 0; i < 5; i++) step(world, [0, 0]);
  world.state.x[0] = 700; world.state.x[1] = 800;
  world.state.y[0] = 300; world.state.y[1] = 300;
  const image = { x: 600, y: 200, displayWidth: 80, displayHeight: 120, visible: true, frame: { width: 0, height: 0 }, flipX: false } as unknown as Phaser.GameObjects.Image;
  const run = createRunCue(view, { peek: () => ({ image }) });
  let fills = 0;
  const layer = { lineStyle: () => undefined, strokeTriangle: () => undefined, fillStyle: () => undefined, fillTriangle: () => { fills++; } } as unknown as Phaser.GameObjects.Graphics;
  /** One sim tick, the event feed and a frame; returns what broke, the sim events and the triangles drawn under and over. */
  const tick = (p1: Command, p2: Command, reducedMotion = false): { broke: readonly number[]; events: readonly SimEvent[]; drawn: number } => {
    const events = step(world, [p1, p2]);
    const broke = run.consume(events);
    fills = 0;
    run.draw(layer, layer, view.tick, reducedMotion, false);
    return { broke, events, drawn: fills };
  };
  return { world, tick, run };
}

/** Both fighters hammer each other while P1 taps Run: stuns, runs, natural recoveries and (flag on) breaks. */
function brawl(flags: Partial<SimFlags>): { broke: number; simBroke: number; runs: number; drawn: number } {
  const { world, tick } = cue(flags);
  const s = world.state;
  const out = { broke: 0, simBroke: 0, runs: 0, drawn: 0 };
  for (let i = 0; i < 2500; i++) {
    s.hp[0] = s.maxHp[0] ?? 0;
    s.hp[1] = s.maxHp[1] ?? 0;
    const gap = (s.x[1] ?? 0) - (s.x[0] ?? 0);
    const walk = gap > 110 ? Cmd.left : gap < -110 ? Cmd.right : 0;
    const stunUntil = s.arcade[ARCADE_E * 0 + ArcadeE.stunUntil] ?? 0;
    const before = createRenderView(world).arcade()?.stunned(0) === true;
    const t = tick(i % 9 === 0 ? Cmd.run : 0, walk | (i % 6 === 0 ? Cmd.primary : 0));
    const started = t.events.some((e) => e.kind === SimEventKind.runStarted && e.sourceId === 0);
    if (started) out.runs++;
    // The sim's own tell: the run started and cut short a stun that still had time on it.
    if (started && before && (s.arcade[ArcadeE.stunUntil] ?? 0) < stunUntil) out.simBroke++;
    out.broke += t.broke.length;
    out.drawn += t.drawn;
  }
  return out;
}

describe('Run cues over a stepped match', () => {
  it('flags the break on exactly the ticks the sim broke a stun', () => {
    const r = brawl({ experimentalRunStunBreak: true });
    expect(r.simBroke).toBeGreaterThan(0);
    expect(r.broke).toBe(r.simBroke);
    expect(r.drawn).toBeGreaterThan(0);
  });

  it('draws nothing at all with both flags off', () => {
    const r = brawl({ experimentalRunStunBreak: false, experimentalRunBoost: false });
    expect(r.runs).toBeGreaterThan(0);
    expect(r).toMatchObject({ broke: 0, drawn: 0 });
  });

  it('keeps the trail when a rollback takes back an end it had predicted, and needs no start event', () => {
    const { world, run } = cue({ experimentalRunBoost: true });
    let fills = 0;
    const layer = { lineStyle: () => undefined, strokeTriangle: () => undefined, fillStyle: () => undefined, fillTriangle: () => { fills++; } } as unknown as Phaser.GameObjects.Graphics;
    step(world, [Cmd.run, 0]);
    run.consume([ev(SimEventKind.runEnded, 0, { reason: 1 })]);
    run.draw(layer, layer, 0, true, false);
    expect(fills).toBeGreaterThan(0);
  });

  it.each([false, true])('draws the boosted run (reduced motion %s) only while it runs', (reducedMotion) => {
    const { tick } = cue({ experimentalRunBoost: true });
    expect(tick(0, 0, reducedMotion).drawn).toBe(0);
    let drawn = tick(Cmd.run, 0, reducedMotion).drawn;
    for (let i = 0; i < 20; i++) drawn += tick(0, 0, reducedMotion).drawn;
    expect(drawn).toBeGreaterThan(0);
    for (let i = 0; i < 200; i++) tick(0, 0, reducedMotion);
    expect(tick(0, 0, reducedMotion).drawn).toBe(0);
  });
});
