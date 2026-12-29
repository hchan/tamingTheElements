import { describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import type { RenderView } from '@core/index';
import {
  ARCADE_WORLD_BASE, ArcadeW, characterId, createMatch, createRenderView, DEFAULT_SIM_FLAGS, EntityFlag, GEM_WORLD_BASE, GemF, GemW,
  SimEventKind, StatusId, step, type SimEvent,
} from '@core/index';

vi.mock('phaser', () => ({ default: {} }));
vi.mock('../boot/viewport', () => ({ LOGICAL_WIDTH: 1280, LOGICAL_HEIGHT: 720, phoneBoost: () => 1, crisp: (_s: unknown, st: unknown) => st }));

import { HudStatusChips } from './hud-status-chips';
import { BUFF_SLOT, FRIENDLY_COLOR, HOSTILE_COLOR, HC_FRIENDLY_COLOR } from './buffs';
import { CHIP_RECTS_KEY } from './arcade-hud';
import { GEM_CHIP_WORD, GEMS_REGISTRY_KEY } from './gem-buff-chip';
import { newHudFlags } from './hud-ctx';
import { mainBar, sideOffset, type HudCharacter } from './bars';
import type { HudRect } from './arcade-hud';
import { CC_STARTED_KIND, CcDrTracker } from './cc-dr-tracker';

type Call = [string, ...number[]];

/** A Graphics recorder: every drawing call is logged by name with its numeric args. */
function fakeGfx(): { gfx: Phaser.GameObjects.Graphics; calls: Call[] } {
  const calls: Call[] = [];
  const gfx: unknown = new Proxy({}, { get: (_t, name: string) => (...args: number[]) => { calls.push([name, ...args]); return gfx; } });
  return { gfx: gfx as Phaser.GameObjects.Graphics, calls };
}

interface St { id: number; startTick: number; expireTick: number }
const view = (tick: number, sts: St[]): RenderView =>
  ({ tick, forEachStatus: (_id: number, fn: (s: St) => void) => { sts.forEach(fn); } }) as unknown as RenderView;

function make(highContrast = false) {
  const removed: string[] = [];
  const scene = { registry: { remove: (k: string) => { removed.push(k); } } } as unknown as Phaser.Scene;
  const flags = { ...newHudFlags(), highContrast };
  const chips = new HudStatusChips(scene, flags, { label: () => undefined });
  return { chips, removed };
}

const hero = { id: 0 } as unknown as HudCharacter;
const hostile: St = { id: StatusId.burning, startTick: 0, expireTick: 10 };
const friendly: St = { id: StatusId.adrenaline, startTick: 0, expireTick: 10 };

function draw(s: St[], tick = 1, hc = false): Call[] {
  const { gfx, calls } = fakeGfx();
  make(hc).chips.drawLegacyBuffs(gfx, view(tick, s), hero, 0);
  return calls;
}

describe('HudStatusChips.drawLegacyBuffs', () => {
  it('draws one outline per status, left to right', () => {
    const rects = draw([hostile, friendly]).filter((c) => c[0] === 'strokeRect');
    expect(rects).toHaveLength(2);
    expect(rects[1]?.[1]).toBe((rects[0]?.[1] ?? 0) + BUFF_SLOT);
  });

  it('drains the fill by the elapsed fraction', () => {
    const calls = draw([{ id: StatusId.burning, startTick: 0, expireTick: 100 }], 25);
    const fill = calls.find((c) => c[0] === 'fillRect');
    const stroke = calls.find((c) => c[0] === 'strokeRect');
    expect(fill?.[4]).toBe(BUFF_SLOT * 0.75);
    expect(fill?.[2]).toBe((stroke?.[2] ?? 0) + BUFF_SLOT * 0.25);
  });

  it('colours hostile red, friendly green and high-contrast friendly blue', () => {
    const colour = (s: St, hc: boolean): number | undefined => draw([s], 1, hc).find((c) => c[0] === 'fillStyle')?.[1];
    expect(colour(hostile, false)).toBe(HOSTILE_COLOR);
    expect(colour(friendly, false)).toBe(FRIENDLY_COLOR);
    expect(colour(friendly, true)).toBe(HC_FRIENDLY_COLOR);
  });

  it('uses a plus for a buff and a cross for a debuff', () => {
    const lines = (s: St): Call[] => draw([s]).filter((c) => c[0] === 'lineBetween');
    const plus = lines(friendly);
    const cross = lines(hostile);
    expect(plus).toHaveLength(2);
    expect(plus[0]?.[2]).toBe(plus[0]?.[4]); // horizontal bar
    expect(cross[0]?.[2]).not.toBe(cross[0]?.[4]); // diagonal
  });

  it('high contrast outlines with a 2 px white line, normal with 1 px dark', () => {
    expect(draw([hostile], 1, true).find((c) => c[0] === 'lineStyle')).toEqual(['lineStyle', 2, 0xffffff, 1]);
    expect(draw([hostile], 1, false).find((c) => c[0] === 'lineStyle')).toEqual(['lineStyle', 1, 0x111111, 1]);
  });

  it('puts the row under the health words, however many lines they wrap to, and never over them', () => {
    // Name, element, "HP 100%", "OK", "cap 100%": the words end well below the old fixed row (y 75), which crossed "OK".
    const words = { y: 22, height: 96 };
    for (const team of [0, 1]) {
      const { gfx, calls } = fakeGfx();
      const chips = new HudStatusChips({} as Phaser.Scene, newHudFlags(), { label: () => words as unknown as Phaser.GameObjects.Text });
      chips.drawLegacyBuffs(gfx, view(1, [friendly]), hero, team);
      const box = calls.find((c) => c[0] === 'strokeRect');
      expect(box?.[2]).toBeGreaterThan(words.y + words.height);
      expect(box?.[1]).toBe(mainBar(sideOffset(team)).minX);
    }
  });

  it('draws nothing without statuses', () => {
    expect(draw([])).toEqual([]);
  });
});

describe('HudStatusChips.destroy', () => {
  it('removes the published chip rects and tolerates an empty pool', () => {
    const { chips, removed } = make();
    expect(() => { chips.destroy(); }).not.toThrow();
    expect(removed).toEqual([CHIP_RECTS_KEY]);
  });
});

describe('HudStatusChips DR feed (cc-dr-hud-feed-wiring)', () => {
  const drView = (tick: number): RenderView => ({ tick, forEachStatus: () => undefined, actionBar: () => undefined, arcade: () => undefined }) as unknown as RenderView;
  function drawKeys(tracker: CcDrTracker | undefined, tick: number): string[] {
    const text: unknown = new Proxy({ height: 12 }, { get: (t, n: string) => (n in t ? (t as Record<string, unknown>)[n] : () => text) });
    const store = new Map<string, unknown>();
    const scene = { registry: { get: (k: string) => store.get(k), set: (k: string, v: unknown) => store.set(k, v), remove: () => undefined }, add: { text: () => text } } as unknown as Phaser.Scene;
    const chips = new HudStatusChips(scene, newHudFlags(), { label: () => undefined, dr: () => tracker });
    chips.drawStatusChips(fakeGfx().gfx, drView(tick), 0, hero, 0, false);
    return ((store.get(CHIP_RECTS_KEY) as HudRect[][] | undefined)?.[0] ?? []).map(() => 'chip');
  }
  it('a ccStarted event yields a DR chip after the feed, and reset clears it', () => {
    const tracker = new CcDrTracker();
    tracker.onEvent({ kind: CC_STARTED_KIND, tick: 10, id: 0, cc: 1, ticks: 50, level: 0 });
    expect(drawKeys(tracker, 20)).toHaveLength(1);
    tracker.reset();
    expect(drawKeys(tracker, 20)).toHaveLength(0);
    expect(drawKeys(undefined, 20)).toHaveLength(0);
  });
});

describe('HudStatusChips gem power-up chip', () => {
  /** A real 2v2 on a fire stage, stepped until team 0's fighter has taken a gem (held on it by a state edit). */
  function teamFightWithGem() {
    const hero = (name: string) => ({ character: characterId(name), xp: 1 });
    const world = createMatch({
      simVersion: 0, seed: 5, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
      p1: [hero('fiara'), hero('pax')], p2: [hero('pax'), hero('fiara')],
    }, true);
    const s = world.state;
    const view = createRenderView(world);
    let active: HudCharacter | undefined;
    view.forEachCharacter((c) => {
      if (c.team === 0 && (c.flags & EntityFlag.benched) === 0) active = { id: c.id, element: c.element } as unknown as HudCharacter;
    });
    if (!active) throw new Error('no fighter');
    for (let t = 0; t < 600; t++) {
      s.arcade[ARCADE_WORLD_BASE + ArcadeW.stage] = 1;
      if ((s.gems[GEM_WORLD_BASE + GemW.placed] ?? 0) !== 0) {
        s.x[active.id] = (s.gems[GemF.x] ?? 0) - 40;
        s.y[active.id] = (s.gems[GemF.y] ?? 0) - 40;
      }
      const events: readonly SimEvent[] = step(world, [0, 0]);
      if (events.some((e) => e.kind === SimEventKind.gemTaken)) return { world, view, active };
    }
    throw new Error('no gem taken');
  }

  it('shows the chip in a team fight, where the side has a bench', () => {
    const { world, view, active } = teamFightWithGem();
    const words: string[] = [];
    const text: unknown = new Proxy({ height: 12, width: 40 }, {
      get: (t, n: string) => (n in t ? (t as Record<string, unknown>)[n] : (arg: unknown) => { if (n === 'setText') words.push(String(arg)); return text; }),
    });
    const store = new Map<string, unknown>([[GEMS_REGISTRY_KEY, () => world.state.gems]]);
    const scene = { registry: { get: (k: string) => store.get(k), set: (k: string, v: unknown) => store.set(k, v), remove: () => undefined }, add: { text: () => text } } as unknown as Phaser.Scene;
    new HudStatusChips(scene, newHudFlags(), { label: () => undefined }).drawStatusChips(fakeGfx().gfx, view, 0, active, 0, true);
    const gemWords = Object.values(GEM_CHIP_WORD);
    expect(words.filter((w) => gemWords.some((g) => w.includes(g)))).toHaveLength(1);
  });
});
