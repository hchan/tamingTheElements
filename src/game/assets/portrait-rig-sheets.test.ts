import { describe, expect, it } from 'vitest';
import { gradedHeroTexture } from '../fx/hero-grade';
import { drawnBox, fitToBox, setFrameBox } from '../views/hero-scale';
import { createFrameResolver, generatedSheets, sheetKey } from './sheet-frames';
import { ACTIONS, entryBox, entryFrame, type Action } from './sheet-spec';

// Moved from the hero-portrait-shot e2e (e2e-trophy-move-combo-victory-1223). The e2e sampled real fights and asserted, per portrait-rig hero:
// drawn from its own `sheet:<hero>` texture, ungraded, a frame name `<action>/<dir>#<n>`, and one body height (within 1 px) through every action.
// Those are properties of the shipped manifest, the grade list and fitToBox, so they are pinned here without a browser.
const PORTRAIT = ['pax', 'sindarosa', 'curomo', 'rokcore', 'lavax', 'ishimi', 'morblass', 'echo', 'wispera', 'cyclonius'];
const FRAME_NAME = /^(idle|walk|cast|hurt|guard|dash|ko|victory|tagIn)\/(E|SE|S|N|NE)#\d$/;
const SHOWN = ACTIONS.map(([a]) => a).filter((a): a is Action => a !== 'walkBack');
const res = createFrameResolver(generatedSheets);
const scene = { textures: { exists: () => true } } as unknown as Phaser.Scene;

/** A frame/image stub (frame size, flip, display size) with the box recorded the way the pose layer does, enough for fitToBox and drawnBox. */
function stubImage(size: number, box: { x: number; y: number; w: number; h: number }, flipX: boolean): Parameters<typeof fitToBox>[0] {
  const frame = { width: size, height: size, customData: {} };
  setFrameBox(frame, box);
  const img = {
    x: 0, y: 0, displayWidth: size, displayHeight: size, flipX, frame,
    setPosition(x: number, y: number) { this.x = x; this.y = y; return this; },
    setDisplaySize(w: number, h: number) { this.displayWidth = w; this.displayHeight = h; return this; },
  };
  return img;
}

describe.each(PORTRAIT)('portrait rig %s', (hero) => {
  const entry = generatedSheets.sheets.find((s) => s.sprite === hero);
  const side = entry ? entryFrame(entry, generatedSheets) : 0;

  it('ships its own big-frame sheet with one visual box inside the frame', () => {
    expect(res.hasSheet(hero)).toBe(true);
    expect(side).toBeGreaterThanOrEqual(240);
    const b = entry ? entryBox(entry, generatedSheets) : { x: -1, y: -1, w: 0, h: 0 };
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.y).toBeGreaterThanOrEqual(0);
    expect(b.w).toBeGreaterThan(0);
    expect(b.h).toBeGreaterThan(0);
    expect(b.x + b.w).toBeLessThanOrEqual(side);
    expect(b.y + b.h).toBeLessThanOrEqual(side);
    // every registered frame carries that same box, so the body keeps one size across actions
    for (const f of res.frames(hero)) expect(f.box).toEqual(b);
  });

  it('draws every shown action and direction from its own sheet texture with a known frame name', () => {
    for (const action of SHOWN) {
      for (let dir8 = 0; dir8 < 8; dir8++) {
        for (let t = 0; t < 6; t++) {
          const f = res.resolveFrame(hero, action, dir8, t * 100);
          expect(f.source, `${action} dir8 ${String(dir8)}`).not.toBe('legacy');
          if (f.source === 'legacy') continue;
          expect(f.texture).toBe(sheetKey(hero));
          expect(f.frame).toMatch(FRAME_NAME);
          expect(f.frame.startsWith(`${action}/`)).toBe(true);
        }
      }
    }
  });

  it('is never graded on the sheet or the map strip', () => {
    for (const k of [`sheet:${hero}`, `map:${hero}`]) expect(gradedHeroTexture(scene, k)).toBe(k);
  });

  it('keeps one body size through every frame, flipped or not', () => {
    for (const f of res.frames(hero)) {
      for (const flip of [false, true]) {
        const img = stubImage(side, f.box, flip);
        fitToBox(img, 100, 200, 90, 120);
        const body = drawnBox(img, { x: 0, y: 0, w: 0, h: 0 });
        expect(body.h, f.name).toBeCloseTo(120, 6);
        expect(body.w, f.name).toBeCloseTo(90, 6);
        expect(body.x, f.name).toBeCloseTo(100, 6);
        expect(body.y, f.name).toBeCloseTo(200, 6);
      }
    }
  });
});
