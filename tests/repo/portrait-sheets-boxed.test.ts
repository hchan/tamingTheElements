import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { SheetsManifest } from '../../src/game/assets/sheet-spec';

// Asset twin of the steady-body-height and own-sheet checks in tests/e2e/hero-portrait-shot.spec.ts (e2e-trophy-move-aura-pseudo3d-1223;
// the frame-name and frame-count check is portrait-atlas-frames.test.ts). The e2e reads the drawn body height through the sheet probe and
// requires one height (within 1 px) across every action. The view draws a boxed frame from its sheet's one visual box (views/hero-scale.ts
// fitToBox), so a hero keeps one body height when (a) its sheet declares a box that is smaller than the frame (a boxed sheet is drawn ungraded,
// pose-sheets.test.ts), (b) the box lies inside the frame, (c) the box is the 200 px body box the rig bakes, and (d) every frame cell of every
// row lies inside the atlas on the frame grid, so no action is cut from a different cell size. Numbers are literals (frame 240 or 280, body 200).
const PORTRAIT = ['pax', 'sindarosa', 'curomo', 'rokcore', 'lavax', 'ishimi', 'morblass', 'echo', 'wispera', 'cyclonius'];
const BODY_BOX_PX = 200;

const manifest = JSON.parse(readFileSync(resolve(import.meta.dirname, '../../src/game/assets/sheets.generated.json'), 'utf8')) as SheetsManifest;

describe('portrait rig sheets are boxed with one body size', () => {
  for (const hero of PORTRAIT) {
    it(`${hero}: one 200 px body box inside a larger frame, every frame cell on the frame grid inside the atlas`, () => {
      const sheet = manifest.sheets.find((s) => s.sprite === hero);
      expect(sheet, hero).toBeDefined();
      const frame = sheet?.frame ?? 0;
      const box = sheet?.box;
      expect(frame).toBeGreaterThan(BODY_BOX_PX);
      expect(box, `${hero} box`).toBeDefined();
      const [bx = 0, by = 0, bw = 0, bh = 0] = box ?? [];
      expect(bh).toBe(BODY_BOX_PX);
      expect(bw).toBe(BODY_BOX_PX);
      expect(bx).toBeGreaterThanOrEqual(0);
      expect(by).toBeGreaterThanOrEqual(0);
      expect(bx + bw).toBeLessThanOrEqual(frame);
      expect(by + bh).toBeLessThanOrEqual(frame);
      let cells = 0;
      for (const row of sheet?.rows ?? []) {
        for (const [x = -1, y = -1] of row.frames) {
          cells++;
          expect(x % frame, `${hero} ${row.key} x`).toBe(0);
          expect(y % frame, `${hero} ${row.key} y`).toBe(0);
          expect(x + frame, `${hero} ${row.key} right edge`).toBeLessThanOrEqual(sheet?.width ?? 0);
          expect(y + frame, `${hero} ${row.key} bottom edge`).toBeLessThanOrEqual(sheet?.height ?? 0);
        }
      }
      expect(cells).toBeGreaterThan(100);
    });
  }
});
