import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { CC_LINE_STRIDE, CcLineKind, MAX_CC_SEGS_TOTAL, type CcOut } from './cc-fx';
import { drawCrack, drawLines, drawRing, type CcLineState } from './cc-view-line-painters';

type Call = [string, ...number[]];

function fakeGfx(): { g: Phaser.GameObjects.Graphics; calls: Call[] } {
  const calls: Call[] = [];
  const g: Record<string, unknown> = {};
  g.lineStyle = (...a: number[]) => { calls.push(['lineStyle', ...a]); return g; };
  g.lineBetween = (...a: number[]) => { calls.push(['lineBetween', ...a]); return g; };
  g.strokeEllipse = (...a: number[]) => { calls.push(['strokeEllipse', ...a]); return g; };
  return { g: g as unknown as Phaser.GameObjects.Graphics, calls };
}

function state(lines: number[], over: Partial<CcLineState> = {}): CcLineState {
  const arr = new Float32Array(Math.max(lines.length, CC_LINE_STRIDE));
  arr.set(lines);
  const out = { lines: arr } as unknown as CcOut;
  return { out, box: { x: 100, y: 200, w: 80, h: 160 }, usedSegs: 0, nRing: 0, reducedNow: false, contrastNow: false, ...over };
}

const seg = (kind: number, a: number): number[] => {
  const o = new Array<number>(CC_LINE_STRIDE).fill(0);
  o[0] = 1; o[1] = 2; o[2] = 3; o[3] = 4; o[4] = a; o[5] = kind;
  return o;
};

describe('cc-view-line-painters', () => {
  it('draws a gyre segment with a glow stroke and counts it', () => {
    const s = state(seg(CcLineKind.gyre, 0.5));
    const body = fakeGfx();
    const add = fakeGfx();
    drawLines(s, body.g, add.g, 1);
    expect(s.usedSegs).toBe(1);
    expect(add.calls.filter((c) => c[0] === 'lineBetween')).toHaveLength(1);
    expect(body.calls.filter((c) => c[0] === 'lineBetween')).toHaveLength(1);
  });

  it('contrast mode moves the gyre glow to a dark under-stroke on the body', () => {
    const s = state(seg(CcLineKind.gyre, 0.5), { contrastNow: true });
    const body = fakeGfx();
    const add = fakeGfx();
    drawLines(s, body.g, add.g, 1);
    expect(add.calls).toHaveLength(0);
    expect(body.calls.filter((c) => c[0] === 'lineBetween')).toHaveLength(2);
  });

  it('skips faint segments and stops at the segment budget', () => {
    const faint = state(seg(CcLineKind.strand, 0.005));
    drawLines(faint, fakeGfx().g, fakeGfx().g, 1);
    expect(faint.usedSegs).toBe(0);
    const full = state(seg(CcLineKind.strand, 1), { usedSegs: MAX_CC_SEGS_TOTAL });
    const body = fakeGfx();
    drawLines(full, body.g, fakeGfx().g, 1);
    expect(body.calls).toHaveLength(0);
  });

  it('strand draws two strokes on the body only', () => {
    const s = state(seg(CcLineKind.strand, 1));
    const body = fakeGfx();
    const add = fakeGfx();
    drawLines(s, body.g, add.g, 1);
    expect(body.calls.filter((c) => c[0] === 'lineBetween')).toHaveLength(2);
    expect(add.calls).toHaveLength(0);
  });

  it('crack draws six rays of two segments and adds two segs per ray', () => {
    const s = state([]);
    const body = fakeGfx();
    const add = fakeGfx();
    drawCrack(s, body.g, add.g, 0.2, 7);
    expect(s.usedSegs).toBe(12);
    expect(body.calls.filter((c) => c[0] === 'lineBetween')).toHaveLength(24);
    expect(add.calls.filter((c) => c[0] === 'lineBetween')).toHaveLength(6);
  });

  it('ring strokes ellipses and counts, but draws nothing once faded', () => {
    const s = state([]);
    const body = fakeGfx();
    const add = fakeGfx();
    drawRing(s, body.g, add.g, 3);
    expect(s.nRing).toBe(1);
    expect(body.calls.filter((c) => c[0] === 'strokeEllipse')).toHaveLength(1);
    expect(add.calls.filter((c) => c[0] === 'strokeEllipse')).toHaveLength(1);
    const late = state([]);
    drawRing(late, fakeGfx().g, fakeGfx().g, 14);
    expect(late.nRing).toBe(0);
  });
});
