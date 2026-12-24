import { describe, expect, it } from 'vitest';
import { SimEventKind, type SimEvent } from '@core/index';
import { harness, sheetsWith } from './pose-layer-test-kit';

// Unit twin of the depth-shade checks in tests/e2e/pseudo3d-hero-effects.spec.ts (e2e-trophy-move-aura-pseudo3d-1223): the probe's
// `shaded` flag is off at rest, on while a super lights the hero (depth reaches 0.9+), off again after, and on during a turn flip
// that also mirrors the hero. Expected values are literals (0.9 depth, 1 drawn mirror change), not read back from the code under test.

const ev = (kind: number, sourceId = 1): SimEvent => ({ kind, sourceId, tick: 0 }) as unknown as SimEvent;
const rows = sheetsWith([['idle', 'E']], 'pax');
const hero = () => harness({ arcade: true, webgl: true, vx: 0, sprite: 'pax', sheets: rows, heroX: 300, foeX: 900 });
const probe = (h: ReturnType<typeof hero>) => h.layer.sheetProbe().characters.find((c) => c.id === 1);

describe('PoseLayer depth shade wiring (WebGL)', () => {
  it('a hero at rest is not shaded', () => {
    const h = hero();
    for (let i = 0; i < 30; i++) h.step(16);
    expect(probe(h)?.shaded).toBe(false);
  });

  it('a super lights the hero (depth 0.9+, shade on) and the shade goes off again at rest', () => {
    const h = hero();
    for (let i = 0; i < 30; i++) h.step(16);
    h.consume([ev(SimEventKind.superStarted)]);
    let peak = 0;
    let shadedAtPeak = false;
    for (let i = 0; i < 12; i++) {
      h.step(16);
      const c = probe(h);
      if ((c?.depth ?? 0) > peak) { peak = c?.depth ?? 0; shadedAtPeak = c?.shaded === true; }
    }
    expect(peak).toBeGreaterThanOrEqual(0.9);
    expect(shadedAtPeak).toBe(true);
    for (let i = 0; i < 120; i++) h.step(16);
    expect(probe(h)?.depth).toBe(0);
    expect(probe(h)?.shaded).toBe(false);
  });

  it('no shade without a WebGL renderer, even with a super', () => {
    const h = harness({ arcade: true, vx: 0, sprite: 'pax', sheets: rows, heroX: 300, foeX: 900 });
    for (let i = 0; i < 30; i++) h.step(16);
    h.consume([ev(SimEventKind.superStarted)]);
    for (let i = 0; i < 12; i++) {
      h.step(16);
      expect(probe(h)?.shaded).toBe(false);
    }
  });

  it('a mid-turn flip darkens the hero (shade on) and the hero ends up mirrored', () => {
    const h = hero();
    h.sim.aim = 0;
    for (let i = 0; i < 30; i++) h.step(16);
    expect(h.img.flipX).toBe(false);
    h.sim.aim = 4;
    let shaded = false;
    for (let i = 0; i < 5; i++) {
      h.step(16);
      shaded ||= probe(h)?.shaded === true;
    }
    expect(shaded).toBe(true);
    expect(h.img.flipX).toBe(true);
    for (let i = 0; i < 20; i++) h.step(16);
    expect(probe(h)?.shaded).toBe(false);
  });
});
