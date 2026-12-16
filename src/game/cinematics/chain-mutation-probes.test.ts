import { describe, expect, it } from 'vitest';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from '../boot/viewport';
import { STORY_CHAIN, cineToSteps } from './chain';

const SHORT = Math.min(LOGICAL_WIDTH, LOGICAL_HEIGHT);
const rectOf = (size: number, dx = 0, dy = 0) => ({
  x: (LOGICAL_WIDTH - SHORT * size) / 2 + dx,
  y: (LOGICAL_HEIGHT - SHORT * size) / 2 + dy,
  w: SHORT * size,
  h: SHORT * size,
});

describe('cineToSteps mutation probes', () => {
  it('places avatars in the four corners: left/right by index parity, top/bottom by index half', () => {
    const s = STORY_CHAIN.find((x) => x.avatars);
    const av = s?.avatars;
    if (!s || !av) throw new Error('no avatar script');
    const steps = cineToSteps(s);
    av.elements.forEach((e, i) => {
      const dx = (i % 2 === 0 ? -1 : 1) * SHORT * 0.4;
      const dy = (i < 2 ? -1 : 1) * SHORT * 0.25;
      const sprite = steps.find((x) => x.kind === 'sprite' && x.id === `avatar-${e}`);
      expect(sprite).toMatchObject({ rect: rectOf(av.size, dx, dy) });
    });
    expect(av.elements.length).toBe(4);
  });

  it('draws the finale eyes at 0.4 and tweens them over 2500 ms', () => {
    const s = STORY_CHAIN.find((x) => x.finale);
    if (!s) throw new Error('no finale script');
    const steps = cineToSteps(s);
    expect(steps.find((x) => x.kind === 'sprite' && x.id === 'eyes')).toMatchObject({ rect: rectOf(0.4) });
    expect(steps.find((x) => x.kind === 'tween' && x.id === 'eyes')).toMatchObject({ ms: 2500 });
    expect(steps.find((x) => x.kind === 'wait')).toMatchObject({ ms: 2500 });
  });

  it('grows a growing sprite to 1.5x and spins rotating ones by 40', () => {
    for (const s of STORY_CHAIN) {
      const steps = cineToSteps(s);
      for (const sp of s.sprites) {
        const tw = steps.find((x) => x.kind === 'tween' && x.id === sp.id);
        if (sp.step?.grow !== undefined) expect(tw).toMatchObject({ to: rectOf(sp.size * 1.5) });
        if (sp.step?.rotateDeg !== undefined) expect(tw).toMatchObject({ to: { spin: 40 } });
      }
    }
    expect(STORY_CHAIN.some((s) => s.sprites.some((p) => p.step?.grow !== undefined))).toBe(true);
    expect(STORY_CHAIN.some((s) => s.sprites.some((p) => p.step?.rotateDeg !== undefined))).toBe(true);
  });
});
