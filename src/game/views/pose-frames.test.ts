import { describe, expect, it } from 'vitest';
import type { RenderArcade, RenderCharacter } from '@core/index';
import type { SheetFrame } from '../assets/sheet-frames';
import { PoseClock } from './pose-layer-types';
import { PoseSlots } from './pose-slots';
import { backingNow, sheetFrame, type FrameCtx } from './pose-frames';
import { GUARD_ROW_MS } from './pose-layer-consts';
import { POSE_MS, STRIDE_PX } from './pose-math';

interface Call { readonly sprite: string; readonly action: string; readonly face: number; readonly ms: number }

/** Fake sheet book: every request returns a frame that records what was asked (`walkBack` can be absent). */
function mkCtx(opts: { walkBack?: boolean } = {}): { x: FrameCtx; calls: Call[] } {
  const calls: Call[] = [];
  const book = {
    frame: (sprite: string, action: string, face: number, ms: number): SheetFrame | undefined => {
      calls.push({ sprite, action, face, ms });
      if (action === 'walkBack' && opts.walkBack === false) return undefined;
      return { tag: `${action}@${String(ms)}` } as unknown as SheetFrame;
    },
  };
  const x = { s: new PoseSlots(), clk: new PoseClock(), book, scene: {}, victoryTeam: -1, victoryAt: 0 } as unknown as FrameCtx;
  return { x, calls };
}

const ch = (over: Partial<RenderCharacter> = {}): RenderCharacter => ({ id: 3, team: 0, sprite: 'nobody', x: 100, px: 100, ...over }) as unknown as RenderCharacter;
const tagOf = (f: SheetFrame | undefined): string | undefined => (f as unknown as { tag: string } | undefined)?.tag;

describe('sheetFrame', () => {
  it('idle: row time is the animation clock plus 370 ms per slot', () => {
    const { x, calls } = mkCtx();
    x.clk.animMs = 1000;
    expect(tagOf(sheetFrame(x, ch(), 2, 0, false))).toBe('idle@1740');
    expect(calls).toEqual([{ sprite: 'nobody', action: 'idle', face: 0, ms: 1740 }]);
  });

  it('a running event pose maps its kind to the action and uses its age', () => {
    const { x } = mkCtx();
    x.clk.animMs = 500;
    x.s.kind[1] = 2; // hurt
    x.s.kindAt[1] = 300;
    expect(tagOf(sheetFrame(x, ch(), 1, 4, false))).toBe('hurt@200');
  });

  it('an event pose ends at POSE_MS and falls through to idle', () => {
    const { x } = mkCtx();
    x.s.kind[1] = 2;
    x.clk.animMs = POSE_MS[2] ?? 0; // age == duration: over
    expect(tagOf(sheetFrame(x, ch(), 1, 0, false))).toBe('idle@670');
    x.clk.animMs = (POSE_MS[2] ?? 0) - 1;
    expect(tagOf(sheetFrame(x, ch(), 1, 0, false))).toBe('hurt@299');
  });

  it('victory beats guard and walk, timed from victoryAt; only the winning team', () => {
    const { x } = mkCtx();
    x.clk.animMs = 1000;
    x.victoryTeam = 0;
    x.victoryAt = 400;
    x.s.guard[0] = 1;
    expect(tagOf(sheetFrame(x, ch({ team: 0 }), 0, 0, true))).toBe('victory@600');
    expect(tagOf(sheetFrame(x, ch({ team: 1 }), 0, 0, false))).toBe('guard@' + String(GUARD_ROW_MS));
  });

  it('guard uses g * GUARD_ROW_MS and needs g above 0.05', () => {
    const { x } = mkCtx();
    x.s.guard[0] = 0.5;
    expect(tagOf(sheetFrame(x, ch(), 0, 0, false))).toBe('guard@70');
    x.s.guard[0] = 0.055;
    expect(tagOf(sheetFrame(x, ch(), 0, 0, false))).toBe('guard@7.7');
    x.s.guard[0] = 0.05;
    expect(tagOf(sheetFrame(x, ch(), 0, 0, false))).toBe('idle@0');
  });

  it('walk: forward row by distance walked, clears bakedBack', () => {
    const { x } = mkCtx();
    x.s.phase[0] = 60;
    x.s.bakedBack[0] = 1;
    // (60 / 30) * 125 ms
    expect(tagOf(sheetFrame(x, ch(), 0, 0, true))).toBe('walk@250');
    expect(x.s.bakedBack[0]).toBe(0);
    expect(STRIDE_PX).toBe(30);
  });

  it('walk backing away: baked walkBack row at the gait stride, bakedBack set', () => {
    const { x, calls } = mkCtx();
    x.s.phase[0] = 60;
    x.s.back[0] = 1;
    expect(tagOf(sheetFrame(x, ch({ sprite: 'pax' }), 0, 0, true))).toBe('walkBack@' + String((60 / 24) * 125));
    expect(x.s.bakedBack[0]).toBe(1);
    expect(calls).toHaveLength(1);
  });

  it('walk backing away without a baked row: reversed walk row, bakedBack 0', () => {
    const { x } = mkCtx({ walkBack: false });
    x.s.phase[0] = 60;
    x.s.back[0] = 1;
    x.s.bakedBack[0] = 1;
    // reverse cycle at stride 30: (3 - (floor(60/30) % 4)) * 125 + 62.5
    expect(tagOf(sheetFrame(x, ch(), 0, 0, true))).toBe('walk@187.5');
    expect(x.s.bakedBack[0]).toBe(0);
  });

  it('back eased amount must exceed 0.5 to count as backing', () => {
    const { x } = mkCtx();
    x.s.phase[0] = 60;
    x.s.back[0] = 0.5;
    expect(tagOf(sheetFrame(x, ch(), 0, 0, true))).toBe('walk@250');
  });
});

/** Fake arcade view: foe id per team plus the status sets. */
function mkAr(over: { foe?: number; stunned?: boolean; guarding?: boolean; rooted?: boolean } = {}): RenderArcade {
  return {
    active: (t: number) => (t === 1 ? (over.foe ?? 8) : 3),
    stunned: () => over.stunned ?? false,
    guarding: () => over.guarding ?? false,
    rooted: () => over.rooted ?? false,
  } as unknown as RenderArcade;
}

describe('backingNow', () => {
  // Character at x 90 stepping west from px 100; foe east at 200: a step away, face 0 (east) points at the foe.
  const c = (): RenderCharacter => ch({ x: 90, px: 100 });
  const setup = (): FrameCtx => {
    const { x } = mkCtx();
    x.s.simX[8] = 200;
    return x;
  };

  it('true while stepping away facing the foe, and records the foe side', () => {
    const x = setup();
    x.s.backSide[2] = 0;
    expect(backingNow(x, c(), 2, mkAr(), 0)).toBe(true);
    expect(x.s.backSide[2]).toBe(1);
    x.s.simX[8] = 20;
    expect(backingNow(x, ch({ x: 110, px: 100 }), 2, mkAr(), 4)).toBe(true);
    expect(x.s.backSide[2]).toBe(-1);
  });

  it('false with no foe or the foe being itself', () => {
    const x = setup();
    expect(backingNow(x, c(), 2, mkAr({ foe: -1 }), 0)).toBe(false);
    expect(backingNow(x, c(), 2, mkAr({ foe: 3 }), 0)).toBe(false);
  });

  it('false when stepping toward the foe or not stepping', () => {
    const x = setup();
    expect(backingNow(x, ch({ x: 110, px: 100 }), 2, mkAr(), 0)).toBe(false);
    expect(backingNow(x, ch({ x: 100, px: 100 }), 2, mkAr(), 0)).toBe(false);
  });

  it('false when the facing is vertical or away from the foe', () => {
    const x = setup();
    expect(backingNow(x, c(), 2, mkAr(), 2)).toBe(false);
    expect(backingNow(x, c(), 2, mkAr(), 4)).toBe(false);
  });

  it('false while stunned, guarding, rooted or the round winner', () => {
    const x = setup();
    expect(backingNow(x, c(), 2, mkAr({ stunned: true }), 0)).toBe(false);
    expect(backingNow(x, c(), 2, mkAr({ guarding: true }), 0)).toBe(false);
    expect(backingNow(x, c(), 2, mkAr({ rooted: true }), 0)).toBe(false);
    x.victoryTeam = 0;
    expect(backingNow(x, c(), 2, mkAr(), 0)).toBe(false);
  });

  it('false during a live event pose, true once it has ended', () => {
    const x = setup();
    x.s.kind[2] = 1; // cast, 220 ms
    x.s.kindAt[2] = 0;
    x.clk.animMs = 219;
    expect(backingNow(x, c(), 2, mkAr(), 0)).toBe(false);
    x.clk.animMs = 220;
    expect(backingNow(x, c(), 2, mkAr(), 0)).toBe(true);
  });
});
