import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { EntityFlag, SimEventKind, type RenderCharacter, type RenderView, type SimEvent } from '@core/index';
import type { Announcement } from '../a11y/announcer';
import { Emitter } from '../fx/terrain-view-testkit';
import { CALL_TICKS, FLASH_TICKS, pillFrame } from './tag-fx';
import { LOCAL_SIDE_KEY, LOCAL_TWO_KEY } from '../platform/local-side';
import { PILL_BAR_H, tagPill } from './slim-hud';
import { tagOutPose } from './tag-out-fx';
import { mountTagView, tagScale, tagState, type TagFighters } from './tag-view';

describe('tagScale', () => {
  it('is 1 at and above the reference width, and for width 0', () => {
    expect(tagScale(1280).boost).toBe(1);
    expect(tagScale(900).boost).toBe(1);
    expect(tagScale(0).boost).toBe(1);
  });
  it('clamps to 1.3 on narrow displays', () => {
    expect(tagScale(600).boost).toBe(1.3);
  });
  it('row height is the rounded line height plus 5', () => {
    for (const w of [0, 600, 900, 1280]) {
      const { boost, rowH } = tagScale(w);
      expect(rowH).toBe(Math.round(16 * boost) + 5);
    }
    expect(tagScale(900).rowH).toBe(21);
  });
});

interface Fake {
  kind: string;
  visible: boolean;
  text: string;
  scaleX: number;
  px?: number;
  destroyed: boolean;
  calls: string[];
}

/** A game object whose every setter chains; graphics record their draw calls (cleared by `clear`). */
function fakeObject(kind: string, made: Fake[]): Fake {
  const o: Fake = { kind, visible: true, text: '', scaleX: 1, destroyed: false, calls: [] };
  const record: Record<string, (...a: never[]) => void> = {
    setVisible: (v: boolean) => { o.visible = v; },
    setText: (t: string) => { o.text = t; },
    setScale: (s: number) => { o.scaleX = s; },
    setFontSize: (n: number) => { o.px = n; },
    setColor: () => { if (kind === 'text') o.calls.push('setColor'); },
    clear: () => { o.calls = []; },
  };
  const proxy: Fake = new Proxy(o, {
    get(target, key: string) {
      if (key in target) return target[key as keyof Fake];
      if (key === 'destroy') return () => { o.destroyed = true; };
      return (...a: never[]) => {
        record[key]?.(...a);
        if (kind === 'graphics' && key !== 'setDepth' && key !== 'clear') o.calls.push(key);
        return proxy;
      };
    },
  });
  made.push(proxy);
  return proxy;
}

function fakeScene(active = true): { scene: Phaser.Scene; events: Emitter; made: Fake[] } {
  const events = new Emitter();
  const made: Fake[] = [];
  const scene = {
    events,
    sys: { isActive: () => active },
    scale: { width: 1280, height: 720, displaySize: { width: 1280 } },
    add: { graphics: () => fakeObject('graphics', made), text: () => fakeObject('text', made), image: () => fakeObject('image', made) },
  } as unknown as Phaser.Scene;
  return { scene, events, made };
}

const chr = (id: number, team: number, sprite: string, o: Partial<RenderCharacter> = {}): RenderCharacter => ({
  id, team, sprite, dir: 0, flags: EntityFlag.alive, x: 100, y: 300, px: 100, py: 300, w: 80, h: 80, hp: 1000, maxHp: 1000,
  restCap: 1000, element: 'fire', ...o,
});

function setup(o: { size?: 1 | 2 | 3; hudActive?: boolean; reduceMotion?: boolean; fighters?: TagFighters } = {}) {
  let tick = 100;
  let swapReady = [0, 0];
  const bench = { flags: EntityFlag.alive | EntityFlag.benched };
  const chars = o.size === 3
    ? [chr(0, 0, 'sindarosa'), chr(1, 0, 'pax', bench), chr(2, 0, 'curomo', bench), chr(3, 1, 'fiara', { x: 900 }), chr(4, 1, 'lavax', bench), chr(5, 1, 'echo', bench)]
    : [chr(0, 0, 'sindarosa'), ...(o.size === 1 ? [] : [chr(1, 0, 'pax', bench)]),
      chr(o.size === 1 ? 1 : 2, 1, 'fiara', { x: 900 }), ...(o.size === 1 ? [] : [chr(3, 1, 'lavax', bench)])];
  const view = {
    get tick() { return tick; },
    forEachCharacter: (visit: (c: RenderCharacter) => void) => { for (const c of chars) visit(c); },
    actionBar: (team: number) => ({ tick, swapReadyTick: swapReady[team] ?? 0 }),
    arcade: () => undefined,
  } as unknown as RenderView;
  const arena = fakeScene();
  const hud = fakeScene(o.hudActive ?? true);
  const said: Announcement[] = [];
  const passed: number[] = [];
  const consume = mountTagView(arena.scene, hud.scene, view, (l) => said.push(l), () => ({ reduceMotion: o.reduceMotion ?? false, highContrast: false }), (e) => passed.push(e.length), o.fighters);
  const frame = (): void => { arena.events.emit('postupdate'); };
  const tagIn = (from: number, to: number, team: number): SimEvent =>
    ({ tick, sourceId: to, kind: SimEventKind.tagIn, seq: 0, from, to, team, entrance: 1 });
  return {
    arena, hud, said, passed, consume, frame, tagIn, chars,
    setTick: (t: number) => { tick = t; },
    setSwapReady: (r: number[]) => { swapReady = r; },
    state: () => tagState(arena.scene),
  };
}

describe('tag pill frame (qa-r55)', () => {
  it('encloses the tag word and the cooldown bar, for both sides', () => {
    for (const team of [0, 1]) {
      const f = pillFrame(team);
      const p = tagPill(team);
      expect(f.x).toBeLessThan(p.x);
      expect(f.x + f.w).toBeGreaterThan(p.x + p.w);
      expect(f.y).toBeLessThan(p.wordY);
      expect(f.y + f.h).toBeGreaterThan(p.barY + PILL_BAR_H);
    }
  });

  it('is drawn as a frame round each side pill', () => {
    const s = setup();
    s.frame();
    const strokes = s.hud.made.filter((m) => m.kind === 'graphics').flatMap((m) => m.calls).filter((c) => c === 'strokeRect').length;
    // Per side: the active bar frame, the pill frame and the cooldown bar's outline (3 x 2 sides).
    expect(strokes).toBeGreaterThanOrEqual(6);
  });
});

describe('tag view (Phaser side, fake scenes)', () => {
  it('builds nothing in 1v1 and hands back the next consumer', () => {
    const s = setup({ size: 1 });
    expect(s.consume).toBeTypeOf('function');
    s.consume?.([]);
    expect(s.passed).toEqual([0]);
    expect(s.arena.made).toEqual([]);
    expect(s.hud.made).toEqual([]);
    expect(s.arena.events.count + s.hud.events.count).toBe(0);
    expect(s.state()).toBeUndefined();
  });

  it('draws no loose TAG word over the arena (the third slot already says Tag; qa-r18)', () => {
    const s = setup();
    s.setSwapReady([0, 0]);
    s.frame();
    expect(s.state()).not.toHaveProperty('caption');
    expect(s.hud.made.filter((m) => m.kind === 'text')).toHaveLength(7);
  });

  it('draws who is in, the bench with its red life, the tag cooldown', () => {
    const s = setup();
    const lead = s.chars[0] as RenderCharacter;
    lead.hp = 400;
    lead.restCap = 800;
    s.setSwapReady([175, 100]);
    s.frame();
    expect(s.state()).toMatchObject({
      lines: [['IN Sindarosa', 'BENCH Pax ▲ 100%', 'TAG 1.5s'], ['IN Fiara', 'BENCH Lavax ▲ 100%', 'TAG READY']],
      call: '', flashes: 0,
    });
    // The Hud graphics drew the red life (dashed lines), the active frame and the tag bars.
    const g = s.hud.made.find((m) => m.kind === 'graphics');
    expect(g?.calls).toEqual(expect.arrayContaining(['lineBetween', 'strokeRect', 'fillRect']));
  });

  it('with two players at one screen the spoken line names the player', () => {
    const s = setup();
    Object.assign(s.arena.scene, { registry: new Map([[LOCAL_TWO_KEY, true]]) });
    s.consume?.([s.tagIn(2, 3, 1)]);
    expect(s.said.map((l) => l.text)).toEqual(['Player 2: tag! Lavax is in, Fiara rests.']);
  });

  it('a tag shows TAG!, flashes at the entrance and speaks; a KO entrance calls the name in gold and is marked', () => {
    const s = setup();
    s.frame();
    const [lead, pax] = s.chars as [RenderCharacter, RenderCharacter];
    lead.flags = EntityFlag.alive | EntityFlag.benched;
    pax.flags = EntityFlag.alive;
    s.setTick(101);
    s.consume?.([s.tagIn(0, 1, 0)]);
    s.frame();
    expect(s.state()).toMatchObject({ call: 'TAG!', flashes: 1, ko: false });
    expect(s.state()?.callScale).toBeGreaterThan(1);
    expect(s.state()?.lines[0]?.[0]).toBe('IN Pax');
    expect(s.said.map((l) => l.text)).toEqual(['Tag! Pax is in, Sindarosa rests.']);
    expect(s.passed).toEqual([1]);
    s.setTick(101 + FLASH_TICKS);
    s.frame();
    expect(s.state()).toMatchObject({ call: 'TAG!', flashes: 0, callScale: 1 });
    s.setTick(101 + CALL_TICKS);
    s.frame();
    expect(s.state()?.call).toBe('');
    // Pax is KO'd: the death auto-swap brings Sindarosa back with the KO entrance; no tag left.
    pax.flags = EntityFlag.alive | EntityFlag.dead;
    pax.hp = 0;
    lead.flags = EntityFlag.alive;
    s.setTick(200);
    s.consume?.([s.tagIn(1, 0, 0)]);
    s.frame();
    expect(s.state()).toMatchObject({ call: 'SINDAROSA IN!', ko: true });
    expect(s.state()?.lines[0]).toEqual(['IN Sindarosa', 'BENCH Pax ▲ K.O.', 'NO TAG']);
    expect(s.said.at(-1)?.text).toBe('Pax is down. Sindarosa steps in.');
  });

  it('a new round drops a call still up from the last one (time over just after a tag), and calls its own tags', () => {
    const s = setup();
    s.frame();
    s.consume?.([s.tagIn(0, 1, 0)]);
    s.frame();
    expect(s.state()?.call).toBe('TAG!');
    s.setTick(101);
    s.consume?.([{ tick: 101, sourceId: -1, kind: SimEventKind.roundStarted, seq: 0 }]);
    s.frame();
    expect(s.state()?.call).toBe('');
    s.setTick(102);
    s.consume?.([s.tagIn(1, 0, 0)]);
    s.frame();
    expect(s.state()?.call).toBe('TAG!');
  });

  it('words the tag line from side 1: its own tag is "Tag!", team 0 is the enemy', () => {
    const s = setup();
    (s.arena.scene as unknown as { registry: unknown }).registry = { get: (k: string) => (k === LOCAL_SIDE_KEY ? 1 : undefined), set: () => undefined, remove: () => undefined };
    s.consume?.([s.tagIn(2, 3, 1)]);
    s.consume?.([s.tagIn(0, 1, 0)]);
    expect(s.said.map((l) => l.text)).toEqual(['Tag! Lavax is in, Fiara rests.', 'The enemy tagged in Pax.']);
  });

  // Was tag-out-stinger-shot.spec.ts: 10 and 12 ticks after a tag the TAG! call and the entrance flash are still up while the outgoing ghost is mid-slide.
  it('10 and 12 ticks after a tag the call is TAG! with one flash, and the outgoing ghost is mid-slide', () => {
    const s = setup();
    s.frame();
    const [lead, pax] = s.chars as [RenderCharacter, RenderCharacter];
    lead.flags = EntityFlag.alive | EntityFlag.benched;
    pax.flags = EntityFlag.alive;
    s.setTick(101);
    s.consume?.([s.tagIn(0, 1, 0)]);
    for (const age of [10, 12]) {
      s.setTick(101 + age);
      s.frame();
      expect(s.state(), `age ${String(age)}`).toMatchObject({ call: 'TAG!', flashes: 1 });
      const ghost = tagOutPose(age, 80, 1, false);
      expect(ghost.alpha).toBeGreaterThan(0);
      expect(ghost.alpha).toBeLessThan(1);
      expect(ghost.dx).not.toBe(0);
    }
  });

  it('3v3: a BENCH line per bench hero, red life on both bench bars, NO TAG only once both are down (WP-arcade-3v3)', () => {
    const s = setup({ size: 3 });
    const [, pax, curomo] = s.chars as [RenderCharacter, RenderCharacter, RenderCharacter];
    s.frame();
    expect(s.hud.made.filter((m) => m.kind === 'text')).toHaveLength(9); // 4 lines per side, the call
    expect(s.state()?.lines).toEqual([
      ['IN Sindarosa', 'BENCH Pax ▲ 100%', 'BENCH Curomo ▲ 100%', 'TAG READY'],
      ['IN Fiara', 'BENCH Lavax ▲ 100%', 'BENCH Echo ▲ 100%', 'TAG READY'],
    ]);
    // Red life on both bench heroes: two dashed spans more than with none.
    const g = s.hud.made.find((m) => m.kind === 'graphics');
    const dashesNow = (): number => g?.calls.filter((c) => c === 'lineBetween').length ?? 0;
    const plain = dashesNow();
    for (const h of [pax, curomo]) Object.assign(h, { hp: 500, restCap: 900 });
    s.setTick(101);
    s.frame();
    expect(dashesNow()).toBeGreaterThan(plain);
    expect(s.state()?.lines[0]?.slice(1, 3)).toEqual(['BENCH Pax ▲ 50% +40% red', 'BENCH Curomo ▲ 50% +40% red']);
    // Pax down: the tag still reaches Curomo; both down: NO TAG.
    Object.assign(pax, { hp: 0, flags: EntityFlag.alive | EntityFlag.benched | EntityFlag.dead });
    s.setTick(102);
    s.frame();
    expect(s.state()?.lines[0]).toEqual(['IN Sindarosa', 'BENCH Pax ▲ K.O.', 'BENCH Curomo ▲ 50% +40% red', 'TAG READY']);
    Object.assign(curomo, { hp: 0, flags: EntityFlag.alive | EntityFlag.benched | EntityFlag.dead });
    s.setTick(103);
    s.frame();
    expect(s.state()).toMatchObject({ lines: [['IN Sindarosa', 'BENCH Pax ▲ K.O.', 'BENCH Curomo ▲ K.O.', 'NO TAG'], expect.anything()] });
  });

  it('reduced motion keeps the call at full size and the flash', () => {
    const s = setup({ reduceMotion: true });
    s.consume?.([s.tagIn(2, 3, 1)]);
    s.frame();
    expect(s.state()).toMatchObject({ call: 'TAG!', callScale: 1, flashes: 1 });
    expect(s.said.at(-1)?.text).toBe('The enemy tagged in Lavax.');
  });

  it('waits for the Hud create, then tears down to 0 listeners and destroys every object (arena or hud, shutdown or destroy)', () => {
    for (const [who, ev] of [['arena', 'shutdown'], ['arena', 'destroy'], ['hud', 'shutdown'], ['hud', 'destroy']] as const) {
      const s = setup({ hudActive: false });
      s.frame();
      expect(s.hud.made).toEqual([]);
      s.hud.events.emit('create');
      s.frame();
      expect(s.hud.made.length).toBe(8); // one Graphics, 3 lines per side, the call
      s[who].events.emit(ev);
      expect(s.arena.events.count + s.hud.events.count).toBe(0);
      expect([...s.arena.made, ...s.hud.made].every((m) => m.destroyed)).toBe(true);
      expect(s.state()).toBeUndefined();
    }
  });
});

describe('the leaving ghost of a tag', () => {
  const copies = (visible: boolean): number => {
    const image = { visible, x: 0, y: 0, originX: 0, originY: 0, flipX: false, scaleX: 1, scaleY: 1, rotation: 0, depth: 0, texture: { key: 'k' }, frame: { name: 'f' } };
    const s = setup({ fighters: { peek: () => ({ image: image as unknown as Phaser.GameObjects.Image }) } });
    s.consume?.([s.tagIn(0, 1, 0)]);
    return s.arena.made.filter((m) => m.kind === 'image').length;
  };

  it('copies the outgoing hero the last frame drew', () => {
    expect(copies(true)).toBe(1);
  });

  it('copies nothing from a hero never drawn since it tagged in (hidden: an empty or old picture)', () => {
    expect(copies(false)).toBe(0);
  });
});

describe('tag words and the window size', () => {
  it('follow a resize and a full screen, even while no tick passes (hud-text-after-resize-1229)', () => {
    const s = setup();
    const words = (): (number | undefined)[] => s.hud.made.filter((m) => m.kind === 'text' && m.visible && m.text === 'TAG').map((m) => m.px);
    const window = s.hud.scene.scale.displaySize;
    s.frame();
    expect(words()).toEqual([12, 12]);
    window.width = 640;
    s.frame();
    expect(words()).toEqual([16, 16]);
    window.width = 1280;
    s.frame();
    expect(words()).toEqual([12, 12]);
  });
});

describe('tag countdown text', () => {
  it('writes the countdown without writing its colour again (each colour write redraws the text)', () => {
    const s = setup();
    s.setSwapReady([300, 100]);
    s.frame();
    const colorWrites = (): number => s.hud.made.reduce((n, m) => n + m.calls.filter((c) => c === 'setColor').length, 0);
    const before = colorWrites();
    for (let t = 110; t <= 200; t += 10) {
      s.setTick(t);
      s.frame();
    }
    expect(s.state()?.lines[0]?.[2]).toBe('TAG 2.0s');
    expect(colorWrites()).toBe(before);
  });
});
