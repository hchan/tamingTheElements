import { describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { JOIN_IN_ID } from './hud-math';
import { HudNumbers } from './hud-numbers';
import { ArcadeHudModel, CHIP_RECTS_KEY, NUMBER_MERGE_MS, NUMBER_MS, NUMBER_SLOTS, POP_RECTS_KEY, type HudRect } from './arcade-hud';
import type { HudFlags } from './hud-ctx';
import { popCeil, POP_CEIL_FLOOR } from '../fx/pop-lanes';
import { orbRect } from './magic-orbs-view';
import { ORB_RECTS_KEY } from './orb-clear';

const FRAME: HudRect = { x: 0, y: 0, w: 1280, h: 720 };
const NO_HITS = [0, 0];

/** A text stub: setters return the stub; the box size follows the font size and the label length. */
function fakeText() {
  const t = {
    x: 0, y: 0, alpha: 1, visible: true, originX: 0, originY: 0, text: '', size: 24, restyled: 0,
    get displayWidth() { return Math.max(1, t.text.length) * t.size * 0.6; },
    get displayHeight() { return t.size * 1.2; },
    setDepth() { return t; },
    setFontFamily() { return t; },
    setColor() { return t; },
    setStroke() { return t; },
    setShadow() { return t; },
    setFontSize(s: number) { t.size = s; return t; },
    setText(s: string) { t.text = s; t.restyled++; return t; },
    setOrigin(x: number, y: number = x) { t.originX = x; t.originY = y; return t; },
    setPosition(x: number, y: number) { t.x = x; t.y = y; return t; },
    setAlpha(a: number) { t.alpha = a; return t; },
    setVisible(v: boolean) { t.visible = v; return t; },
    destroy() { /* no-op */ },
  };
  return t;
}

function setup() {
  const made: ReturnType<typeof fakeText>[] = [];
  const store = new Map<string, unknown>();
  const scene = {
    add: { text: () => { const t = fakeText(); made.push(t); return t; } },
    registry: { get: (k: string) => store.get(k), set: (k: string, v: unknown) => store.set(k, v) },
    scale: { width: 1280, height: 720 },
  } as unknown as Phaser.Scene;
  const flags = { highContrast: false, reduceMotion: false, showNumbers: true } as HudFlags;
  return { made, store, hud: new HudNumbers(scene, flags), model: new ArcadeHudModel() };
}

const frame = (h: HudNumbers, m: ArcadeHudModel): void => {
  h.collectObstacles(undefined, FRAME);
  h.draw(m, undefined, FRAME, 1, []);
};

describe('HudNumbers setting', () => {
  it('draws nothing and reports no boxes when damage numbers are off', () => {
    const { hud, model, made } = setup();
    model.spawn(600, 300, 7, false, false);
    frame(hud, model);
    expect(hud.boxes()).toHaveLength(1);
    const off = setup();
    (off.hud as unknown as { flags: HudFlags }).flags.showNumbers = false;
    off.model.spawn(600, 300, 7, false, false);
    frame(off.hud, off.model);
    expect(off.made).toHaveLength(0);
    expect(off.hud.boxes()).toHaveLength(0);
    expect(made).toHaveLength(1);
  });
});

const overlaps = (p: HudRect, q: HudRect): boolean => p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h;

describe('HudNumbers and the magic orbs', () => {
  const rows = [orbRect(0), orbRect(1)];
  /** Hits on heroes at the top of the field: the number's floor (NUMBER_TOP) puts it across the orb row. */
  const hitAt = (orbs: boolean, xs: number[]): HudRect[] => {
    const { hud, model, store } = setup();
    if (orbs) store.set(ORB_RECTS_KEY, rows);
    for (const [i, x] of xs.entries()) model.spawn(x, 150, 7, false, i === 1);
    frame(hud, model);
    return hud.boxes();
  };
  /** The one number's box for a hit on each side, under the left and then the right orbs. */
  const sides = (orbs: boolean): HudRect[] => [180, 1100].flatMap((x) => hitAt(orbs, [x]));

  it('with no orbs drawn (the switch off) a number lands exactly where it did', () => {
    const boxes = sides(false);
    // NUMBER_TOP (120) is the box's top, on the orb row.
    expect(boxes.map((b) => [b.x + b.w / 2, b.y])).toEqual([[180, 120], [1100, 120]]);
    expect(boxes.every((b) => rows.some((r) => overlaps(b, r)))).toBe(true);
  });

  it('with orbs drawn the number sits under them, at the same x', () => {
    const boxes = sides(true);
    expect(boxes.map((b) => b.x + b.w / 2)).toEqual([180, 1100]);
    for (const b of boxes) for (const r of rows) expect(overlaps(b, r)).toBe(false);
    expect(boxes.every((b) => b.y >= (rows[0]?.y ?? 0) + (rows[0]?.h ?? 0))).toBe(true);
  });

  it('two numbers on one spot under the orbs do not cover each other', () => {
    const boxes = hitAt(true, [180, 180]);
    const [a, b] = boxes;
    expect(boxes).toHaveLength(2);
    if (!a || !b) return;
    expect(overlaps(a, b)).toBe(false);
    for (const n of boxes) for (const r of rows) expect(overlaps(n, r)).toBe(false);
  });

  it('a number away from the orbs does not move', () => {
    const at = (orbs: boolean): HudRect[] => hitAt(orbs, [640]);
    expect(at(true)).toEqual(at(false));
  });
});

describe('HudNumbers pops', () => {
  it('draws exactly one text per hit event', () => {
    const { hud, model, made } = setup();
    model.spawn(600, 300, 7, false, false);
    frame(hud, model);
    expect(made).toHaveLength(1);
    expect(made[0]?.text).toBe('7');
    expect(hud.boxes()).toHaveLength(1);
  });

  it('does not restyle or add a second pop while the same hit lives on', () => {
    const { hud, model, made } = setup();
    model.spawn(600, 300, 7, false, false);
    frame(hud, model);
    for (let i = 0; i < 10; i++) {
      model.update(20, NO_HITS, NO_HITS);
      frame(hud, model);
    }
    expect(made).toHaveLength(1);
    expect(made[0]?.restyled).toBe(1);
    expect(hud.boxes()).toHaveLength(1);
  });

  it('leaves no stale pop after the number expires', () => {
    const { hud, model, made } = setup();
    model.spawn(600, 300, 7, false, false);
    frame(hud, model);
    model.update(NUMBER_MS + 1, NO_HITS, NO_HITS);
    frame(hud, model);
    expect(hud.boxes()).toHaveLength(0);
    expect(made.filter((t) => t.visible)).toHaveLength(0);
  });

  it('merges a same-spot hit inside the merge window into one pop with the summed label', () => {
    const { hud, model, made } = setup();
    model.spawn(600, 300, 3, false, false);
    frame(hud, model);
    model.update(NUMBER_MERGE_MS / 2, NO_HITS, NO_HITS);
    model.spawn(610, 295, 4, false, false);
    frame(hud, model);
    expect(hud.boxes()).toHaveLength(1);
    expect(made.filter((t) => t.visible).map((t) => t.text)).toEqual(['7']);
  });

  it('restyles a pooled text when a later hit takes its slot (new serial, new label)', () => {
    const { hud, model, made } = setup();
    model.spawn(600, 300, 3, false, false);
    frame(hud, model);
    model.update(NUMBER_MS + 1, NO_HITS, NO_HITS);
    frame(hud, model);
    for (let i = 0; i < NUMBER_SLOTS; i++) {
      model.spawn(40 + i * 75, 300, 9, false, false);
      model.update(1, NO_HITS, NO_HITS);
    }
    frame(hud, model);
    expect(made.some((t) => t.visible)).toBe(true);
    expect(made.every((t) => !t.visible || t.text === '9')).toBe(true);
  });

  // clearOfPops used to ping-pong between two obstacles whose gap is narrower than the number; it now lifts above them.
  it('keeps simultaneous multi-hit pops from overlapping each other', () => {
    const { hud, model } = setup();
    // Same spot, different kinds (plain, scaled, counter): none merge, so all are placed clear of each other.
    model.spawn(640, 360, 3, false, false);
    model.spawn(640, 360, 38, true, false);
    model.spawn(640, 360, 8, false, true);
    model.update(NUMBER_MERGE_MS + 20, NO_HITS, NO_HITS);
    model.spawn(640, 360, 5, false, false);
    frame(hud, model);
    const boxes = hud.boxes();
    expect(boxes.length).toBe(4);
    for (let a = 0; a < boxes.length; a++) {
      for (let b = a + 1; b < boxes.length; b++) {
        const p = boxes[a];
        const q = boxes[b];
        if (p && q) expect(overlaps(p, q), `pop ${String(a)} vs ${String(b)}`).toBe(false);
      }
    }
  });

  /** One digit of a `size` px Georgia Bold number (mean advance 0.626 em), and the sideways space between two boxes. */
  const digit = (size: number): number => 0.626 * size;
  const gapBetween = (a: HudRect, b: HudRect): number => Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w);

  // Measured in seeded fights (damage-number-merge-1227): "14" and "12" 12 px apart on one line for 280 ms, read as "1214".
  it('keeps two grey numbers on one line at least a digit apart', () => {
    const { hud, model } = setup();
    model.spawn(640, 360, 14, true, false);
    frame(hud, model);
    model.update(NUMBER_MERGE_MS + 20, NO_HITS, NO_HITS);
    model.spawn(640, 360, 12, true, false);
    frame(hud, model);
    const [a, b] = hud.boxes();
    expect(a && b).toBeTruthy();
    if (a && b) expect(gapBetween(a, b)).toBeGreaterThanOrEqual(digit(28));
  });

  // Measured: a grey "6" 14 px beside a gold "125" (86 px) for 460 ms.
  it('keeps a grey number at least a digit of the two sizes from a gold one', () => {
    const { hud, model, store } = setup();
    // The "6" box is 16.8 px wide around x 640; the gold box ends 14 px left of it.
    const gold: HudRect = { x: 640 - 8.4 - 14 - 170, y: 300, w: 170, h: 106 };
    store.set(POP_RECTS_KEY, [gold]);
    model.spawn(640, 360, 6, true, false);
    hud.collectObstacles(FRAME, FRAME);
    hud.draw(model, FRAME, FRAME, 1, []);
    const b = hud.boxes()[0];
    expect(b).toBeDefined();
    if (b) expect(gapBetween(b, gold)).toBeGreaterThanOrEqual((digit(28) + digit(86)) / 2);
  });

  it('keeps a number clear of a live white pop', () => {
    const { hud, model, store } = setup();
    model.spawn(640, 360, 7, false, false);
    const pop: HudRect = { x: 560, y: 280, w: 160, h: 100 };
    store.set(POP_RECTS_KEY, [pop]);
    hud.collectObstacles(FRAME, FRAME);
    hud.draw(model, FRAME, FRAME, 1, []);
    expect(hud.popBoxes()).toHaveLength(1);
    const b = hud.boxes()[0];
    expect(b?.w).toBeGreaterThan(0);
    if (b) expect(overlaps(b, pop)).toBe(false);
  });

  it('keeps a lifted number inside the HUD frame when pops stack to the top', () => {
    const { hud, model, store } = setup();
    model.spawn(640, 300, 7, false, false);
    // A full-width wall of pops from the top of the frame to near the bottom: no side fits, so the number is lifted.
    const wall: HudRect[] = [];
    for (let y = 0; y < 700; y += 60) wall.push({ x: 0, y, w: 1280, h: 50 });
    store.set(POP_RECTS_KEY, wall);
    for (let i = 0; i < 3; i++) {
      hud.collectObstacles(FRAME, FRAME);
      hud.draw(model, FRAME, FRAME, 1, []);
    }
    const b = hud.boxes()[0];
    expect(b?.h).toBeGreaterThan(0);
    if (b) {
      expect(b.y).toBeGreaterThanOrEqual(FRAME.y);
      expect(b.y + b.h).toBeLessThanOrEqual(FRAME.y + FRAME.h);
    }
  });
});

describe('HudNumbers near the top of the arena', () => {
  /** `n` grey (combo-scaled) hits on one fighter at `y`, too far apart in time to merge. */
  const greyAt = (y: number, n: number): HudRect[] => {
    const { hud, model } = setup();
    for (let i = 0; i < n; i++) {
      if (i > 0) model.update(NUMBER_MERGE_MS + 10, NO_HITS, NO_HITS);
      model.spawn(640, y, 32, true, false);
      frame(hud, model);
    }
    return hud.boxes();
  };

  // Seen in a real fight: the fourth number was solved above the HUD band, then floored back onto the first one.
  it('does not stack one grey number on another when the floor under the HUD band applies', () => {
    for (const y of [100, 150]) {
      const boxes = greyAt(y, 4);
      expect(boxes).toHaveLength(4);
      for (const [i, p] of boxes.entries()) {
        expect(p.y).toBeGreaterThanOrEqual(120);
        for (const q of boxes.slice(i + 1)) expect(overlaps(p, q), `y ${String(y)}: ${JSON.stringify(p)} on ${JSON.stringify(q)}`).toBe(false);
      }
    }
  });
});

describe('HudNumbers and the join-in prompt', () => {
  /** "Press to join in" at 1280x720, in Hud px (measured in the real game). */
  const PROMPT: HudRect = { x: 579, y: 101, w: 121, h: 47 };

  /** A number hit under the prompt, with the DOM prompt up (`visibility` as join-in-screen.ts sets it) on a half-size canvas. */
  const hitUnderPrompt = (visibility: string, rig = setup()): HudRect[] => {
    const { hud, model } = rig;
    const scene = (hud as unknown as { scene: Record<string, unknown> }).scene;
    scene['game'] = { canvas: { getBoundingClientRect: () => ({ left: 100, top: 50, width: 640, height: 360 }) } };
    scene['scale'] = { width: 1280, height: 720, displaySize: { width: 640, height: 360 } };
    const prompt = { style: { visibility }, getBoundingClientRect: () => ({ left: 100 + PROMPT.x / 2, top: 50 + PROMPT.y / 2, width: PROMPT.w / 2, height: PROMPT.h / 2 }) };
    vi.stubGlobal('document', { getElementById: (id: string) => (id === JOIN_IN_ID ? prompt : null) });
    try {
      model.spawn(640, 100, 32, true, false);
      frame(hud, model);
    } finally {
      vi.unstubAllGlobals();
    }
    return hud.boxes();
  };

  it('keeps a damage number out from behind the prompt', () => {
    const boxes = hitUnderPrompt('');
    expect(boxes).toHaveLength(1);
    expect(overlaps(boxes[0] as HudRect, PROMPT), JSON.stringify(boxes[0])).toBe(false);
  });

  /** The HUD y a word call-out ("CHARGE!") centred at 580 must stay below, read as the pop views read it. */
  const wordCeil = (rig: ReturnType<typeof setup>): number => popCeil(rig.store.get(CHIP_RECTS_KEY) as HudRect[][] | undefined, 520, 640);

  it('keeps the word call-outs under the prompt, and lets them back up once it goes', () => {
    const rig = setup();
    hitUnderPrompt('', rig);
    expect(wordCeil(rig)).toBeGreaterThanOrEqual(PROMPT.y + PROMPT.h);
    hitUnderPrompt('hidden', rig);
    expect(wordCeil(rig)).toBe(POP_CEIL_FLOOR);
  });

  it('leaves the number where it was while the prompt is hidden', () => {
    const [box] = hitUnderPrompt('hidden');
    expect((box?.x ?? 0) + (box?.w ?? 0) / 2).toBe(640);
  });
});

describe('HudNumbers and the top chips', () => {
  /** The NIGHT sky badge and a team status chip, in Hud px (the badge as seen in a real fight). Both are drawn over the numbers. */
  const BADGE: HudRect = { x: 798, y: 142, w: 64, h: 36 };
  const STATUS: HudRect = { x: 300, y: 120, w: 90, h: 26 };

  it.each([
    ['the sky badge', 2, BADGE],
    ['a status chip', 0, STATUS],
  ])('keeps a damage number out from behind %s', (_name, slot, chip) => {
    const { hud, model, store } = setup();
    const all: HudRect[][] = [[], [], []];
    all[slot] = [chip];
    store.set(CHIP_RECTS_KEY, all);
    model.spawn(chip.x + chip.w / 2, chip.y + chip.h, 20, false, false);
    frame(hud, model);
    const [box] = hud.boxes();
    expect(box).toBeDefined();
    if (box) expect(overlaps(box, chip), JSON.stringify(box)).toBe(false);
    // Not one of the pops the probe reports.
    expect(hud.popBoxes()).toHaveLength(0);
  });
});
