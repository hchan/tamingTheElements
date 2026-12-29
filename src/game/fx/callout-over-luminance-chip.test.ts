import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { RoundPhase, SimEventKind, type RenderCharacter, type RenderView } from '@core/index';
import { HUD_AVOID_KEY, type HudRect } from '../hud/arcade-hud';
import { mountLuminanceChip } from '../hud/luminance-chip-view';
import { abilityFxState, mountAbilityAuraView } from './ability-aura-view';
import { PARRY_WORD } from './defence-fx';
import { ev, mount } from './defence-view-rig';
import { fakeScene } from './terrain-view-testkit';

/** The real chip mount publishing its real box (250 x 28 HUD px: x 290..540, y 146..174) into `scene`'s registry. */
function chip(scene: Phaser.Scene): HudRect {
  const events = { on: (_: string, f: () => void) => { f(); return events; }, once: () => events };
  const view = { arcade: () => ({ gameTick: 1400, phase: RoundPhase.fight }) } as unknown as Pick<RenderView, 'arcade'>;
  const text = { width: 250, height: 28, setText: () => undefined, setVisible: () => undefined, destroy: () => undefined };
  mountLuminanceChip({ events } as unknown as Phaser.Scene, scene, view, 0, true, () => text);
  const rect = (scene.registry.get(HUD_AVOID_KEY) as HudRect[][]).flat()[0];
  if (!rect) throw new Error('no chip box');
  return rect;
}

const hits = (a: HudRect, b: HudRect): boolean => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/** A PARRY call-out (120 x 30, camera at zoom 1, so world px are HUD px) over the fighter with sim box top `y`: its boxes over its whole life. */
function callOut(y: number, x = 360, reduced = false): { boxes: HudRect[]; chip: HudRect } {
  const m = mount(reduced, true);
  const c = m.chars[0];
  if (c) { c.x = x; c.y = y; }
  const rect = chip(m.scene);
  m.feed(100, [ev(SimEventKind.parried, 100, 7, { target: 0, attacker: 1, reflected: 0 })]);
  const boxes: HudRect[] = [];
  for (let tick = 100; tick < 140; tick++) {
    if (tick > 100) m.feed(tick);
    m.frame();
    const t = m.made.find((o) => o.kind === 'text' && o.text === PARRY_WORD);
    if (t?.visible) boxes.push({ x: t.x - 60, y: t.y - 30, w: 120, h: 30 });
  }
  return { boxes, chip: rect };
}

describe('a rising call-out keeps off the time-of-day chip (callout-over-luminance-chip-1229)', () => {
  // Sim box top y: the drawn head is at y - 80 and the word starts with its bottom at y - 150, rising 24 px.
  it.each([300, 320, 350, 380])('fighter at y %i: stays just under the chip for its whole life', (y) => {
    for (const reduced of [false, true]) {
      const r = callOut(y, 360, reduced);
      expect(r.boxes.length).toBeGreaterThan(30);
      for (const b of r.boxes) {
        expect(hits(b, r.chip)).toBe(false);
        expect(b.y).toBeGreaterThanOrEqual(r.chip.y + r.chip.h);
      }
    }
  });

  it.each([200, 250, 290])('fighter high at y %i: stays above the chip, not pushed down over the hero', (y) => {
    const r = callOut(y);
    for (const b of r.boxes) expect(b.y + b.h).toBeLessThanOrEqual(r.chip.y);
  });

  it('a call-out beside the chip is left alone', () => {
    expect(callOut(350, 800).boxes[0]?.y).toBeCloseTo(169.05, 1);
  });

  it('the SNAG word over a fighter under the chip stops below it too', () => {
    const chars = [{ id: 0, team: 0, flags: 1, x: 360, y: 220, w: 80, h: 80, dir: 1 } as RenderCharacter];
    let ready = 100;
    const view = {
      tick: 100,
      arcade: () => undefined,
      actionBar: (team: number) => (team === 0 ? { abilities: [{ sprite: 'entanglingVines', readyTick: ready }] } : undefined),
      forEachCharacter: (visit: (c: RenderCharacter) => void) => { chars.forEach(visit); },
      forEachStatus: () => undefined,
    } as unknown as RenderView & { tick: number };
    const arena = fakeScene([], { scrollX: 0, scrollY: 0, width: 1280, height: 720, zoom: 1 });
    Object.assign(arena.scene.scale, { height: 720 });
    const word = { x: 0, y: 0, displayWidth: 60, displayHeight: 27, setOrigin: () => word, setDepth: () => word, setAlpha: () => word, setPosition: (x: number, y: number) => { word.x = x; word.y = y; return word; }, destroy: () => undefined };
    Object.assign(arena.scene.add, { text: () => word });
    const rect = chip(arena.scene);
    mountAbilityAuraView(arena.scene, view, () => false);
    const frame = (tick: number): void => { view.tick = tick; arena.events.emit('postupdate', 0, 16); };
    frame(100);
    ready += 300;
    for (let tick = 101; tick < 130; tick++) {
      frame(tick);
      if (abilityFxState(arena.scene)?.pops.length) expect(word.y - word.displayHeight).toBeGreaterThanOrEqual(rect.y + rect.h);
    }
    expect(word.y).toBeGreaterThan(0);
  });
});
