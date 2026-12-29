import { describe, expect, it } from 'vitest';
import { EntityFlag, GUARD_MAX, SimEventKind, SnagEvent, type RenderCharacter } from '@core/index';
import { CALLOUT_RECTS_KEY } from '../hud/arcade-hud';
import { AFTERIMAGE_FADE, BREAK_WORD, FREED_WORD, GUARD_COLOR, LINES, PARRY_WORD, POP_TICKS, ROOTED_WORD, ROPE_COLOR } from './defence-fx';
import { defenceState, mountDefenceView } from './defence-view';
import { ev, fakeScene, fighter, mount, state, world } from './defence-view-rig';
import type { Announcement } from '../a11y/announcer';
import { LOCAL_SIDE_KEY } from '../platform/local-side';


describe('defence view: guard shield and guard bar', () => {
  it('draws nothing at a full meter, the bar while it refills, and the shield with the bar while guarding', () => {
    const m = mount();
    m.frame();
    expect(state(m.scene)).toMatchObject({ shields: 0, bars: [] });
    m.guard[1] = 400;
    m.frame();
    expect(state(m.scene)).toMatchObject({ shields: 0, bars: [400] });
    m.guarding[0] = true;
    m.frame();
    expect(state(m.scene)).toMatchObject({ shields: 1, bars: [GUARD_MAX, 400] });
    // A benched or dead fighter (or one with no drawn sprite) has neither.
    m.chars[0] = { ...fighter(0, 0, 200), flags: EntityFlag.alive | EntityFlag.benched };
    m.frame();
    expect(state(m.scene)).toMatchObject({ shields: 0, bars: [400] });
  });
});

describe('defence view: guard pose toggle', () => {
  it('shows the shield on a guard pose and hides it again once the pose ends', () => {
    const m = mount();
    m.guarding[0] = true;
    m.frame();
    expect(state(m.scene).shields).toBe(1);
    m.guarding[0] = false;
    m.frame();
    expect(state(m.scene)).toMatchObject({ shields: 0, bars: [] });
  });
});

describe('defence view: dash afterimages and projectile trails', () => {
  it('samples the dasher every 2 ticks into three reused images, then fades them out after the dash', () => {
    const m = mount();
    m.feed(100, [ev(SimEventKind.dashed, 100, 0, { dir: 0 })]);
    m.frame();
    expect(state(m.scene).ghosts).toBe(1);
    for (let t = 101; t <= 112; t++) {
      m.chars[0] = { ...fighter(0, 0, 200 + (t - 100) * 15) };
      m.feed(t);
    }
    m.frame();
    expect(state(m.scene).ghosts).toBe(3);
    const images = m.made.filter((o) => o.kind === 'image');
    expect(images).toHaveLength(3);
    // The newest afterimage sits where the dasher was on the last sampling tick.
    expect(images.map((o) => o.x)).toContain(200 + 12 * 15 - 40); // grown 2x about the feet centre
    m.feed(112 + AFTERIMAGE_FADE);
    m.frame();
    expect(state(m.scene).ghosts).toBe(0);
    // A second dash reuses the same three images.
    m.feed(200, [ev(SimEventKind.dashed, 200, 0, { dir: 0 })]);
    m.frame();
    expect(m.made.filter((o) => o.kind === 'image')).toHaveLength(3);
  });
  it('trails a projectile with three dots 2, 4 and 6 ticks back, restarts a new one, and draws none with reduced motion', () => {
    for (const reduced of [false, true]) {
      const m = mount(reduced);
      m.projs.push({ id: 5, team: 1, sprite: 'fire', dir: 4, x: 700, y: 320, px: 700, py: 320, w: 30, h: 20 });
      for (let t = 101; t <= 108; t++) {
        const p = m.projs[0];
        if (p) p.x -= 20;
        m.feed(t);
        if (t === 103) {
          m.frame();
          expect(state(m.scene).trails).toBe(reduced ? 0 : 1);
        }
      }
      m.frame();
      expect(state(m.scene)).toMatchObject({ trails: reduced ? 0 : 3, projectiles: 1 });
      // The slot is reused by a new projectile after a gap: its trail starts empty.
      m.feed(110);
      m.frame();
      expect(state(m.scene).trails).toBe(0);
    }
  });
});

describe('defence view: parry and guard-break effects', () => {
  it('a parry flashes, pings and pops over the parrier, sparks the reflected projectile and speaks; all expire', () => {
    const m = mount();
    m.projs.push({ id: 7, team: 0, sprite: 'fire', dir: 0, x: 260, y: 320, px: 260, py: 320, w: 30, h: 20 });
    m.feed(100, [ev(SimEventKind.parried, 100, 7, { target: 0, attacker: 1, reflected: 1 })]);
    m.frame();
    expect(state(m.scene)).toMatchObject({ rings: 2, sparks: 20, pops: [PARRY_WORD] });
    expect(m.lines).toEqual([LINES.parryMine]);
    m.feed(100 + POP_TICKS);
    m.frame();
    expect(state(m.scene)).toMatchObject({ rings: 0, sparks: 0, pops: [] });
  });
  it('publishes the live call-out rects for the HUD numbers to avoid, and empties them when the word expires', () => {
    const m = mount();
    m.feed(100, [ev(SimEventKind.parried, 100, 7, { target: 0, attacker: 1, reflected: 0 })]);
    m.frame();
    const rects = m.reg.get(CALLOUT_RECTS_KEY) as { w: number; h: number }[];
    expect(rects.length).toBe(1);
    expect(rects[0]?.w).toBe(120);
    m.feed(100 + POP_TICKS);
    m.frame();
    expect(rects.length).toBe(0);
  });
  it('a guard break shatters into shards, rings and pops GUARD BREAK; a vanished target gets no effect', () => {
    const m = mount();
    m.feed(100, [ev(SimEventKind.guardBroken, 100, 9, { target: 1 }), ev(SimEventKind.guarded, 100, 9, { target: 42 })]);
    m.frame();
    expect(state(m.scene)).toMatchObject({ rings: 1, sparks: 14, pops: [BREAK_WORD] });
    expect(m.lines).toEqual([LINES.breakFoe]);
  });
  it('pools stay bounded: many events reuse four texts, at most 64 sparks and 8 rings', () => {
    const m = mount();
    for (let t = 100; t < 140; t++) {
      m.feed(t, [ev(SimEventKind.guardBroken, t, 9, { target: t % 2 }), ev(SimEventKind.perfectDodge, t, t % 2)]);
    }
    m.frame();
    const st = state(m.scene);
    expect(st.sparks).toBeLessThanOrEqual(64);
    expect(st.rings).toBeLessThanOrEqual(8);
    expect(m.made.filter((o) => o.kind === 'text')).toHaveLength(4);
    expect(m.made.filter((o) => o.kind === 'graphics')).toHaveLength(3);
  });
});

describe('defence view: Snag root (FUN-DESIGN 2.20)', () => {
  it('a rooted fighter gets rope loops while rooted; the rooted event rings and pops ROOTED, freed pops FREE', () => {
    const m = mount();
    m.rooted[1] = true;
    m.feed(100, [ev(SimEventKind.snag, 100, 0, { id: 1, reason: SnagEvent.rooted })]);
    m.frame();
    expect(state(m.scene)).toMatchObject({ roots: 1, rings: 1, pops: [ROOTED_WORD] });
    expect(m.lines.map((l) => l.text)).toEqual(['Enemy rooted.']);
    m.rooted[1] = false;
    m.feed(100 + POP_TICKS, [ev(SimEventKind.snag, 100 + POP_TICKS, 4, { id: 1, reason: SnagEvent.freed })]);
    m.frame();
    expect(state(m.scene)).toMatchObject({ roots: 0, pops: [FREED_WORD] });
    expect(state(m.scene).sparks).toBe(6);
  });
  it('a wasted rope sparks in the guard colour only off a fighter whose guard is up', () => {
    for (const up of [true, false]) {
      const m = mount();
      m.guarding[0] = up;
      m.feed(100, [ev(SimEventKind.snag, 100, 1, { id: 0, reason: SnagEvent.guarded })]);
      m.frame();
      // The shield fills in the guard colour too, so count the sparks' fills over the shield's own one.
      const fills = m.made.flatMap((o) => o.fills);
      expect([up, fills.filter((c) => c === ROPE_COLOR).length, fills.filter((c) => c === GUARD_COLOR).length]).toEqual([up, up ? 0 : 6, up ? 8 : 0]);
    }
  });

  it('a guarded throw only sparks; an expiry draws nothing', () => {
    const m = mount();
    m.feed(100, [ev(SimEventKind.snag, 100, 1, { id: 0, reason: SnagEvent.guarded }), ev(SimEventKind.snag, 100, 1, { id: 1, reason: SnagEvent.expired })]);
    m.frame();
    expect(state(m.scene)).toMatchObject({ roots: 0, rings: 0, pops: [] });
    expect(state(m.scene).sparks).toBe(6);
    expect(m.lines).toEqual([]);
  });
});


describe('defence view: heal pulse and frozen rim', () => {
  it('a hp rise draws a pulse with motes (none with reduced motion), says Healed once, and a root draws the ice rim', () => {
    for (const reduceMotion of [false, true]) {
      const m = mount(reduceMotion);
      m.feed(100);
      m.frame();
      const hero = m.chars[0] as RenderCharacter;
      hero.hp -= 20;
      m.feed(101);
      m.frame();
      hero.hp += 10;
      m.feed(102);
      m.frame();
      const st = state(m.scene);
      expect(st.heals).toBe(1);
      expect(st.healMotes > 0).toBe(!reduceMotion);
      expect(m.lines.filter((l) => l.key === 'healed')).toHaveLength(1);
      expect(st.frozenRims).toBe(0);
      m.rooted[0] = true;
      m.frame();
      expect(state(m.scene).frozenRims).toBe(1);
    }
  });
});

describe('defence view: teardown', () => {
  for (const how of ['shutdown', 'destroy']) {
    it(`leaves no listener and no object after the Arena's ${how}`, () => {
      const m = mount();
      m.feed(100, [ev(SimEventKind.dashed, 100, 0), ev(SimEventKind.parried, 100, 0, { target: 1, reflected: 0 })]);
      m.frame();
      // Its own postupdate, shutdown and destroy, and the same three of the clash burst it mounts (clash-view.ts),
      // the super area rollback listener (super-area-view.ts), and the heal watch's (hits a rollback took back).
      expect(m.events.count).toBe(8);
      m.events.emit(how);
      expect(m.events.count).toBe(0);
      expect(m.made.every((o) => o.destroyed)).toBe(true);
      expect(defenceState(m.scene)).toBeUndefined();
    });
  }
});
describe('defence view: a Freeze says no second "rooted"', () => {
  const freeze = (): ReturnType<typeof ev>[] => [
    ev(SimEventKind.snag, 100, 0, { id: 1, reason: SnagEvent.rooted }),
    ev(SimEventKind.elementalCast, 100, 0, { element: 2, team: 0, cleared: 0 }),
  ];
  it("reads the match's magic from the view", () => {
    const on = mount();
    Object.assign(on.view, { magicCleanse: { lockTicks: 100, gameTick: 100 } });
    on.feed(100, freeze());
    expect(on.lines.map((l) => l.text)).toEqual([]);
    const off = mount();
    off.feed(100, freeze());
    expect(off.lines.map((l) => l.text)).toEqual(['Enemy rooted.']);
  });
});

describe('defence view: an online guest (side 1)', () => {
  it('words parry, guard break, charge and rooted from side 1, and marks only its own heal as its own', () => {
    const w = world();
    const s = fakeScene();
    s.reg.set(LOCAL_SIDE_KEY, 1);
    const healed: boolean[] = [];
    (s.scene as unknown as { audio: unknown }).audio = { audio: { healed: (mine: boolean) => healed.push(mine) } };
    const lines: Announcement[] = [];
    const consume = mountDefenceView(s.scene, w.view, (l) => lines.push(l), () => ({ reduceMotion: false, highContrast: false }), w.fighters);
    consume([
      ev(SimEventKind.parried, 100, 7, { target: 1, attacker: 0, reflected: 0 }),
      ev(SimEventKind.guardBroken, 100, 9, { target: 1 }),
      ev(SimEventKind.chargeStarted, 100, 1),
      ev(SimEventKind.snag, 100, 0, { id: 1, reason: SnagEvent.rooted }),
    ]);
    expect(lines.map((l) => l.text)).toEqual(['You parried.', 'Your guard broke.', 'You charged.', 'You are rooted.']);

    const hp = (a: number, b: number): void => {
      w.chars[0] = { ...fighter(0, 0, 200), hp: a };
      w.chars[1] = { ...fighter(1, 1, 800), hp: b };
      s.events.emit('postupdate', 0, 16);
    };
    hp(50, 50);
    hp(50, 60);
    hp(60, 60);
    expect(healed).toEqual([true, false]);
  });
});
