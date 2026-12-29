import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { buildSlots, type ActionSlot } from './action-bar';
import { ActionBarSlotArt } from './action-bar-slot-art';
import { arc, bar } from './action-bar-testkit';

/** Renders slots through the real key-label drawing and reads back each label's text and screen position. */
interface Label { text: string; x: number; y: number; [k: string]: unknown }
const fake = (): Label => {
  const o: Label = { text: '', x: 0, y: 0, width: 10, height: 10 };
  for (const m of ['setDepth', 'setOrigin', 'setVisible', 'setScale', 'setColor', 'setFontSize']) o[m] = (): Label => o;
  o['setText'] = (t: string): Label => { o.text = t; return o; };
  o['setPosition'] = (x: number, y: number): Label => { o.x = x; o.y = y; return o; };
  return o;
};
class Art extends ActionBarSlotArt {
  protected readonly gfx = undefined as unknown as Phaser.GameObjects.Graphics;
  label(i: number, s: ActionSlot): void { this.text(i, s); }
  get keys(): Label[] { return this.texts as unknown as Label[]; }
}
const scene = {
  scale: { width: 1280, height: 720, displaySize: { width: 1280 } },
  cameras: { main: { zoom: 1, scrollX: 0, scrollY: 0, width: 1280, height: 720 } },
  add: { text: () => fake() },
} as unknown as Phaser.Scene;

/** The key labels in the order they are drawn on screen: rows bottom up, each left to right. */
function renderedLabels(slots: ActionSlot[], styled: boolean): string[] {
  const art = new Art(scene, styled, false);
  slots.forEach((s, i) => {
    art.label(i, s);
  });
  return [...art.keys].sort((a, b) => b.y - a.y || a.x - b.x).map((k) => k.text.split('\n')[0] ?? '');
}

const trap = { readyTick: 0, cooldownTicks: 500, count: 1, max: 2 };
const elemental = { name: 'Ember', kind: 1, readyTick: 0, cooldownTicks: 100, activeUntil: 0 };
const run = { away: true, readyTick: 0, cooldownTicks: 500, activeUntil: 0 };

describe('Arcade action bar key labels', () => {
  for (const [name, swaps] of [['1v1 (one Tag)', 2], ['a third Tag box (bound to backslash)', 3]] as const) {
    for (const styled of [true, false]) {
      it(`${name}, ${styled ? 'dressed' : 'plain'}: the number keys ascend left to right`, () => {
        const sw = Array.from({ length: swaps }, (_, i) => ({ sprite: `s${String(i)}`, dead: false }));
        const labels = renderedLabels(buildSlots(bar({ swaps: sw, trap, elemental, run }), undefined, arc()), styled);
        // 1, 2, 3 ... 9 then 0 (the 0 key follows 9 on a keyboard row).
        const rank = labels.filter((l) => /^\d$/.test(l)).map((l) => (l === '0' ? 10 : Number(l)));
        expect(rank).toEqual([...rank].sort((a, b) => a - b));
        const tags = swaps === 2 ? ['9', '0'] : ['9', '0', '\\'];
        expect(labels).toEqual(['1', '2', 'C', '3', '4', '5', '6', '7', '8', ...tags, '-', '=', '`']);
      });
    }
  }
});
