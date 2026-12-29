import type Phaser from 'phaser';
import { describe, expect, it, vi } from 'vitest';
import { METER_BAR, METER_BARS } from '@core/index';
import { LOCAL_SIDE_KEY } from '../platform/local-side';
import type { ArcadeHudModel } from './arcade-hud';
import type { HudCharacter } from './bars';
import { FoeTray } from './foe-tray';
import { newHudFlags } from './hud-ctx';
import { HudLifeRow } from './hud-life-row';
import { buildParts, sizePipLabels } from './round-parts';

vi.mock('phaser', () => ({ default: {} }));

/** A text measured from its font size, as a canvas would: about 0.6 em a letter, the font's ascent and descent (1.15 em) and the stroke high. */
class FakeText {
  x = 0;
  y = 0;
  text = '';
  originX = 0;
  originY = 0;
  visible = true;
  readonly style: { fontSize: string };
  private readonly data = new Map<string, unknown>();
  private readonly stroke: number;
  constructor(x: number, y: number, text: string, style: { fontSize?: string; strokeThickness?: number }) {
    this.x = x;
    this.y = y;
    this.text = text;
    this.style = { fontSize: style.fontSize ?? '16px' };
    this.stroke = style.strokeThickness ?? 0;
  }
  get px(): number { return parseFloat(this.style.fontSize); }
  get width(): number { return this.text.length * this.px * 0.6 + this.stroke; }
  get height(): number { return Math.round(this.px * 1.15) + this.stroke; }
  setText(text: string): this { this.text = text; return this; }
  setFontSize(px: number): this { this.style.fontSize = `${String(px)}px`; return this; }
  setOrigin(x: number, y = x): this { this.originX = x; this.originY = y; return this; }
  setPosition(x: number, y: number): this { this.x = x; this.y = y; return this; }
  setY(y: number): this { this.y = y; return this; }
  setVisible(on: boolean): this { this.visible = on; return this; }
  setData(key: string, value: unknown): this { this.data.set(key, value); return this; }
  getData(key: string): unknown { return this.data.get(key); }
  setColor(): this { return this; }
  setAlpha(): this { return this; }
  setDepth(): this { return this; }
  setAlign(): this { return this; }
}

interface Box { readonly what: string; readonly x0: number; readonly x1: number; readonly y0: number; readonly y1: number }

const boxOf = (t: FakeText): Box => {
  const x0 = t.x - t.originX * t.width;
  const y0 = t.y - t.originY * t.height;
  return { what: `${t.text} (${String(t.px)}px)`, x0, x1: x0 + t.width, y0, y1: y0 + t.height };
};

const overlaps = (boxes: readonly Box[]): string[] =>
  boxes.flatMap((a, i) => boxes.slice(i + 1)
    .filter((b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1)
    .map((b) => `${a.what} over ${b.what}`));

const HERO = { hp: 1111, maxHp: 9999, restCap: 9999, element: 'water' } as unknown as HudCharacter;
const NAME = 'Sindarosa';
const FOE = [{ name: 'Vines', left: 0 }, { name: 'Hurricane', left: 500 }, { name: 'Dash', left: 0 }];
const MODEL = { meters: [{ value: METER_BARS * METER_BAR, full: 1 }, { value: 0, full: 0 }] } as unknown as ArcadeHudModel;

/** The top rows of the slim HUD in a window whose 16:9 box is `width` CSS px wide; `resize` changes the window. */
function mount(width: number, side: 0 | 1 = 0) {
  const scale = { width: 1280, height: 720, displaySize: { width } };
  const made: FakeText[] = [];
  const graphics = (): unknown => new Proxy({}, { get: (_t, _k, self) => () => self as unknown });
  const scene = {
    time: { now: 0 },
    scale,
    registry: { get: (k: string) => (k === LOCAL_SIDE_KEY ? side : undefined) },
    add: {
      text: (x: number, y: number, text: string, style: { fontSize?: string; strokeThickness?: number }) => {
        const t = new FakeText(x, y, text, style);
        made.push(t);
        return t;
      },
      graphics,
    },
  } as unknown as Phaser.Scene;
  const row = new HudLifeRow(scene, { ...newHudFlags(), arcade: true }, () => MODEL);
  const tray = new FoeTray(scene);
  row.createLabels(true);
  const pipLabels = buildParts(scene).pipLabels;
  const gfx = graphics() as Phaser.GameObjects.Graphics;
  /** One Hud frame, in the Hud's order. */
  const frame = (): void => {
    row.followWindow();
    for (const team of [0, 1] as const) {
      const label = row.labels[team];
      if (label) row.setSlimLabel(label, team, NAME, HERO);
    }
    row.matchLifeFormat();
    for (const team of [0, 1] as const) row.drawMeter(gfx, MODEL, team);
    tray.draw(FOE, false, row.labels);
    sizePipLabels(scene, pipLabels);
  };
  frame();
  frame();
  const tops = new Set<unknown>([...row.labels, ...row.meterTexts, ...pipLabels]);
  const boxes = (): Box[] => {
    const trayTexts = made.filter((t) => !tops.has(t) && t.visible && /^(FOE|Vines|Hurricane|Dash)/.test(t.text));
    return [...[...tops].map((t) => t as FakeText), ...trayTexts].map(boxOf);
  };
  const sizes = (): number[] => [...tops].map((t) => (t as FakeText).px);
  const resize = (to: number): void => {
    scale.displaySize.width = to;
    frame();
    frame();
  };
  return { boxes, sizes, resize };
}

const WINDOWS = [1280, 1920, 640] as const;

describe('the top HUD rows in a desktop window', () => {
  for (const side of [0, 1] as const) {
    for (const width of WINDOWS) {
      it(`do not cover each other when the game starts ${String(width)} px wide (side ${String(side)})`, () => {
        const hud = mount(width, side);
        expect(hud.boxes()).toHaveLength(10);
        expect(overlaps(hud.boxes())).toEqual([]);
      });
    }
  }

  for (const from of WINDOWS) {
    for (const to of WINDOWS.filter((w) => w !== from)) {
      it(`take the new window's sizes after ${String(from)} -> ${String(to)} px, and do not cover each other`, () => {
        const hud = mount(from);
        hud.resize(to);
        expect(hud.sizes()).toEqual(mount(to).sizes());
        expect(overlaps(hud.boxes())).toEqual([]);
      });
    }
  }
});
