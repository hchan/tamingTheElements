import type Phaser from 'phaser';
import { describe, expect, it, vi } from 'vitest';
import { RoundPhase, arcadePlayfield, type RenderView } from '@core/index';
import { JOIN_IN_TOP_PCT } from '../app/join-in-screen';
import { LOGICAL_HEIGHT } from '../boot/viewport';
import { CHIP_RECTS_KEY, HUD_AVOID_KEY, type HudRect } from '../hud/arcade-hud';
import { mountLuminanceChip } from '../hud/luminance-chip-view';
import { mainBar, sideOffset } from '../hud/bars';
import { orbRect } from '../hud/magic-orbs-view';
import { CHIP_FONT, CHIP_GAP, CHIP_W } from '../hud/status-icons';
import { PIP_INNER, PIP_R, PIP_STEP, PIP_Y, TIMER_X, TIMER_Y } from '../hud/round-announcer';
import { CHIP_BOTTOM, CHIP_Y, PILL_W, chipRect, tagPill } from '../hud/slim-hud';
import { createHudBoxes, createWeatherPaint, makeParts } from './weather-paint';

// The DAY / NIGHT badge (and the SKY word that shares its place) has one fixed place in the top HUD band (day-badge-clear-of-fighters-1227).

const sample = vi.hoisted((): { now: unknown } => ({ now: undefined }));
vi.mock('./ambient-weather-view', () => ({ ambientState: () => sample.now }));

/** A chainable Graphics or Text: a text is as tall as its font (1.15 line) plus its stroke, and `width` is set by the test. */
function fake(style: { fontSize?: string; strokeThickness?: number }, width: number): Record<string, unknown> {
  const height = Math.ceil(parseInt(style.fontSize ?? '0', 10) * 1.15) + (style.strokeThickness ?? 0);
  const t: Record<string, unknown> = { width, height };
  const p: Record<string, unknown> = new Proxy(t, { get: (o, k: string) => (k in o ? o[k] : () => p) });
  return p;
}

/** Draws the sky badge with status chips `chips` published and a label `labelW` px wide; returns its box. */
function badge(sky: 'day' | 'night' | 'rain', labelW: number, chips: HudRect[][] = [[], []]): HudRect {
  const store = new Map<string, unknown>([[CHIP_RECTS_KEY, chips]]);
  const scene = {
    scale: { displaySize: { width: 1280 } },
    cameras: { main: { worldView: { x: 0, width: 1280 } } },
    registry: { get: (k: string) => store.get(k), set: (k: string, v: unknown) => void store.set(k, v) },
    add: { graphics: () => fake({}, 0), text: (_x: number, _y: number, _s: string, style: { fontSize: string; strokeThickness: number }) => fake(style, labelW) },
  } as unknown as Phaser.Scene;
  const view = createWeatherPaint(scene, scene, {} as never, () => undefined, { reduced: false, highContrast: false });
  const clear = { state: sky === 'rain' ? 'rain' : 'clear', prev: sky === 'rain' ? 'rain' : 'clear', blend: 1000 };
  sample.now = { ...clear, light: { phase: sky === 'night' ? 'night' : 'day', blend: 1000 } };
  view.drawSky(makeParts(scene, scene), 1, false);
  return { x: view.badgeBox.x, y: view.badgeBox.y, w: view.badgeBox.w, h: view.badgeBox.h };
}

const overlaps = (a: HudRect, b: HudRect): boolean => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/** Everything else in the top HUD band, both sides, at its widest. */
function hudRects(): Record<string, HudRect> {
  const pipsHalf = PIP_INNER + PIP_STEP + PIP_R;
  const boxes = createHudBoxes({ registry: { get: () => undefined, set: () => undefined } } as unknown as Phaser.Scene);
  boxes.publish(true, false, 25);
  const out: Record<string, HudRect> = {
    timer: { x: TIMER_X - 45, y: TIMER_Y, w: 90, h: 44 },
    winCircles: { x: TIMER_X - pipsHalf, y: PIP_Y - PIP_R, w: 2 * pipsHalf, h: 2 * PIP_R },
    winsCaptions: { x: TIMER_X - pipsHalf, y: PIP_Y + PIP_R + 3, w: 2 * pipsHalf, h: 18 },
    // The DOM "Press to join in" plate of a fight against the AI: one line of 13 px words, 3 px padding (21 px in Chromium;
    // join-in-screen.dom.test.ts pins the missing paragraph margins).
    joinPrompt: { x: TIMER_X - 100, y: (JOIN_IN_TOP_PCT * LOGICAL_HEIGHT) / 100, w: 200, h: 23 },
    chargeChip: { ...boxes.chipBox },
  };
  for (const team of [0, 1]) {
    const bar = mainBar(sideOffset(team));
    // A desktop chip row: 16 px words, as many chips as fit under the bar (`collectStatusChips`).
    const scale = 16 / CHIP_FONT;
    const step = Math.round(CHIP_W * scale) + Math.round(CHIP_GAP * scale);
    const rowW = Math.floor((bar.maxX - bar.minX + Math.round(CHIP_GAP * scale)) / step) * step - Math.round(CHIP_GAP * scale);
    const pill = tagPill(team);
    out[`statusChips${String(team)}`] = { x: bar.minX, y: CHIP_Y, w: rowW, h: 140 };
    out[`orbs${String(team)}`] = orbRect(team);
    out[`tagPill${String(team)}`] = { x: pill.x, y: CHIP_Y, w: PILL_W, h: CHIP_BOTTOM - CHIP_Y };
    for (const i of [0, 1]) {
      const c = chipRect(team, i);
      out[`bench${String(team)}${String(i)}`] = { x: c.x, y: c.y, w: c.size, h: CHIP_BOTTOM - c.y };
    }
  }
  return out;
}

/** The box the day-phase chip publishes, drawn during a fight with a label `w` px wide. */
function dayChip(w: number): HudRect {
  const store = new Map<string, unknown>();
  const hud = { registry: { get: (k: string) => store.get(k), set: (k: string, v: unknown) => void store.set(k, v) } } as unknown as Phaser.Scene;
  let draw = (): void => undefined;
  const events = { on: (_n: string, f: () => void) => { draw = f; return events; }, once: () => events, off: () => events };
  const view = { arcade: () => ({ gameTick: 100, phase: RoundPhase.fight }) } as unknown as RenderView;
  mountLuminanceChip({ events } as unknown as Phaser.Scene, hud, view, 1, true, () => ({ width: w, height: 28, setText: () => undefined, setVisible: () => undefined, destroy: () => undefined }));
  draw();
  const box = (store.get(HUD_AVOID_KEY) as HudRect[][]).flat()[0];
  if (!box) throw new Error('the chip published no box');
  return { ...box };
}

/** Label widths (px at the badge's font): DAY, NIGHT and the widest sky word, "SKY SANDSTORM". */
const LABELS = [['day', 40], ['night', 60], ['rain', 175]] as const;

describe('sky badge place', () => {
  it.each(LABELS)('%s is centred under the timer and clear of every other HUD box and of the playfield', (sky, w) => {
    const box = badge(sky, w);
    expect(box.w).toBeGreaterThan(w);
    expect(box.x + box.w / 2).toBe(TIMER_X);
    expect(box.y + box.h).toBeLessThanOrEqual(arcadePlayfield().y);
    expect(Object.entries(hudRects()).filter(([, r]) => overlaps(box, r)).map(([name]) => name)).toEqual([]);
  });

  it.each(LABELS)('%s is not covered by the day-phase chip', (sky, w) => {
    expect(overlaps(dayChip(300), badge(sky, w))).toBe(false);
  });

  it('does not move when status chips stack up', () => {
    const rows = (x: number): HudRect[] => [128, 153, 178].map((y) => ({ x, y, w: 400, h: 21 }));
    expect(badge('day', 40, [rows(120), rows(760)])).toEqual(badge('day', 40));
    // Even a chip that reaches the centre does not push it down into the arena.
    expect(badge('day', 40, [rows(500), []])).toEqual(badge('day', 40));
  });
});
