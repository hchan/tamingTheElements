import { describe, expect, it } from 'vitest';

import { DISPLAY_SCALE } from '../../src/core/menu-index';
import { StatusId } from '../../src/core/index';
import { CHIP_BOTTOM } from '../../src/game/hud/slim-hud';
import { CHIP_FONT, CHIP_MAX, collectStatusChips } from '../../src/game/hud/status-icons';
import { canvasFraction } from '../../src/ui/display-scale';
import { readCssNoComments } from './css-source';

// The online match's panel (link line first) is DOM laid over the canvas HUD: it covered a status chip (screenshot 2026-12-24).
// No layout engine here, so the stylesheet's --panel-drop is worked out and compared with where the HUD really puts the chips.
const BASE = readCssNoComments('src/ui/styles/main/22-online-live.css');
const SCREEN = readCssNoComments('src/ui/styles/online-screen.css');

/** The `--panel-drop` value that wins: the lazy screen sheet's more specific rule, else the main sheet's. */
function panelDropExpr(): string {
  const own = /#menu \.menuPage\.onlineScreen\.onlineQuick\.onlineLive\s*\{[^}]*--panel-drop:\s*([^;]+);/.exec(SCREEN)?.[1];
  const base = /--panel-drop:\s*([^;]+);/.exec(BASE)?.[1];
  const v = own ?? base;
  if (v === undefined) throw new Error('no --panel-drop');
  return v;
}

/** Evaluates the CSS lengths this value may use (px, vw, vh, dvh, --canvas-fraction, calc, min, max) for one window. */
function cssPx(expr: string, vw: number, vh: number, fraction: number): number {
  const src = expr.replace(/var\(--canvas-fraction,\s*1\)/g, String(fraction));
  const tokens = src.match(/calc\(|min\(|max\(|\d*\.?\d+(?:px|dvh|vh|vw)?|[-+*/(),]/g) ?? [];
  expect(tokens.join('')).toBe(src.replace(/\s+/g, '')); // nothing the evaluator would skip
  let i = 0;
  const unit: Record<string, number> = { px: 1, vh: vh / 100, dvh: vh / 100, vw: vw / 100 };
  const atom = (): number => {
    const t = tokens[i++] ?? '';
    if (t === 'min(' || t === 'max(') {
      const args = [sum()];
      while (tokens[i] === ',') { i++; args.push(sum()); }
      i++;
      return t === 'min(' ? Math.min(...args) : Math.max(...args);
    }
    if (t === '(' || t === 'calc(') { const v = sum(); i++; return v; }
    return parseFloat(t) * (unit[t.replace(/^[\d.]+/, '')] ?? 1);
  };
  const product = (): number => {
    let v = atom();
    while (tokens[i] === '*' || tokens[i] === '/') v = tokens[i++] === '*' ? v * atom() : v / atom();
    return v;
  };
  function sum(): number {
    let v = product();
    while (tokens[i] === '+' || tokens[i] === '-') v = tokens[i++] === '+' ? v + product() : v - product();
    return v;
  }
  return sum();
}

/** The lowest status-chip edge in logical HUD px: a benched side with every chip slot taken, at this on-screen canvas width. */
function chipsBottom(canvasW: number): number {
  // The Hud's chip size (hud-status-chips.ts: 16 px times phoneBoost(scene, 2)).
  const px = Math.round(16 * Math.min(2, Math.max(1, 900 / canvasW)));
  const ids = Object.values(StatusId);
  const view = {
    tick: 0,
    actionBar: () => undefined,
    arcade: () => undefined,
    forEachStatus: (_id: number, fn: (s: { id: number; startTick: number; expireTick: number }) => void) => {
      for (const id of [...ids, ...ids]) fn({ id, startTick: 0, expireTick: 500 }); // more than fit: a full stack
    },
  } as unknown as Parameters<typeof collectStatusChips>[0];
  const chips = collectStatusChips(view, 0, 0, 'fire', 0, false, { scale: px / CHIP_FONT, top: CHIP_BOTTOM });
  expect(chips.length).toBe(CHIP_MAX); // a full stack, or the check would be too easy
  return Math.max(...chips.map((c) => c.y + c.h));
}

describe('online match panel: clear of the fight HUD', () => {
  const sizes = [[1280, 720], [1920, 1080], [1280, 800], [2560, 1080]] as const;
  it.each(sizes.flatMap(([w, h]) => Object.entries(DISPLAY_SCALE).map(([name, scale]) => [w, h, name, scale] as const)))(
    'starts under the status chips at %ix%i, display size %s',
    (vw, vh, _name, scale) => {
      const f = canvasFraction(scale);
      // The 16:9 HUD area, centred in the window (#game, Scale.FIT, CENTER_BOTH).
      const hudH = Math.min(vh, (vw * 9) / 16) * f;
      const hudTop = (vh - hudH) / 2;
      const chips = hudTop + (chipsBottom((hudH * 16) / 9) * hudH) / 720;
      const panel = cssPx(panelDropExpr(), vw, vh, f);
      expect(panel).toBeGreaterThan(chips);
      expect(((panel - hudTop) * 720) / hudH).toBeLessThan(330); // and still in the upper half, clear of the action bar
    },
  );
});
