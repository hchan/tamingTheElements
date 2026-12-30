import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import {
  Cmd, DEFAULT_SIM_FLAGS, ROUND_INTRO_TICKS, SIM_VERSION, characterId, createMatch, createRenderView, step, type MatchSetup,
} from '@core/index';
import { COOLDOWN_COLOR, READY_FLASH_COLOR, arcadeBarOf, buildSlots, mirrorSlots, slotParts, type ActionSlot, type CooldownLook, type GroupHeader } from './action-bar';
import { ActionBarSlotArt, IDENTITY, type ScreenBox } from './action-bar-slot-art';
import { RUN_BREAK_NOTE } from './run-break';
import { setSavedPrefs } from '../platform/a11y/prefs';

interface Fake {
  text: string;
  visible: boolean;
  x: number;
  y: number;
  scaleX: number;
  width: number;
  height: number;
  color: string;
  [k: string]: unknown;
}
const fake = (w = 10, h = 10): Fake => {
  const o: Fake = { text: '', visible: true, x: 0, y: 0, scaleX: 1, width: w, height: h, color: '' };
  o['setDepth'] = (): Fake => o;
  o['setFontSize'] = (): Fake => o;
  o['setOrigin'] = (): Fake => o;
  o['setText'] = (t: string): Fake => { o.text = t; return o; };
  o['setColor'] = (c: string): Fake => { o.color = c; return o; };
  o['setVisible'] = (v: boolean): Fake => { o.visible = v; return o; };
  o['setPosition'] = (x: number, y: number): Fake => { o.x = x; o.y = y; return o; };
  o['setScale'] = (s: number): Fake => { o.scaleX = s; return o; };
  return o;
};

/** Records every Graphics call as `name:args`. */
const gfxLog = (): { g: Phaser.GameObjects.Graphics; log: string[] } => {
  const log: string[] = [];
  const g = new Proxy({}, { get: (_t, n: string) => (...a: unknown[]): unknown => { log.push(`${n}:${a.join(',')}`); return undefined; } });
  return { g: g as Phaser.GameObjects.Graphics, log };
};

class Art extends ActionBarSlotArt {
  protected readonly gfx: Phaser.GameObjects.Graphics;
  constructor(scene: Phaser.Scene, styled: boolean, mirror: boolean, gfx: Phaser.GameObjects.Graphics = gfxLog().g) {
    super(scene, styled, mirror);
    this.gfx = gfx;
  }
  setBox(b: ScreenBox): void { this.box = b; }
  setReduced(r: boolean): void { this.reduced = r; }
  isDressed(): boolean { return this.dressed(); }
  world(x: number, y: number): [number, number] { return [this.wx(x), this.wy(y)]; }
  headers(g: Phaser.GameObjects.Graphics, h: readonly GroupHeader[]): void { this.drawHeaders(g, h); }
  cooldown(look: CooldownLook, s: ActionSlot): void { this.drawCooldown(look, s); }
  dressedLabel(i: number, s: ActionSlot): void { this.dressedText(i, s); }
  label(i: number, s: ActionSlot): void { this.text(i, s); }
  get headerObjs(): Fake[] { return this.headerTexts as unknown as Fake[]; }
  get keyObjs(): Fake[] { return this.texts as unknown as Fake[]; }
  get noteObjs(): Fake[] { return this.notes as unknown as Fake[]; }
}

const rig = (): { scene: Phaser.Scene; made: Fake[] } => {
  const made: Fake[] = [];
  const scene = {
    scale: { width: 1280, height: 720, displaySize: { width: 1280 } },
    cameras: { main: { zoom: 1, scrollX: 0, scrollY: 0, width: 1280, height: 720 } },
    add: { text: (_x: number, _y: number, t: string) => { const o = fake(); o.text = t; made.push(o); return o; } },
  } as unknown as Phaser.Scene;
  return { scene, made };
};

const slot = (over: Partial<ActionSlot> = {}): ActionSlot => ({
  kind: 'ability', cmd: Cmd.primary, x: 100, y: 200, size: 64, label: 'J', note: '', sprite: 'adrenaline', icon: -1, progress: 1, disabled: false, ...over,
} as ActionSlot);

describe('ActionBarSlotArt', () => {
  it('IDENTITY is the origin at scale 1', () => {
    expect(IDENTITY).toEqual({ x: 0, y: 0, scale: 1 });
  });

  it('maps logical px to world through the screen box', () => {
    const a = new Art(rig().scene, false, false);
    expect(a.world(10, 20)).toEqual([10, 20]);
    a.setBox({ x: 100, y: 50, scale: 0.5 });
    expect(a.world(10, 20)).toEqual([105, 60]);
  });

  it('is dressed only when styled and not mirrored', () => {
    const s = rig().scene;
    expect(new Art(s, true, false).isDressed()).toBe(true);
    expect(new Art(s, true, true).isDressed()).toBe(false);
    expect(new Art(s, false, false).isDressed()).toBe(false);
    expect(new Art(s, false, true).isDressed()).toBe(false);
  });

  it('draws a rule under each group header, positions its title, and hides leftovers', () => {
    const { scene, made } = rig();
    const a = new Art(scene, true, false);
    a.setBox({ x: 10, y: 20, scale: 2 });
    const { g, log } = gfxLog();
    const hs = [
      { group: 'hero', text: 'Attack', x: 5, y: 7, w: 50 },
      { group: 'common', text: 'Move', x: 100, y: 7, w: 30 },
    ] as GroupHeader[];
    a.headers(g, hs);
    expect(log).toEqual(['lineStyle:1,7038296,0.9', 'lineBetween:5,21,55,21', 'lineStyle:1,7038296,0.9', 'lineBetween:100,21,130,21']);
    expect(made).toHaveLength(2);
    expect(a.headerObjs.map((t) => t.text)).toEqual(['Attack', 'Move']);
    expect([a.headerObjs[0]?.x, a.headerObjs[0]?.y, a.headerObjs[0]?.scaleX]).toEqual([10 + 7 * 2, 20 + 7 * 2, 2]);
    expect(a.headerObjs[1]?.x).toBe(10 + 102 * 2);
    // Fewer headers next time: the object is reused, the spare one hidden.
    a.headers(g, hs.slice(0, 1));
    expect(made).toHaveLength(2);
    expect(a.headerObjs[0]?.visible).toBe(true);
    expect(a.headerObjs[1]?.visible).toBe(false);
  });

  it('shades the cooldown path, adds the sweep edge unless reduced, and washes + frames a ready flash', () => {
    const look: CooldownLook = { fill: [0, 0, 10, 0, 10, 10, 0, 10], fillAlpha: 0.5, flashAlpha: 0, pulse: 0 };
    const { g, log } = gfxLog();
    new Art(rig().scene, false, false, g).cooldown(look, slot());
    expect(log).toEqual([
      `fillStyle:${String(COOLDOWN_COLOR)},0.5`, 'beginPath:', 'moveTo:0,0', 'lineTo:10,0', 'lineTo:10,10', 'lineTo:0,10', 'closePath:', 'fillPath:',
      `lineStyle:2,${String(READY_FLASH_COLOR)},0.8`, 'lineBetween:10,0,10,10',
    ]);
    const r = gfxLog();
    const b = new Art(rig().scene, false, false, r.g);
    b.setReduced(true);
    b.cooldown(look, slot());
    expect(r.log.some((l) => l.startsWith('lineBetween'))).toBe(false);
    const f = gfxLog();
    new Art(rig().scene, false, false, f.g).cooldown({ fill: undefined, fillAlpha: 0.5, flashAlpha: 0.3, pulse: 0.5 }, slot());
    expect(f.log).toEqual([
      `fillStyle:${String(READY_FLASH_COLOR)},0.3`, 'fillRect:100,200,64,64', `lineStyle:2,${String(READY_FLASH_COLOR)},0.5`, 'strokeRect:100,200,64,64',
    ]);
  });

  it('in high contrast frames a ready slot in thick white and a waiting one in thin grey, leaving the Snag frame', () => {
    const none: CooldownLook = { fill: undefined, fillAlpha: 0, flashAlpha: 0, pulse: 0 };
    const frame = (over: Partial<ActionSlot>, hc = true): string[] => {
      setSavedPrefs({ highContrast: hc });
      const { g, log } = gfxLog();
      new Art(rig().scene, true, false, g).cooldown(none, slot(over));
      setSavedPrefs({});
      return log;
    };
    const rect = 'strokeRoundedRect:101,201,62,62,2';
    expect(frame({})).toEqual([`lineStyle:4,${String(0xffffff)},1`, rect]);
    expect(frame({ progress: 0.5 })).toEqual([`lineStyle:2,${String(0x9a9a9a)},1`, rect]);
    expect(frame({ disabled: true })).toEqual([`lineStyle:2,${String(0x9a9a9a)},1`, rect]);
    expect(frame({ highlight: true })).toEqual([]);
    expect(frame({}, false)).toEqual([]);
  });

  it('dressed text centres the key in its badge and the word in its strip, lit only when ready and enabled', () => {
    const { scene } = rig();
    const a = new Art(scene, true, false);
    const s = slot();
    a.dressedLabel(0, s);
    const p = slotParts(s.x, s.y, s.size, 1);
    expect(a.keyObjs[0]?.text).toBe('J');
    expect([a.keyObjs[0]?.x, a.keyObjs[0]?.y]).toEqual([p.badge.x + p.badge.w / 2, p.badge.y + p.badge.h / 2]);
    expect(a.noteObjs[0]?.text).toBe('Attack');
    expect([a.noteObjs[0]?.x, a.noteObjs[0]?.y]).toEqual([p.strip.x + p.strip.w / 2, p.strip.y + p.strip.h / 2]);
    expect(a.noteObjs[0]?.color).toBe('#e8dfc8');
    // Never scaled past 1 (the fake text is 10x10, smaller than every box).
    expect(a.keyObjs[0]?.scaleX).toBe(1);
    a.dressedLabel(0, slot({ progress: 0.5 }));
    expect(a.noteObjs[0]?.color).toBe('#8d867a');
    a.dressedLabel(0, slot({ disabled: true }));
    expect(a.noteObjs[0]?.color).toBe('#8d867a');
    a.dressedLabel(0, slot({ label: '' }));
    expect(a.keyObjs[0]?.visible).toBe(false);
  });

  it('plain text puts a note on a second line, offsets by look, and squeezes a wide note to its slot', () => {
    const { scene } = rig();
    const a = new Art(scene, false, false);
    a.label(0, slot({ note: 'Trap 0/2' }));
    expect(a.keyObjs[0]?.text).toBe('J\nTrap 0/2');
    expect([a.keyObjs[0]?.x, a.keyObjs[0]?.y, a.keyObjs[0]?.scaleX]).toEqual([102, 200, 1]);
    // A styled mirror keeps the plain layout with the styled offset.
    const m = new Art(scene, true, true);
    m.label(0, slot());
    expect(m.keyObjs[0]?.text).toBe('J');
    expect([m.keyObjs[0]?.x, m.keyObjs[0]?.y]).toEqual([105, 202]);
    // Squeeze: 112 px wide in a 64 px slot -> (64 - 8) / 112 = 0.5.
    (a.keyObjs[0] as Fake).width = 112;
    a.label(0, slot({ note: 'Trap 0/2' }));
    expect(a.keyObjs[0]?.scaleX).toBe(0.5);
  });

  it("keeps Player 2's small box readable: a long note drops to its number and two words stack, instead of shrinking to a smear", () => {
    const a = new Art(rig().scene, true, true);
    const box = slot({ label: 'M', size: 52 });
    a.label(0, box);
    const t = a.keyObjs[0] as Fake;
    // About 9 px a character: the drawn width follows the longest line.
    t['setText'] = (v: string): Fake => {
      t.text = v;
      t.width = 9 * Math.max(...v.split('\n').map((l) => l.length));
      t.height = 18 * v.split('\n').length;
      return t;
    };
    for (const [note, shown] of [['Rime Urchin 0/2', '0/2'], ['Ashen Maw 11s', '11s'], ['Weather 39%', '39%'], ['Super 71%', 'Super\n71%'], ['Super 0%', 'Super\n0%'], ['Run Away', 'Run\nAway'], ['Needs 2 orbs', 'Needs\n2 orbs']] as const) {
      a.label(0, { ...box, note });
      expect(t.text).toBe(`M\n${shown}`);
      expect(t.scaleX).toBeGreaterThanOrEqual(0.8);
      expect(t.y + t.height * t.scaleX).toBeLessThanOrEqual(box.y + box.size); // three lines stay inside the box
    }
    // Player 1's own bar keeps the full words.
    const own = new Art(rig().scene, false, false);
    own.label(0, slot({ note: 'Rime Urchin 0/2' }));
    expect(own.keyObjs[0]?.text).toBe('J\nRime Urchin 0/2');
  });

  it("names why Player 2's Dash and Charge are refused in a size that can be read, on a real stun", () => {
    const setup: MatchSetup = {
      simVersion: SIM_VERSION, seed: 7, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1,
      p1: [{ character: characterId('sindarosa'), xp: 1 }],
      p2: [{ character: characterId('pax'), xp: 1 }],
    };
    const world = createMatch(setup);
    for (let t = 0; t <= ROUND_INTRO_TICKS; t++) step(world, [0, 0]);
    const s = world.state;
    s.x[0] = 500; s.x[1] = 580; s.hp[0] = s.hp[1] = 10_000;
    const view = createRenderView(world);
    const stunned = (): boolean => view.arcade()?.stunned(view.arcade()?.active(1) ?? -1) === true;
    for (let t = 0; t < 200 && !stunned(); t++) step(world, [Cmd.primary, 0]);
    expect(stunned()).toBe(true);
    const bar = view.actionBar(1);
    const ar = view.arcade();
    if (!bar || !ar) throw new Error('no bar');
    const blocked = mirrorSlots(buildSlots(bar, {}, arcadeBarOf(ar, 1, false))).filter((x) => x.note.startsWith("Can't"));
    expect(blocked.map((x) => x.kind).sort()).toEqual(['charge', 'dash']);
    const a = new Art(rig().scene, true, true);
    blocked.forEach((box, i) => {
      a.label(i, { ...box, label: 'M', note: '' });
      const t = a.keyObjs[i] as Fake;
      t['setText'] = (v: string): Fake => {
        t.text = v;
        t.width = 9 * Math.max(...v.split('\n').map((l) => l.length));
        t.height = 18 * v.split('\n').length;
        return t;
      };
      a.label(i, { ...box, label: 'M' });
      expect(t.text).toBe('M\nstunned');
      expect(t.scaleX).toBeGreaterThanOrEqual(0.65);
    });
  });

  it("stacks Player 2's break-free call in two short lines", () => {
    const a = new Art(rig().scene, true, true);
    a.label(0, slot({ label: 'M', size: 52, note: RUN_BREAK_NOTE }));
    expect(a.keyObjs[0]?.text).toBe('M\nBreak\nfree');
  });
});
