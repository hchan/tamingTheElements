import type Phaser from 'phaser';
import { describe, expect, it, vi } from 'vitest';
import { CAPTURE_HEALTH_FRACTION, Cmd, RoundPhase, StatusId, type Command, type RenderActionBar, type RenderView } from '@core/index';
import { ACTION_ICON, ACTION_SHEET, BAR_Y, CAPTURE_NOTICE_TICKS, SLOT_SIDE, slotX } from './action-bar';
import { ActionBarView, type ScreenBox } from './action-bar-view';
import { readoutTop } from './bar-groups';
import { stunLineOf } from './stun-call-spot';
import { PANEL_W, PANEL_X } from './hud-chrome';
import { hudFrame } from './arcade-hud';
import { elementalEffect } from '../platform/ability-text';

const motion = vi.hoisted(() => ({ reduced: false, contrast: false }));
vi.mock('../platform/a11y/prefs', () => ({ getPrefs: () => ({ reduceMotion: motion.reduced, highContrast: motion.contrast }) }));

/** A recording stand-in for a Phaser game object: setters keep state, drawing calls are logged by name. */
interface Fake {
  text: string;
  visible: boolean;
  x: number;
  y: number;
  scaleX: number;
  displayW: number;
  destroyed: boolean;
  calls: string[];
  texture: { key: string };
  frame: { name: string };
  [k: string]: unknown;
}

function fakeObject(): Fake {
  const o: Fake = { text: '', visible: true, x: 0, y: 0, scaleX: 1, displayW: 0, destroyed: false, calls: [], texture: { key: '__DEFAULT' }, frame: { name: '__BASE' } };
  const log = (n: string) => (): Fake => { o.calls.push(n); return o; };
  for (const n of ['setOrigin', 'setDepth', 'setFontSize', 'fillStyle', 'lineStyle', 'lineBetween', 'fillRect', 'fillRoundedRect', 'strokeRoundedRect', 'strokeRect',
    'fillTriangle', 'strokeCircle', 'beginPath', 'moveTo', 'lineTo', 'closePath', 'fillPath', 'arc', 'strokePath', 'strokeEllipse', 'fillCircle', 'strokeCircle']) o[n] = log(n);
  o['clear'] = (): Fake => { o.calls.length = 0; return o; };
  o['setText'] = (t: string): Fake => { o.text = t; return o; };
  o['setColor'] = (): Fake => o;
  o['setDepth'] = (d: number): Fake => { o['depth'] = d; return o; };
  o['setVisible'] =(v: boolean): Fake => { o.visible = v; return o; };
  o['setPosition'] = (x: number, y: number): Fake => { o.x = x; o.y = y; return o; };
  o['setScale'] = (s: number): Fake => { o.scaleX = s; return o; };
  o['setDisplaySize'] = (w: number): Fake => { o.displayW = w; return o; };
  o['setTexture'] = (k: string, f: string): Fake => { o.texture = { key: k }; o.frame = { name: f }; return o; };
  o['destroy'] = (): void => { o.destroyed = true; };
  return o;
}

/** The only Scene cast in this file: the tests pass partial stubs. */
function asScene(stub: object): Phaser.Scene {
  return stub as unknown as Phaser.Scene;
}

type PointerFn = (p: { x: number; y: number; worldX: number; worldY: number; button?: number }) => void;

function rig(opts: { bar: RenderActionBar | undefined; styled?: boolean; place?: () => ScreenBox; width?: number; haveTexture?: boolean; arcade?: unknown; statuses?: { id: number; startTick: number; expireTick: number }[]; cam?: { zoom: number; scrollX: number; scrollY: number; width: number; height: number }; foe?: string; registry?: Map<string, unknown> }) {
  const gfx: Fake[] = [];
  const images: Fake[] = [];
  const texts: Fake[] = [];
  let handler: PointerFn | undefined;
  let mover: PointerFn | undefined;
  let offCalled = false;
  const frames = new Map<string, [number, number, number, number]>();
  const state = { bar: opts.bar };
  const canvas = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280 }) };
  const scene = asScene({
    game: { canvas, registry: { get: (k: string) => opts.registry?.get(k) } },
    // Height 720 x the resolution; the canvas is drawn 1:1 in CSS px (1280 wide, or the wide view's width).
    scale: { width: opts.width ?? 1280, height: opts.cam?.height ?? ((opts.width ?? 1280) * 720) / 1280, displaySize: { width: ((opts.width ?? 1280) * 720) / (opts.cam?.height ?? ((opts.width ?? 1280) * 720) / 1280) } },
    cameras: { main: opts.cam ?? { zoom: 1, scrollX: 0, scrollY: 0, width: 1280, height: 720 } },
    add: {
      graphics: () => { const g = fakeObject(); gfx.push(g); return g; },
      image: () => { const g = fakeObject(); images.push(g); return g; },
      text: (_x: number, _y: number, t: string) => { const g = fakeObject(); g.text = t; texts.push(g); return g; },
    },
    textures: {
      exists: () => opts.haveTexture !== false,
      get: () => ({ has: (n: string) => frames.has(n), add: (n: string, _i: number, ...r: [number, number, number, number]) => { frames.set(n, r); } }),
    },
    input: {
      on: (e: string, f: PointerFn) => { if (e === 'pointerdown') handler = f; else if (e === 'pointermove') mover = f; },
      off: (e: string, f: PointerFn) => { if (e === 'pointerdown' && f === handler) { offCalled = true; handler = undefined; } },
    },
  });
  const emitted: Command[] = [];
  const view = { tick: 100, forEachCharacter: (f: (c: { team: number; sprite: string }) => void) => { f({ team: 0, sprite: 'fire' }); f({ team: 1, sprite: opts.foe ?? 'air' }); }, actionBar: () => state.bar, arcade: () => opts.arcade, forEachStatus: (_id: number, f: (s: { id: number; startTick: number; expireTick: number }) => void) => { (opts.statuses ?? []).forEach(f); } } as unknown as RenderView;
  const v = new ActionBarView(scene, view, (c) => { emitted.push(c); }, 0, undefined, opts.styled ?? false, opts.place);
  return {
    v, gfx, images, texts, emitted, frames, state, scene, view,
    click: (x: number, y: number, world = { x, y }, button = 0): void => { handler?.({ x, y, worldX: world.x, worldY: world.y, button }); },
    hover: (x: number, y: number): void => { mover?.({ x, y, worldX: x, worldY: y }); },
    hasHandler: (): boolean => handler !== undefined,
    offCalled: (): boolean => offCalled,
  };
}

const bar = (over: Partial<RenderActionBar> = {}): RenderActionBar => ({
  tick: 100,
  abilities: [
    { sprite: 'adrenaline', readyTick: 0, cooldownTicks: 50 },
    { sprite: 'air', readyTick: 125, cooldownTicks: 49 },
  ],
  capture: undefined,
  swaps: [{ sprite: 'curomo', dead: true }],
  swapReadyTick: 100,
  swapCooldownTicks: 250,
  trap: undefined,
  elemental: undefined,
  ...over,
});

const mid = (i: number): { x: number; y: number } => ({ x: slotX(i) + SLOT_SIDE / 2, y: BAR_Y + SLOT_SIDE / 2 });

describe('ActionBarView', () => {
  it('takes up high contrast slot frames when the system setting comes on during a fight', () => {
    const r = rig({ bar: bar() });
    const widths: number[] = [];
    const g = r.gfx[1] as unknown as Record<string, unknown>;
    g['lineStyle'] = (w: number, color: number): unknown => { if (color === 0xffffff) widths.push(w); return g; };
    r.v.update();
    expect(widths).not.toContain(4);
    motion.contrast = true;
    for (let i = 0; i < 30; i++) r.v.update();
    motion.contrast = false;
    expect(widths).toContain(4);
  });

  it('draws one slot per ability and swap with key labels, and shades a cooling or disabled slot', () => {
    const r = rig({ bar: bar() });
    r.v.update();
    expect(r.v.currentSlots.map((s) => s.kind)).toEqual(['ability', 'ability', 'swap']);
    expect(r.texts.map((t) => t.text)).toEqual(['1', '2', '9']);
    const [back, g] = r.gfx;
    // slot 1 is cooling, slot 2 is a dead swap: two shaded polygons; slot 0 is ready.
    expect(g?.calls.filter((c) => c === 'fillPath')).toHaveLength(2);
    expect(g?.calls.filter((c) => c === 'strokeRect')).toHaveLength(3);
    expect(back?.calls).not.toContain('fillRoundedRect');
  });

  it('sizes icons by the manifest frame and registers the frame once', () => {
    const r = rig({ bar: bar() });
    r.v.update();
    r.v.update();
    expect(r.frames.get('icon')).toEqual([0, 0, 52, 53]);
    const first = r.images[0];
    expect(first?.texture.key).toBe('sprite:adrenaline');
    expect(first?.visible).toBe(true);
    expect(first?.displayW).toBeCloseTo(75.547, 3);
    expect(first?.displayW).toBeLessThanOrEqual(SLOT_SIDE);
  });

  it('hides an icon whose texture is not loaded; the trap box wears its sheet cell, not a drawn glyph', () => {
    const none = rig({ bar: bar(), haveTexture: false });
    none.v.update();
    expect(none.images.length).toBeGreaterThan(0);
    expect(none.images.every((i) => !i.visible)).toBe(true);
    const trap = rig({ bar: bar({ trap: { readyTick: 100, cooldownTicks: 500, count: 1, max: 2 } }) });
    trap.v.update();
    expect(trap.images[3]?.visible).toBe(true);
    expect(trap.images[3]?.texture.key).toBe(ACTION_SHEET);
    expect(trap.images[3]?.frame.name).toBe(`a${String(ACTION_ICON.trap)}`);
    expect(trap.texts[3]?.text).toBe('3\nTrap 1/2');
    expect(trap.gfx[1]?.calls).not.toContain('strokeCircle');
  });

  it('styled mode paints a panel, rounded frames and an outline per slot', () => {
    const r = rig({ bar: bar(), styled: true });
    r.v.update();
    const [back, g] = r.gfx;
    expect(back?.calls).toContain('fillRect');
    expect(back?.calls.filter((c) => c === 'fillRoundedRect')).toHaveLength(3);
    // a frame plus a key-badge outline per slot
    expect(g?.calls.filter((c) => c === 'strokeRoundedRect')).toHaveLength(6);
    expect(g?.calls).toContain('lineBetween');
  });

  it('styled panel spans the whole HUD camera frame on the widest view, not only 0..1280', () => {
    const r = rig({ bar: bar(), styled: true });
    const rects: { x: number; w: number }[] = [];
    const back = r.gfx[0] as unknown as Record<string, unknown>;
    back['fillRect'] = (x: number, _y: number, w: number): unknown => { if (w >= 1280) rects.push({ x, w }); return back; };
    r.v.update();
    const wide = hudFrame(1558);
    expect(rects.length).toBe(2);
    for (const q of rects) {
      expect(q.x).toBe(PANEL_X);
      expect(q.w).toBe(PANEL_W);
      expect(q.x).toBeLessThanOrEqual(wide.x);
      expect(q.x + q.w).toBeGreaterThanOrEqual(wide.x + wide.w);
    }
  });

  it('styled mode puts the key in a corner badge and the words in a separate strip, with an element-coloured frame', () => {
    const r = rig({ bar: bar({ trap: { readyTick: 100, cooldownTicks: 500, count: 1, max: 2 } }), styled: true });
    r.v.update();
    const keys = r.texts.filter((t, n) => n % 2 === 0).map((t) => t.text);
    const words = r.texts.filter((t, n) => n % 2 === 1).map((t) => t.text);
    expect(keys.slice(0, 3)).toEqual(['1', '2', '9']);
    expect(words.slice(0, 3)).toEqual(['Attack', 'Special', 'Tag']);
    expect(words[3]).toBe('Trap 1/2');
    expect(r.texts.length).toBeGreaterThanOrEqual(8);
    expect(r.texts.every((t) => !t.text.includes('\n'))).toBe(true);
    expect(r.gfx[1]?.calls).toContain('fillRoundedRect');
  });

  it('a click on a ready slot emits its command; a dead swap and an off-bar click emit nothing', () => {
    const r = rig({ bar: bar() });
    r.v.update();
    r.click(mid(0).x, mid(0).y);
    r.click(mid(1).x, mid(1).y);
    expect(r.emitted).toEqual([Cmd.primary, Cmd.secondary]);
    r.click(mid(2).x, mid(2).y);
    r.click(mid(0).x, 10);
    expect(r.emitted).toHaveLength(2);
  });

  it('a right or middle click on a slot sends nothing', () => {
    const r = rig({ bar: bar() });
    r.v.update();
    r.click(mid(0).x, mid(0).y, mid(0), 2);
    r.click(mid(0).x, mid(0).y, mid(0), 1);
    expect(r.emitted).toEqual([]);
  });

  it('with a panned camera the click uses the screen position in logical px, not the world position', () => {
    const r = rig({ bar: bar(), width: 2560, place: () => ({ x: 500, y: 300, scale: 2 }) });
    r.v.update();
    const m = mid(0);
    r.click(m.x * 2, m.y * 2, { x: 9999, y: 9999 });
    expect(r.emitted).toEqual([Cmd.primary]);
  });

  it('applies the screen box to the graphics and labels every update', () => {
    let box: ScreenBox = { x: 10, y: 20, scale: 0.5 };
    const r = rig({ bar: bar(), place: () => box });
    r.v.update();
    expect([r.gfx[1]?.x, r.gfx[1]?.y, r.gfx[1]?.scaleX]).toEqual([10, 20, 0.5]);
    expect(r.texts[0]?.x).toBeCloseTo(10 + (slotX(0) + 2) * 0.5);
    box = { x: 0, y: 0, scale: 1 };
    r.v.update();
    expect(r.gfx[1]?.x).toBe(0);
  });

  it('shows the capture hint during the first 10 s only, then hides it', () => {
    const cap = { sprite: 'air', readyTick: 0, cooldownTicks: 10, capturable: true };
    const r = rig({ bar: bar({ tick: 5, capture: cap }) });
    r.v.update();
    const hint = r.texts[r.texts.length - 1];
    expect(hint?.visible).toBe(true);
    // capturable() is health <= max * CAPTURE_HEALTH_FRACTION, so the words are "or less".
    expect(hint?.text).toBe(`Snag unlocked! Press C when the enemy is at ${String(CAPTURE_HEALTH_FRACTION * 100)}% health or less`);
    r.state.bar = bar({ tick: CAPTURE_NOTICE_TICKS, capture: cap });
    r.v.update();
    expect(hint?.visible).toBe(false);
  });

  it('offers no Snag against Eternal Void, which can never be snagged: no hint and no ready highlight', () => {
    const cap = { sprite: 'air', readyTick: 0, cooldownTicks: 10, capturable: true };
    const boss = rig({ bar: bar({ tick: 5, capture: cap }), foe: 'eternalVoid' });
    boss.v.update();
    expect(boss.texts.some((t) => t.visible && t.text.startsWith('Snag unlocked!'))).toBe(false);
    expect(boss.v.currentSlots.find((s) => s.kind === 'capture')?.highlight).toBe(false);
    const other = rig({ bar: bar({ tick: 5, capture: cap }), foe: 'air' });
    other.v.update();
    expect(other.texts.some((t) => t.visible && t.text.startsWith('Snag unlocked!'))).toBe(true);
    expect(other.v.currentSlots.find((s) => s.kind === 'capture')?.highlight).toBe(true);
  });

  it('keeps Player 2\'s strip off the result card: it steps aside while the card is up and returns after', () => {
    const registry = new Map<string, unknown>();
    const r = rig({ bar: bar(), registry });
    const p2 = new ActionBarView(r.scene, r.view, () => undefined, 1, undefined, false, undefined, true);
    p2.update();
    expect(p2.currentSlots.length).toBeGreaterThan(0);
    registry.set('tte.resultUp', true);
    p2.update();
    r.v.update();
    expect(p2.currentSlots).toEqual([]);
    expect(r.v.currentSlots.length).toBeGreaterThan(0); // Player 1's bar sits below the card and stays
    registry.set('tte.resultUp', false);
    p2.update();
    expect(p2.currentSlots.length).toBeGreaterThan(0);
  });

  it('hides leftover slot objects when the bar shrinks or disappears, and draws nothing without a bar', () => {
    const r = rig({ bar: bar() });
    r.v.update();
    r.state.bar = bar({ abilities: [{ sprite: 'air', readyTick: 0, cooldownTicks: 1 }], swaps: [] });
    r.v.update();
    expect(r.images.map((i) => i.visible)).toEqual([true, false, false]);
    expect(r.texts.map((t) => t.visible)).toEqual([true, false, false]);
    r.state.bar = undefined;
    r.v.update();
    expect(r.v.currentSlots).toEqual([]);
    expect(r.gfx[1]?.calls).toEqual([]);
    r.click(mid(0).x, mid(0).y);
    expect(r.emitted).toEqual([]);
  });

  it('screenSlots stay relative to the central 1280 box in the wide view', () => {
    // 1642 logical px wide at resolution 1.5 (an 844x370 phone box): 181 px of extra arena each side of the box.
    const w = 1642 * 1.5;
    const r = rig({ bar: bar(), width: w, cam: { zoom: 1.5, scrollX: 640 - w / 2, scrollY: 360 - 540, width: w, height: 1080 } });
    r.v.update();
    expect(r.v.screenSlots()[0]).toEqual({ x: slotX(0), y: BAR_Y + 1, size: SLOT_SIDE });
    r.v.destroy();
  });

  it('screenSlots maps slots through the camera and destroy releases everything', () => {
    const r = rig({ bar: bar() });
    r.v.update();
    const s = r.v.screenSlots();
    expect(s).toHaveLength(3);
    expect(s[0]).toEqual({ x: slotX(0), y: BAR_Y + 1, size: SLOT_SIDE });
    expect(r.hasHandler()).toBe(true);
    r.v.destroy();
    expect(r.offCalled()).toBe(true);
    expect([...r.gfx, ...r.images, ...r.texts].every((o) => o.destroyed)).toBe(true);
  });
});

describe('one cooldown renderer for every kind of box', () => {
  const ar = (over: Record<string, unknown> = {}) => ({
    meter: [0, 0], weatherCharge: [0, 0], active: (t: number) => (t === 0 ? 1 : -1), heroId: () => 'pax', guard: () => 0, guarding: () => false, dashIn: () => 15, chargeIn: () => 150, phase: RoundPhase.fight, stunned: () => false, runBreakReady: () => false, swapBlock: () => 0, rooted: () => false, ...over,
  });
  const cooling = bar({
    abilities: [{ sprite: 'adrenaline', readyTick: 125, cooldownTicks: 50 }, { sprite: 'air', readyTick: 125, cooldownTicks: 50 }],
    capture: { sprite: 'c', readyTick: 125, cooldownTicks: 50, capturable: true },
    swaps: [{ sprite: 'x', dead: false }],
    swapReadyTick: 125, swapCooldownTicks: 50,
    trap: { readyTick: 125, cooldownTicks: 50, count: 0, max: 2 },
    elemental: { name: 'Ember', kind: 1, readyTick: 125, cooldownTicks: 50, activeUntil: 0 },
  });

  it('shades every kind at half progress with the identical path and alpha (only the position differs)', () => {
    const r = rig({ bar: cooling, arcade: ar({ meter: [750, 0], weatherCharge: [0, 0], dashIn: () => 15, chargeIn: () => 150 }) });
    r.v.update();
    const slots = r.v.currentSlots;
    expect(new Set(slots.map((s) => s.kind)).size).toBeGreaterThanOrEqual(8);
    const g = r.gfx[1];
    const fills = (g?.calls ?? []).filter((c) => c === 'fillPath');
    // every box that is cooling (progress < 1) got exactly one fill through the one drawer
    expect(fills.length).toBe(slots.filter((s) => s.progress < 1 || s.disabled).length);
    expect(fills.length).toBeGreaterThan(8);
  });

  it('flashes a box that comes back ready, but not because a tag put another hero in play', () => {
    const rects = (next: number): number => {
      let hero = 1;
      const r = rig({ bar: cooling, arcade: ar({ active: () => hero }) });
      r.v.update();
      hero = next;
      r.state.bar = { ...cooling, abilities: cooling.abilities.map((a) => ({ ...a, readyTick: 0 })) };
      r.v.update();
      return (r.gfx[1]?.calls ?? []).filter((c) => c === 'fillRect').length;
    };
    expect(rects(1) - rects(2)).toBe(2);
  });
});

describe('silence banner (cast-lock)', () => {
  const ar = (over: Record<string, unknown> = {}) => ({
    meter: [0, 0], weatherCharge: [0, 0], active: (t: number) => (t === 0 ? 1 : -1), heroId: () => 'pax', guard: () => 0, guarding: () => false, dashIn: () => 0, chargeIn: () => 0, phase: RoundPhase.fight, stunned: () => false, runBreakReady: () => false, swapBlock: () => 0, rooted: () => false, stunLeft: () => 0, ...over,
  });
  const silenced = [{ id: StatusId.silenced, startTick: 80, expireTick: 130 }];
  const banner = (r: ReturnType<typeof rig>): string | undefined => r.texts.find((t) => t.visible && /SILENCED|Stunned/.test(t.text))?.text;
  it('shows SILENCED with the seconds left while silenced', () => {
    const r = rig({ bar: bar(), arcade: ar(), statuses: silenced });
    r.v.update();
    expect(banner(r)).toBe('SILENCED 0.6s');
  });
  it('shows no banner without a silence', () => {
    const r = rig({ bar: bar(), arcade: ar(), statuses: [{ id: StatusId.dazed, startTick: 80, expireTick: 130 }] });
    r.v.update();
    expect(banner(r)).toBeUndefined();
  });
  it('local two-player puts the line above Player 2\'s readout and the refusal lines; one player keeps it over the bar', () => {
    const r = rig({ bar: bar(), arcade: ar(), statuses: silenced });
    const y = (): number | undefined => {
      r.v.update();
      return r.texts.find((t) => t.visible && t.text.includes('SILENCED'))?.y;
    };
    const alone = y();
    expect(alone).toBe(r.v.panelTop - 6);
    const second = new ActionBarView(r.scene, r.view, () => undefined, 1, undefined, false, undefined, true);
    // A refusal line is about 30 px high with its bottom 10 px above the readout.
    expect(y()).toBeLessThanOrEqual(readoutTop(1) - 10 - 30);
    second.destroy();
    expect(y()).toBe(alone);
  });
  it('local two-player says the stun of each player on their own line, named', () => {
    // Both teams have a fighter in play here (the shared stub gives Player 2 none).
    const r = rig({ bar: bar(), arcade: ar({ active: (t: number) => t + 1, stunned: () => true, stunLeft: () => 30 }) });
    const second = new ActionBarView(r.scene, r.view, () => undefined, 1, undefined, false, undefined, true);
    r.v.update();
    second.update();
    const lines = r.texts.filter((t) => t.visible && t.text.includes('Stunned'));
    expect(lines.map((t) => t.text.split(':')[0]).sort()).toEqual(['Player 1', 'Player 2']);
    expect(new Set(lines.map((t) => t.y)).size).toBe(2);
    second.destroy();
  });
  it('tells the centre call where the stun line is while it shows, and only the one-player line', () => {
    let stunned = true;
    const r = rig({ bar: bar(), arcade: ar({ stunned: () => stunned, stunLeft: () => 30 }) });
    r.v.update();
    const text = r.texts.find((t) => t.visible && t.text.startsWith('Stunned'));
    expect(text).toBeDefined();
    Object.assign(text ?? {}, { displayWidth: 515, displayHeight: 40 });
    r.v.update();
    const bottom = r.v.panelTop - 6;
    expect(stunLineOf(r.scene)).toEqual({ left: 640 - 515 / 2, right: 640 + 515 / 2, top: bottom - 40, bottom });
    stunned = false;
    r.v.update();
    expect(stunLineOf(r.scene)).toBeUndefined();
    stunned = true;
    r.v.update();
    expect(stunLineOf(r.scene)).toBeDefined();
    r.v.destroy();
    expect(stunLineOf(r.scene)).toBeUndefined();
  });
  it('the second local player publishes no stun line', () => {
    const r = rig({ bar: bar(), arcade: ar({ active: (t: number) => t + 1, stunned: () => true, stunLeft: () => 30 }) });
    const second = new ActionBarView(r.scene, r.view, () => undefined, 1, undefined, false, undefined, true);
    second.update();
    expect(stunLineOf(r.scene)).toBeUndefined();
    second.destroy();
  });
  it('keeps the stun line when stunned and silenced', () => {
    const r = rig({ bar: bar(), arcade: ar({ stunned: () => true, stunLeft: () => 30 }), statuses: silenced });
    r.v.update();
    expect(banner(r)).toMatch(/^Stunned/);
  });
});

describe('a tip over the stun line', () => {
  it('draws on top: both sit in the same strip over the bar, and the tip was asked for', () => {
    const arcade = {
      meter: [0, 0], weatherCharge: [0, 0], active: (t: number) => (t === 0 ? 1 : -1), heroId: () => 'pax', guard: () => 0, guarding: () => false, dashIn: () => 0, chargeIn: () => 0, phase: RoundPhase.fight, stunned: () => true, runBreakReady: () => false, stunLeft: () => 30, swapBlock: () => 0, rooted: () => false,
    };
    const r = rig({ bar: bar(), arcade });
    r.v.update();
    const slot = r.v.currentSlots[0];
    r.hover((slot?.x ?? 0) + 1, (slot?.y ?? 0) + 1);
    r.v.update();
    const depth = (find: (t: string) => boolean): number => Number(r.texts.find((t) => t.visible && find(t.text))?.['depth']);
    expect(depth((t) => t.startsWith('Adrenaline\n'))).toBeGreaterThan(depth((t) => t.startsWith('Stunned')));
  });
});

describe('water element box and tip follow the withMagic flag', () => {
  const water = bar({ elemental: { name: 'Cleanse', kind: 2, readyTick: 125, cooldownTicks: 50, activeUntil: 0 } });
  const shown = (magic: [number, number]): string => {
    const arcade = {
      magic, meter: [0, 0], weatherCharge: [0, 0], active: (t: number) => (t === 0 ? 1 : -1), heroId: () => 'pax', guard: () => 0, guarding: () => false, dashIn: () => 0, chargeIn: () => 0, phase: RoundPhase.fight, stunned: () => false, swapBlock: () => 0, rooted: () => false,
    };
    const r = rig({ bar: water, arcade });
    r.v.update();
    const slot = r.v.currentSlots.find((s) => s.kind === 'elemental');
    r.hover((slot?.x ?? 0) + 1, (slot?.y ?? 0) + 1);
    r.v.update();
    return r.texts.filter((t) => t.visible).map((t) => t.text).join('\n');
  };

  it('reads Freeze with the root description once the match has magic', () => {
    const text = shown([1000, 1000]);
    expect(text).toContain(`Freeze\n${elementalEffect('water', true)}`);
    expect(text).not.toContain('Tidecall');
  });

  it('keeps Tidecall and its cleanse line without magic', () => {
    const text = shown([0, 0]);
    expect(text).toContain(`Tidecall\n${elementalEffect('water')}`);
    expect(text).not.toContain('Freeze');
  });
});

describe('the Super hold fill', () => {
  const arcade = {
    meter: [3000, 3000], weatherCharge: [0, 0], magic: [0, 0], round: 1, active: () => -1, swapBlock: () => 0,
  };

  /** Draws one frame: the heights (shares of the side) of the rects filled up from the bottom edge of the Super box. */
  function fills(holdFill: number | undefined, reduced = false): number[] {
    motion.reduced = reduced;
    const r = rig({ bar: bar(), arcade });
    const seen: { x: number; y: number; w: number; h: number }[] = [];
    const main = r.gfx[1] as unknown as Record<string, unknown>;
    main['fillRect'] = (x: number, y: number, w: number, h: number): unknown => { seen.push({ x, y, w, h }); return main; };
    r.v.holdFill = holdFill;
    r.v.update();
    motion.reduced = false;
    const s = r.v.currentSlots.find((q) => q.kind === 'super');
    if (!s) throw new Error('no Super box');
    return seen.filter((q) => q.x === s.x && q.w === s.size && Math.abs(q.y + q.h - (s.y + s.size)) < 0.001).map((q) => q.h / s.size);
  }

  it('adds nothing without a hold; with one, a fill from the bottom of the Super box as tall as the progress', () => {
    const base = fills(undefined);
    const added = (p: number): number[] => fills(p).slice(base.length);
    expect(added(0)).toEqual([0]);
    expect(added(0.5)[0]).toBeCloseTo(0.5);
    expect(added(0.5)).toHaveLength(1);
    expect(added(1)[0]).toBeCloseTo(1);
  });

  it('keeps the same fill with reduced motion', () => {
    expect(fills(0.5, true)).toEqual(fills(0.5));
    expect(fills(0.5, true).at(-1)).toBeCloseTo(0.5);
  });
});
