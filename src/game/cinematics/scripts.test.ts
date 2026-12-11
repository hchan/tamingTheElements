import { describe, expect, it } from 'vitest';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from '../boot/viewport';
import type { CinematicStep, Rect } from './runner';
import { INTRO_SCRIPT } from './scripts';
import { DISTURBANCE_SCRIPT } from './scripts/disturbance';
import { PRIA_SCRIPT } from './scripts/pria';

function centre(r: Rect): { x: number; y: number } {
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

describe('INTRO_SCRIPT shape', () => {
  it('ends with a waitKey so the last scene holds until a key', () => {
    expect(INTRO_SCRIPT.at(-1)).toEqual({ kind: 'waitKey' });
  });

  it('every tween targets a sprite declared earlier in the script', () => {
    const seen = new Set<string>();
    let tweens = 0;
    for (const step of INTRO_SCRIPT) {
      if (step.kind === 'sprite') seen.add(step.id);
      if (step.kind === 'tween') {
        tweens++;
        expect(seen.has(step.id), `tween ${step.id}`).toBe(true);
      }
    }
    expect(tweens).toBeGreaterThan(0);
  });

  it('headers and captions come from the story scripts, in order', () => {
    const headers = INTRO_SCRIPT.filter(
      (s): s is Extract<CinematicStep, { kind: 'header' }> => s.kind === 'header',
    );
    const captions = INTRO_SCRIPT.filter(
      (s): s is Extract<CinematicStep, { kind: 'caption' }> => s.kind === 'caption',
    );
    expect(headers.map((s) => s.text)).toEqual([PRIA_SCRIPT.title, DISTURBANCE_SCRIPT.title]);
    expect(captions.map((s) => s.text)).toEqual([
      PRIA_SCRIPT.caption.text,
      DISTURBANCE_SCRIPT.caption.text,
    ]);
  });

  it('sprite and tween rects are centred in the logical viewport', () => {
    const rects: Rect[] = [];
    for (const step of INTRO_SCRIPT) {
      if (step.kind === 'sprite') rects.push(step.rect);
      if (
        step.kind === 'tween' &&
        step.to.x !== undefined &&
        step.to.y !== undefined &&
        step.to.w !== undefined &&
        step.to.h !== undefined
      ) {
        rects.push({ x: step.to.x, y: step.to.y, w: step.to.w, h: step.to.h });
      }
    }
    expect(rects.length).toBeGreaterThan(2);
    for (const r of rects) {
      const c = centre(r);
      expect(c.x).toBeCloseTo(LOGICAL_WIDTH / 2, 6);
      expect(c.y).toBeCloseTo(LOGICAL_HEIGHT / 2, 6);
    }
  });
});
