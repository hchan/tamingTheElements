import { describe, expect, it } from 'vitest';
import { CC_GYRE_COLOR, CC_LOOKS, CcLineKind, MAX_CC_SEGS_TOTAL } from './cc-fx';
import { mute } from './grim-fx';
import { CC_DEPTH, drawCrack, drawLines, drawPuff, drawRing, GRIT_COLOR, PUFF_COLOR } from './cc-view-painters';
import { makePaint, putLine, recGraphics, type Rec } from './cc-view-painters-testkit';

describe('drawLines', () => {
  it('draws a gyre as an additive glow plus a solid core, scaled by alpha', () => {
    const { s } = makePaint();
    const g = recGraphics();
    const add = recGraphics();
    putLine(s, 0, [1, 2, 3, 4, 0.5, CcLineKind.gyre]);
    drawLines(s, g.g, add.g, 1);
    expect(add.calls).toEqual([{ fn: 'lineBetween', args: [1, 2, 3, 4] }]);
    expect(add.style[0]).toEqual({ w: 11, color: CC_GYRE_COLOR, a: 0.5 * 0.28 });
    expect(g.calls).toEqual([{ fn: 'lineBetween', args: [1, 2, 3, 4] }]);
    expect(g.style[0]).toEqual({ w: 3, color: CC_GYRE_COLOR, a: 0.6 });
    expect(s.usedSegs).toBe(1);
  });

  it('high contrast swaps the glow for a black underlay and clamps the core alpha at 0.95', () => {
    const { s } = makePaint();
    s.contrastNow = true;
    const g = recGraphics();
    const add = recGraphics();
    putLine(s, 0, [0, 0, 5, 5, 0.9, CcLineKind.gyre]);
    drawLines(s, g.g, add.g, 1);
    expect(add.calls).toHaveLength(0);
    expect(g.style).toEqual([{ w: 5, color: 0, a: 0.5 * Math.fround(0.9) }, { w: 3, color: CC_GYRE_COLOR, a: 0.95 }]);
  });

  it('strands get a dark underlay (6 px) under a 3 px muted core; scuffs one 2.5 px stroke', () => {
    const { s } = makePaint();
    const g = recGraphics();
    const add = recGraphics();
    putLine(s, 0, [0, 0, 1, 1, 1, CcLineKind.strand]);
    putLine(s, 1, [0, 0, 2, 2, 1, CcLineKind.scuff]);
    drawLines(s, g.g, add.g, 2);
    expect(g.style).toEqual([
      { w: 6, color: 0x1c1a14, a: 0.6 },
      { w: 3, color: mute(0x8a8060), a: 1 },
      { w: 2.5, color: mute(0xb0a48a), a: 1 },
    ]);
    expect(add.calls).toHaveLength(0);
    s.contrastNow = true;
    const g2 = recGraphics();
    putLine(s, 0, [0, 0, 2, 2, 1, CcLineKind.scuff]);
    drawLines(s, g2.g, add.g, 1);
    expect(g2.style).toEqual([{ w: 4, color: 0, a: 0.45 }, { w: 2.5, color: mute(0xb0a48a), a: 1 }]);
  });

  it('skips near-invisible lines without counting them, and stops at the segment budget', () => {
    const { s } = makePaint();
    const g = recGraphics();
    putLine(s, 0, [0, 0, 1, 1, 0.01, CcLineKind.scuff]);
    putLine(s, 1, [0, 0, 1, 1, 0.5, CcLineKind.scuff]);
    drawLines(s, g.g, g.g, 2);
    expect(g.calls).toHaveLength(1);
    expect(s.usedSegs).toBe(1);
    s.usedSegs = MAX_CC_SEGS_TOTAL;
    drawLines(s, g.g, g.g, 2);
    expect(g.calls).toHaveLength(1);
  });
});

describe('drawCrack', () => {
  it('draws six rays of two jagged halves, each with underlay, core and glow, and charges 12 segments', () => {
    const { s } = makePaint();
    const g = recGraphics();
    const add = recGraphics();
    drawCrack(s, g.g, add.g, 0, 3);
    expect(g.calls).toHaveLength(6 * 4);
    expect(add.calls).toHaveLength(6);
    expect(s.usedSegs).toBe(12);
    // First ray starts at the body centre; alpha is 0.85 at u=0, underlay 0.7 of that.
    expect(g.calls[0]?.args.slice(0, 2)).toEqual([140, 280]);
    expect(g.style[0]).toEqual({ w: 4, color: 0x0c1014, a: 0.85 * 0.7 });
    expect(g.style[2]).toEqual({ w: 1.6, color: CC_LOOKS.locked.color, a: 0.85 });
    expect(add.style[0]).toEqual({ w: 7, color: CC_LOOKS.locked.color, a: 0.85 * 0.25 });
    // Ray 0 ends at centre + dir * len: len = 160 * 0.5 * 0.9 * (0.55 + 0.45 * 0) = 39.6.
    const end = add.calls[0]?.args as number[];
    expect(end[2]).toBeCloseTo(140 + 0.9 * 39.6, 6);
    expect(end[3]).toBeCloseTo(280 - 0.3 * 39.6, 6);
  });

  it('fades with u, grows to full length, and reduced motion skips the growth', () => {
    const { s } = makePaint();
    const a = recGraphics();
    drawCrack(s, a.g, a.g, 0.4, 0);
    expect(a.style[0]?.a).toBeCloseTo(0.85 * 0.6 * 0.7, 9);
    const start = recGraphics();
    drawCrack(s, start.g, recGraphics().g, 0, 0);
    const full = recGraphics();
    drawCrack(s, full.g, recGraphics().g, 1, 0);
    const reach = (r: Rec): number => Math.abs(((r.calls[1]?.args as number[])[2] ?? 0) - 140);
    expect(reach(full)).toBeGreaterThan(reach(start) * 1.5);
    expect(reach(full)).toBeCloseTo(0.9 * 160 * 0.5 * 0.9, 6); // ray 0 at full growth: dir.x * half height * length factor
    s.reducedNow = true;
    const red = recGraphics();
    drawCrack(s, red.g, recGraphics().g, 0, 0);
    expect(reach(red)).toBeCloseTo(reach(full), 6);
  });

  it('high contrast drops the glow, and a nearly spent budget draws no rays', () => {
    const { s } = makePaint();
    s.contrastNow = true;
    const g = recGraphics();
    const add = recGraphics();
    drawCrack(s, g.g, add.g, 0.5, 0);
    expect(add.calls).toHaveLength(0);
    s.usedSegs = MAX_CC_SEGS_TOTAL - 1;
    const g2 = recGraphics();
    drawCrack(s, g2.g, add.g, 0.5, 0);
    expect(g2.calls).toHaveLength(0);
  });
});

describe('drawRing', () => {
  it('strokes an elliptical ring at 55 % body height that grows and fades over 14 ticks', () => {
    const { s } = makePaint();
    const g = recGraphics();
    const add = recGraphics();
    drawRing(s, g.g, add.g, 0);
    expect(add.calls).toEqual([{ fn: 'strokeEllipse', args: [140, 288, 80 * 1.5 * 0.35, 160 * 0.7 * 0.35, 24] }]);
    expect(add.style[0]).toEqual({ w: 9, color: mute(0xc8d4d0), a: 0.3 });
    expect(g.style[0]).toEqual({ w: 2.5, color: mute(0xc8d4d0), a: 0.85 });
    expect(s.nRing).toBe(1);
    const late = recGraphics();
    drawRing(s, late.g, add.g, 7);
    expect(late.style[0]?.a).toBeCloseTo(0.85 * 0.5, 9);
    expect(late.calls[0]?.args[2]).toBeCloseTo(120 * (0.35 + 0.65 * 0.5), 9);
  });

  it('is skipped once faded; reduced motion fades within 6 ticks at a fixed size; contrast uses a black underlay', () => {
    const { s } = makePaint();
    const g = recGraphics();
    drawRing(s, g.g, g.g, 14);
    expect(g.calls).toHaveLength(0);
    expect(s.nRing).toBe(0);
    s.reducedNow = true;
    drawRing(s, g.g, g.g, 6);
    expect(g.calls).toHaveLength(0);
    drawRing(s, g.g, g.g, 3);
    expect(g.calls[0]?.args[2]).toBeCloseTo(120 * 0.6, 9);
    expect(g.style[1]?.a).toBeCloseTo(0.85 * 0.5, 9);
    s.contrastNow = true;
    const c = recGraphics();
    const add = recGraphics();
    drawRing(s, c.g, add.g, 3);
    expect(add.calls).toHaveLength(0);
    expect(c.style[0]).toEqual({ w: 5, color: 0, a: 0.25 });
  });
});

describe('drawPuff', () => {
  it('places a cloud of motes and flying grit on the play side of the wall and counts one puff', () => {
    const { s, arena } = makePaint();
    s.puffX[2] = 180;
    s.puffY[2] = 328;
    s.puffDir[2] = 1;
    drawPuff(s, 2, 0, 6.26);
    const motes = arena.imgs.filter((i) => i.frame === 'mote');
    const grit = arena.imgs.filter((i) => i.frame === 'chip');
    expect([motes.length, grit.length, arena.imgs.length]).toEqual([7, 3, 10]);
    for (const i of arena.imgs) expect(i).toMatchObject({ blend: 0, depth: 6.26, visible: true });
    for (const i of arena.imgs) expect(i.x).toBeLessThan(180);
    for (const m of motes) expect(m).toMatchObject({ tint: PUFF_COLOR, rot: 0 });
    for (const g of grit) expect(g.tint).toBe(GRIT_COLOR);
    expect(motes[0]?.y).toBeCloseTo(328 + 0.02 * 70, 9);
    expect(motes[0]?.alpha).toBeCloseTo(0.82, 9);
    expect(grit[0]?.alpha).toBeCloseTo(1, 9);
    expect(s.usedParts).toBe(10);
    expect(s.nPuff).toBe(1);
  });

  it('rises and grows with age, reduced motion holds still, and a faded puff draws nothing', () => {
    const { s, arena } = makePaint();
    s.puffY[0] = 300;
    s.puffDir[0] = 1;
    drawPuff(s, 0, 7, CC_DEPTH);
    expect(arena.imgs[0]?.y).toBeCloseTo(300 + 0.02 * 87 - 0.5 * 12, 9);
    expect(arena.imgs[0]?.sx).toBeCloseTo((87 * 0.82) / 32, 9);
    s.reducedNow = true;
    drawPuff(s, 0, 2, CC_DEPTH);
    expect(arena.imgs[10]?.y).toBeCloseTo(300 + 0.02 * 84, 9);
    const n = s.usedParts;
    drawPuff(s, 0, 14, CC_DEPTH);
    expect(s.usedParts).toBe(n);
    expect(s.nPuff).toBe(2);
  });
});
