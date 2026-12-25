import type Phaser from 'phaser';
import { describe, expect, it, vi } from 'vitest';
import { METER_BAR, METER_BARS } from '@core/index';
import type { ArcadeHudModel } from './arcade-hud';
import { newHudFlags, type HudFlags } from './hud-ctx';
import { benchPortraitRect } from './hud-math';
import { HudLifeRow } from './hud-life-row';

vi.mock('phaser', () => ({ default: {} }));

interface FakeText {
  text: string;
  height: number;
  color: string;
}

/** A text whose setters chain and record what the label code reads back. */
function fakeText(): FakeText {
  const o: FakeText = { text: '', height: 16, color: '' };
  const p: FakeText = new Proxy(o, {
    get(t, key: string) {
      if (key in t) return t[key as keyof FakeText];
      if (key === 'setText') return (s: string) => { o.text = s; return p; };
      if (key === 'setColor') return (c: string) => { o.color = c; return p; };
      return () => p;
    },
  });
  return p;
}

interface Rec {
  fills: number[];
  lines: number[];
}

/** Graphics stub: records the alpha of every fillStyle and lineStyle call, chains the draw calls. */
function fakeGfx(): { gfx: Phaser.GameObjects.Graphics; rec: Rec } {
  const rec: Rec = { fills: [], lines: [] };
  const g: Record<string, unknown> = {};
  g.fillStyle = (_c: number, a: number) => { rec.fills.push(a); return g; };
  g.lineStyle = (_w: number, _c: number, a: number) => { rec.lines.push(a); return g; };
  for (const n of ['fillRect', 'strokeRect', 'lineBetween']) g[n] = () => g;
  return { gfx: g as unknown as Phaser.GameObjects.Graphics, rec };
}

const FULL_VALUE = METER_BARS * METER_BAR;

const modelOf = (value: number, full: number): ArcadeHudModel =>
  ({ meters: [{ value, full }, { value: 0, full: 0 }] }) as unknown as ArcadeHudModel;

function setup(reduceMotion: boolean, model: ArcadeHudModel): { row: HudLifeRow; clock: { now: number } } {
  const clock = { now: 0 };
  const scene = {
    time: clock,
    scale: { width: 1280, height: 720, displaySize: { width: 1280, height: 720 } },
    add: { text: () => fakeText() },
  } as unknown as Phaser.Scene;
  const flags: HudFlags = { ...newHudFlags(), reduceMotion, arcade: true };
  return { row: new HudLifeRow(scene, flags, () => model), clock };
}

/** Draws team 0's full meter at the given scene clock and full-time; returns the recorded alphas. */
function drawFull(reduceMotion: boolean, nowMs: number, fullMs: number): Rec {
  const model = modelOf(FULL_VALUE, fullMs);
  const { row, clock } = setup(reduceMotion, model);
  clock.now = nowMs;
  const { gfx, rec } = fakeGfx();
  row.drawMeter(gfx, model, 0);
  return rec;
}

describe('HudLifeRow full meter motion', () => {
  it('is steady under reduced motion: same alphas at two clock and full-time values', () => {
    const a = drawFull(true, 100, 100);
    const b = drawFull(true, 300, 700);
    expect(b).toEqual(a);
    expect(a.fills).toContain(1);
    expect(a.fills).not.toContain(0.35);
  });

  it('pulses without reduced motion: fill alpha and glow alpha differ between two times', () => {
    const a = drawFull(false, 100, 100);
    const b = drawFull(false, 300, 700);
    expect(b.fills).not.toEqual(a.fills);
    expect(b.lines).not.toEqual(a.lines);
  });

  it('labels the full meter in words and gold', () => {
    const model = modelOf(FULL_VALUE, 1);
    const { row } = setup(false, model);
    row.drawMeter(fakeGfx().gfx, model, 0);
    const t = row.meterTexts[0] as unknown as FakeText;
    expect(t.text).toBe('SUPER READY');
    expect(t.color).toBe('#ffe28a');
  });

  it('tells only the marked side to hold', () => {
    const model = { meters: [{ value: FULL_VALUE, full: 1, hold: true }, { value: FULL_VALUE, full: 1 }] } as unknown as ArcadeHudModel;
    const { row } = setup(false, model);
    row.drawMeter(fakeGfx().gfx, model, 0);
    row.drawMeter(fakeGfx().gfx, model, 1);
    expect(row.meterTexts.map((t) => (t as unknown as FakeText).text)).toEqual(['HOLD SUPER', 'SUPER READY']);
  });

  it('shows the plain percent label and no gold when not full', () => {
    const model = modelOf(0, 0);
    const { row } = setup(false, model);
    row.drawMeter(fakeGfx().gfx, model, 0);
    const t = row.meterTexts[0] as unknown as FakeText;
    expect(t.text).toBe('SUPER 0%');
    expect(t.color).toBe('#e0d8c6');
  });
});

describe('HudLifeRow story labels', () => {
  it('wraps the words short of the bench picture on each side', () => {
    const made: { x: number; width: number }[] = [];
    const scene = {
      time: { now: 0 },
      scale: { width: 1280, height: 720, displaySize: { width: 1280, height: 720 } },
      add: {
        text: (x: number, _y: number, _s: string, style: { wordWrap?: { width: number } }) => {
          made.push({ x, width: style.wordWrap?.width ?? Infinity });
          return fakeText();
        },
      },
    } as unknown as Phaser.Scene;
    new HudLifeRow(scene, newHudFlags(), () => undefined).createLabels(false);
    expect(made).toHaveLength(2);
    made.forEach((t, team) => {
      expect(t.x + t.width, `side ${String(team)}`).toBeLessThanOrEqual(benchPortraitRect(team, 0).x);
    });
  });
});
