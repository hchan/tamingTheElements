import type Phaser from 'phaser';
import { describe, expect, it, vi } from 'vitest';
import type { AssistTeamView } from '@core/index';
import type { ArcadeHudModel } from './arcade-hud';
import { AssistIndicator } from './assist-indicator';
import type { HudCharacter } from './bars';
import type { CcDrTracker } from './cc-dr-tracker';
import { FoeTray, FOE_COOLING_COLOR } from './foe-tray';
import { HudClassicRow } from './hud-classic-row';
import { newHudFlags } from './hud-ctx';
import { HudLifeRow } from './hud-life-row';
import { HudStatusChips } from './hud-status-chips';
import { MagicOrbsView } from './magic-orbs-view';

vi.mock('phaser', () => ({ default: {} }));
vi.mock('../boot/viewport', () => ({ LOGICAL_WIDTH: 1280, LOGICAL_HEIGHT: 720, phoneBoost: () => 1, coreDisplayWidth: () => 1280, crisp: (_s: unknown, st: unknown) => st }));

/** Frames drawn with nothing changing. */
const FRAMES = 60;

/**
 * A scene whose texts count their redraws the way Phaser 4 makes them: `setColor` redraws (and uploads) on every call,
 * `setText` and `setFontSize` only for a new value. A text's width follows its words and size.
 */
function fakes() {
  const count = { redraws: 0 };
  const colors: string[] = [];
  const text = (): Phaser.GameObjects.Text => {
    let words = '';
    let px = 12;
    const o: unknown = new Proxy({}, {
      get(_t, key: string) {
        if (key === 'text') return words;
        if (key === 'width') return words.length * px * 0.6;
        if (key === 'height') return px * 1.2;
        if (key === 'setText') return (s: string) => { if (s !== words) { words = s; count.redraws++; } return o; };
        if (key === 'setFontSize') return (n: number) => { if (n !== px) { px = n; count.redraws++; } return o; };
        if (key === 'setColor') return (c: string) => { colors.push(c); count.redraws++; return o; };
        return () => o;
      },
    });
    return o as Phaser.GameObjects.Text;
  };
  const gfx: unknown = new Proxy({}, { get: () => () => gfx });
  const store = new Map<string, unknown>();
  const scene = {
    time: { now: 0 },
    scale: { width: 1280, height: 720, displaySize: { width: 1280, height: 720 } },
    registry: { get: (k: string) => store.get(k), set: (k: string, v: unknown) => store.set(k, v), remove: (k: string) => store.delete(k) },
    add: { text, graphics: () => gfx },
  } as unknown as Phaser.Scene;
  /** Redraws over `FRAMES` repeats of the same frame, after it was drawn once. */
  const idle = (frame: () => void): number => {
    frame();
    count.redraws = 0;
    for (let i = 0; i < FRAMES; i++) frame();
    return count.redraws;
  };
  return { scene, gfx: gfx as Phaser.GameObjects.Graphics, idle, colors };
}

describe('a HUD frame with nothing new redraws no text', () => {
  it('foe tray, and a new colour is still written', () => {
    const f = fakes();
    const tray = new FoeTray(f.scene);
    const chips = (left: number) => [{ name: 'Dash', left }] as unknown as Parameters<FoeTray['draw']>[0];
    const ready = chips(0);
    expect(f.idle(() => { tray.draw(ready, false); })).toBe(0);
    tray.draw(chips(50), false);
    expect(f.colors).toContain(FOE_COOLING_COLOR);
  });

  it('the assist chips', () => {
    const f = fakes();
    const chips = new AssistIndicator(f.scene);
    const ready: AssistTeamView = { phase: 0, readyIn: 0, assistant: -1, pressPending: false };
    expect(f.idle(() => { chips.draw([ready, ready], false); })).toBe(0);
  });

  it('magic orbs', () => {
    const f = fakes();
    const orbs = new MagicOrbsView(f.scene);
    expect(f.idle(() => { orbs.draw([2000, 1000], false); })).toBe(0);
  });

  it('the SUPER labels', () => {
    const f = fakes();
    const model = { meters: [{ value: 100, full: 0 }, { value: 0, full: 0 }] } as unknown as ArcadeHudModel;
    const row = new HudLifeRow(f.scene, { ...newHudFlags(), arcade: true }, () => model);
    expect(f.idle(() => { row.drawMeter(f.gfx, model, 0); row.drawMeter(f.gfx, model, 1); })).toBe(0);
  });

  it('the bench regen words', () => {
    const f = fakes();
    const row = new HudClassicRow(f.scene, newHudFlags());
    const hero = { id: 1, hp: 50, maxHp: 100, restCap: 100, dead: false, benched: true } as unknown as HudCharacter;
    expect(f.idle(() => { row.drawRegenText(0, 0, hero); })).toBe(0);
  });

  it('a status chip whose words are too long for it is fitted once, not every frame', () => {
    const f = fakes();
    const immune = { state: () => ({ level: 2, ticksLeft: 200 }) } as unknown as CcDrTracker;
    const chips = new HudStatusChips(f.scene, newHudFlags(), { label: () => undefined, dr: () => immune });
    const view = { tick: 500, forEachStatus: () => undefined, actionBar: () => undefined, arcade: () => undefined } as never;
    expect(f.idle(() => { chips.drawStatusChips(f.gfx, view, 0, { id: 0 } as unknown as HudCharacter, 0, false); })).toBe(0);
  });
});
