import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: { Math: { Vector2: class { constructor(public x: number, public y: number) {} } } } }));

import type { HudCharacter } from './bars';
import { newHudFlags } from './hud-ctx';
import { HudPortraits } from './hud-portraits';

interface FakeText { text: string; visible: boolean; x: number; y: number; destroyed: boolean }

function make(): { p: HudPortraits; texts: FakeText[] } {
  const texts: FakeText[] = [];
  const chain = (o: object): Record<string, unknown> => o as Record<string, unknown>;
  const add = {
    image: (): unknown => {
      const im = {};
      for (const m of ['setOrigin', 'setDepth', 'setVisible', 'setAlpha']) chain(im)[m] = () => im;
      chain(im)['destroy'] = () => undefined;
      return im;
    },
    text: (): unknown => {
      const t: FakeText = { text: '', visible: false, x: 0, y: 0, destroyed: false };
      const c = chain(t);
      c['setOrigin'] = () => t;
      c['setDepth'] = () => t;
      c['setAlpha'] = () => t;
      c['setText'] = (s: string) => { t.text = s; return t; };
      c['setPosition'] = (x: number, y: number) => { t.x = x; t.y = y; return t; };
      c['setVisible'] = (v: boolean) => { t.visible = v; return t; };
      c['destroy'] = () => { t.destroyed = true; };
      texts.push(t);
      return t;
    },
  };
  const p = new HudPortraits({ add } as never, newHudFlags(), { drawBar: vi.fn(), drawTrail: vi.fn() } as never, () => undefined);
  p.create();
  return { p, texts };
}

const gfx = ((): never => {
  const g: Record<string, unknown> = {};
  for (const m of ['fillStyle', 'fillCircle', 'fillPoints', 'fillRect', 'lineStyle', 'strokeRect', 'strokePoints', 'lineBetween']) g[m] = () => g;
  return g as never;
})();
const hero: HudCharacter = { id: 0, sprite: 'none', element: 'fire', hp: 5, maxHp: 10, restCap: 10, dead: false, benched: false };

describe('HudPortraits bench support feed', () => {
  it('fills benchMarkers from raw events and draws pooled number labels', () => {
    const { p, texts } = make();
    p.setSupportEvents([{ tick: 10, team: 0, benchSlot: 1, effect: 'heal', value: 30 }, { tick: 10, team: 0, benchSlot: 1, effect: 'boost', value: 15 }]);
    p.refreshMarkers(12);
    expect(p.benchMarkers[0]?.[1]?.map((m) => m.shape)).toEqual(['heart', 'arrow']);
    expect(p.benchMarkers[1]?.[1]).toEqual([]);
    p.drawChip(gfx, undefined, 0, 1, hero);
    expect(p.labelTexts()).toEqual(['30', '+15%']);
    p.refreshMarkers(13);
    p.drawChip(gfx, undefined, 0, 1, hero);
    expect(texts).toHaveLength(2);
  });

  it('hides labels once the marker window ends, and destroys them', () => {
    const { p, texts } = make();
    p.setSupportEvents([{ tick: 0, team: 0, benchSlot: 0, effect: 'cleanse', value: 2 }]);
    p.refreshMarkers(5);
    p.drawChip(gfx, undefined, 0, 0, hero);
    expect(p.labelTexts()).toEqual(['2']);
    p.refreshMarkers(500);
    p.drawChip(gfx, undefined, 0, 0, hero);
    expect(p.labelTexts()).toEqual([]);
    p.destroy();
    expect(texts.every((t) => t.destroyed)).toBe(true);
  });
});
