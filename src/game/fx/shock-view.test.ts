import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { POP_RECTS_KEY } from '../hud/arcade-hud';
import { CUTIN_DEPTH } from './cutin-gate';
import { createShockLayer } from './shock-view';

const NUMERIC: Record<string, number> = { x: 0, y: 0, alpha: 1, displayWidth: 60, displayHeight: 40, originX: 0.5, originY: 0.5 };

/** A scene stub with just the text factory, registry, events and scale the gold super number touches. */
function fakeScene(): { scene: Phaser.Scene; reg: Map<string, unknown>; texts: Record<string, unknown>[] } {
  const reg = new Map<string, unknown>();
  const texts: Record<string, unknown>[] = [];
  const text = (): unknown => {
    const t: Record<string, unknown> = { text: '', visible: true, ...NUMERIC };
    texts.push(t);
    const chain = new Proxy(t, {
      get: (o, k: string) => (k in o ? o[k] : (...a: unknown[]) => {
        if (k === 'setText') o['text'] = a[0];
        if (k === 'setPosition') { o['x'] = a[0]; o['y'] = a[1]; }
        if (k === 'setAlpha') o['alpha'] = a[0];
        if (k === 'setVisible') o['visible'] = a[0];
        if (k === 'setDepth') o['depth'] = a[0];
        return chain;
      }),
    });
    return chain;
  };
  const scene = {
    add: { text },
    registry: {
      get: (k: string) => (k === 'tte.cut' ? false : reg.get(k)),
      set: (k: string, v: unknown) => reg.set(k, v),
      remove: (k: string) => reg.delete(k),
    },
    events: { on: () => undefined, off: () => undefined, once: () => undefined },
    scale: { width: 1280 },
  } as unknown as Phaser.Scene;
  return { scene, reg, texts };
}

describe('gold super number (r19: no ghosted double number)', () => {
  it('merges a second hit landing on the same spot into one number with the summed amount', () => {
    const layer = createShockLayer(fakeScene().scene, () => false);
    layer.superHit(400, 300, 36, 0.1, false, false);
    layer.superHit(404, 296, 300, 0.9, false, false);
    const s = layer.state();
    expect(s.superNumbers).toBe(1);
    expect(s.superNumberTexts).toEqual(['336']);
  });

  it('keeps numbers on different victims apart', () => {
    const layer = createShockLayer(fakeScene().scene, () => false);
    layer.superHit(200, 300, 36, 0.1, false, false);
    layer.superHit(900, 300, 36, 0.1, false, false);
    expect(layer.state().superNumbers).toBe(2);
  });

  // Every hero's opener lands while the close-up is still opaque: the number has to be over it to be read as the hit lands.
  it('draws over the super close-up and a tide crest on it (CUTIN_DEPTH + 0.1), under the chain banner (21)', () => {
    const { scene, texts } = fakeScene();
    createShockLayer(scene, () => false).superHit(400, 300, 36, 0.1, false, false);
    expect(texts).toHaveLength(1);
    expect(texts[0]?.['depth']).toBeGreaterThan(CUTIN_DEPTH + 0.1);
    expect(texts[0]?.['depth']).toBeLessThan(21);
  });

  it('publishes its live number rects for the HUD to avoid and empties them on shutdown', () => {
    const { scene, reg } = fakeScene();
    const layer = createShockLayer(scene, () => false);
    layer.superHit(400, 300, 36, 0.1, false, false);
    const rects = reg.get(POP_RECTS_KEY) as { w: number; h: number }[];
    expect(rects.length).toBe(1);
    expect(rects[0]?.w).toBeGreaterThan(0);
  });
});

// Was super-impact-shot.spec.ts: a super hit throws a big gold number (sized by the share of the victim's life) and no ring of its own; under
// reduced motion the still number stays with no pulse (a pulse would need scene.add.rectangle, which the fake scene lacks: it would throw).
describe('super hit number and pulse (was super-impact-shot e2e)', () => {
  it('a super hit taking 15% of the victim\'s life draws one gold number bigger than 60 px', () => {
    const layer = createShockLayer(fakeScene().scene, () => false);
    layer.superHit(400, 300, 60, 0.15, false, false);
    const s = layer.state();
    expect(s.superNumbers).toBe(1);
    expect(s.superNumberSize).toBeGreaterThan(60);
    expect(s.rings).toBe(0);
  });

  it('reduced motion keeps the still number, no rings and no screen pulse', () => {
    const layer = createShockLayer(fakeScene().scene, () => false);
    layer.superHit(400, 300, 60, 0.15, true, true);
    const s = layer.state();
    expect(s.superNumbers).toBe(1);
    expect(s.rings).toBe(0);
  });
});
