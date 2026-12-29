import { describe, expect, it } from 'vitest';
import { EntityFlag, GNARL_OWNER, LEECH_OWNER, SHELL_OWNER, TRAP_BOX_PX, TrapKind, arcadePlayfield, type RenderArcade, type RenderView } from '@core/index';
import { fakeScene } from './terrain-view-testkit';
import { trapLabel } from './trap-fx';
import { LOCAL_SIDE_KEY, LOCAL_TWO_KEY } from '../platform/local-side';
import { mountTrapView, trapState } from './trap-view';

const TEXT_W = 120;

interface FakeText {
  x: number;
  y: number;
  displayWidth: number;
  text: string;
  destroyed: boolean;
  alpha: number;
  depth: number;
  backing: string;
}

/** Mounts the trap view on a fake scene; `traps` is the flat RenderArcade.traps block (stride TRAP_VIEW_STRIDE). */
function mount(traps: number[], side: 0 | 1 = 0, two = false, owner = '', latched = 0, host?: { x: number; y: number }) {
  const arena = fakeScene();
  arena.scene.registry.set(LOCAL_SIDE_KEY, side);
  arena.scene.registry.set(LOCAL_TWO_KEY, two);
  // The testkit's text fake has no displayWidth or x (its proxy would hand back functions), so give each text real geometry.
  const texts: FakeText[] = [];
  (arena.scene.add as unknown as { text: () => unknown }).text = () => {
    const t = {
      x: 0, y: 0, displayWidth: TEXT_W, text: '', destroyed: false, alpha: 1, depth: 0, backing: '',
      setOrigin: () => t,
      setDepth: (d: number) => { t.depth = d; return t; },
      setAlpha: (a: number) => { t.alpha = a; return t; },
      setBackgroundColor: (c: string) => { t.backing = c; return t; },
      setPadding: () => t,
      setText: (s: string) => { t.text = s; return t; },
      setPosition: (x: number, y: number) => { t.x = x; t.y = y; return t; },
      setVisible: () => t,
      destroy: () => { t.destroyed = true; },
    };
    texts.push(t);
    return t;
  };
  const arcade = { traps, trapOwner: [owner], trapRing: [], trapLatched: [latched], trapPool: [], trapMoment: [] } as unknown as RenderArcade;
  const forEachCharacter = (visit: (c: unknown) => void): void => { if (host) visit({ team: 1, flags: EntityFlag.alive, w: 80, h: 80, ...host }); };
  const view = { tick: 100, arcade: () => arcade, forEachCharacter } as unknown as RenderView;
  mountTrapView(arena.scene, view, () => false);
  return { ...arena, texts, frame: () => { arena.events.emit('postupdate', 0, 16); } };
}

const slot = (kind: number, x: number, y: number, team: number, armLeft: number, lifeLeft: number): number[] => [kind, x, y, team, armLeft, lifeLeft];

describe('trap view probe', () => {
  it('is undefined before mount and holds no markers before the first frame', () => {
    expect(trapState(fakeScene().scene)).toBeUndefined();
    const m = mount([]);
    expect(trapState(m.scene)).toEqual([]);
    m.frame();
    expect(trapState(m.scene)).toEqual([]);
  });

  it('one live trap gives one marker with its label and a drawn extent around x', () => {
    const pf = arcadePlayfield();
    const x = pf.x + pf.w / 2;
    const m = mount([...slot(TrapKind.fireBomb, x, 400, 1, 20, 500), ...slot(0, 0, 0, 0, 0, 0)]);
    m.frame();
    const markers = trapState(m.scene) ?? [];
    expect(markers).toHaveLength(1);
    const [mk] = markers;
    expect(mk?.label).toBe(trapLabel(TrapKind.fireBomb, 1, 20));
    expect(mk?.label).toBe('Foe Fire Bomb (arming)');
    expect(mk?.x).toBe(x);
    expect(mk?.drawnL).toBeLessThanOrEqual(x);
    expect(mk?.drawnR).toBeGreaterThanOrEqual(x);
    expect((mk?.drawnR ?? 0) - (mk?.drawnL ?? 0)).toBeGreaterThanOrEqual(TRAP_BOX_PX);
  });

  it('side 1 reads its own trap without "Foe" and the team 0 trap with it; the marker keeps the sim team', () => {
    const labels = [1, 0].map((team) => {
      const m = mount(slot(TrapKind.fireBomb, 600, 400, team, 20, 500), 1);
      m.frame();
      return trapState(m.scene)?.map((mk) => [mk.team, mk.label]);
    });
    expect(labels).toEqual([[[1, 'Fire Bomb (arming)']], [[0, 'Foe Fire Bomb (arming)']]]);
  });

  it('local two-player labels each trap P1 or P2, never "Foe"', () => {
    const m = mount([...slot(TrapKind.fireBomb, 600, 400, 0, 0, 500), ...slot(TrapKind.fireBomb, 900, 400, 1, 0, 500)], 0, true);
    m.frame();
    expect(trapState(m.scene)?.map((mk) => mk.label)).toEqual(['P1 Fire Bomb', 'P2 Fire Bomb']);
  });

  // Was trap-art.spec.ts "a trap laid against the left/right wall is not cut off": the drawn extent (decal, ring, label) stays inside 0..1920 while arming and armed.
  it.each([['left', 0], ['right', 1864]] as const)('a trap at the %s wall (x %i) keeps its decal, ring and label on screen, arming then armed', (_side, x) => {
    for (const armLeft of [16, 0]) {
      const m = mount(slot(TrapKind.spike, x, 560, 0, armLeft, 200));
      m.frame();
      const [mk] = trapState(m.scene) ?? [];
      expect(mk?.x).toBe(x);
      expect(mk?.label.includes('arming')).toBe(armLeft > 0);
      expect(mk?.drawnL).toBeGreaterThanOrEqual(0);
      expect(mk?.drawnR).toBeLessThanOrEqual(1920);
    }
  });

  it('an empty slot (kind 0) draws no marker', () => {
    const m = mount(slot(0, 300, 300, 0, 0, 0));
    m.frame();
    expect(trapState(m.scene)).toEqual([]);
  });

  it('is undefined again after shutdown or destroy, with no listener or object left', () => {
    for (const how of ['shutdown', 'destroy']) {
      const m = mount(slot(TrapKind.spike, 600, 400, 0, 0, 500));
      m.frame();
      expect(trapState(m.scene)).toHaveLength(1);
      m.events.emit(how);
      expect(trapState(m.scene)).toBeUndefined();
      expect(m.events.count).toBe(0);
      expect(m.made.every((o) => o.destroyed)).toBe(true);
    }
  });
  // online-result-play-again-destroy-pageerror: a live trap in slot 1 with slot 0 empty made labels[1] only, so teardown iterated a hole and threw "reading 'destroy'".
  it('tears down with no error when a label slot was never made (empty slot before a live trap)', () => {
    const m = mount([...slot(0, 0, 0, 0, 0, 0), ...slot(TrapKind.spike, 600, 400, 0, 20, 500)]);
    m.frame();
    expect(m.texts).toHaveLength(1);
    expect(() => { m.events.emit('destroy'); }).not.toThrow();
    expect(m.texts[0]?.destroyed).toBe(true);
  });
});

describe('the Mote Swarm arming label reads over what lies under it', () => {
  it('has a dark backing at full strength above the swarm layer, and hands the slot back bare', () => {
    const traps = slot(TrapKind.minion, 600, 400, 0, 20, 500);
    const m = mount(traps);
    m.frame();
    const [t] = m.texts;
    expect(t?.backing).toMatch(/^#0a0806/);
    expect(t?.alpha).toBe(1);
    expect(t?.depth).toBeGreaterThan(2);
    traps[0] = TrapKind.fireBomb;
    m.frame();
    expect(t?.backing).toBe('');
    expect(t?.alpha).toBeLessThan(1);
    expect(t?.depth).toBeLessThan(0);
  });
});

describe('the trap ring shows the reach that can hurt', () => {
  const width = (owner: string): number => {
    const m = mount(slot(TrapKind.spike, 600, 400, 0, 0, 500), 0, false, owner);
    m.frame();
    const [mk] = trapState(m.scene) ?? [];
    return (mk?.drawnR ?? 0) - (mk?.drawnL ?? 0);
  };
  it('is wider for the Gnarlroot sapling whip, and only the art for a shell that hurts nobody', () => {
    expect(width('')).toBeCloseTo(104, 6);
    expect(width(GNARL_OWNER)).toBeCloseTo(140, 6);
    expect(width(SHELL_OWNER)).toBeCloseTo(70, 6);
  });
  it('a latched Brine Leech is drawn on the legs of the fighter it drains, not where it caught hold', () => {
    const m = mount(slot(TrapKind.puddle, 200, 700, 0, 0, 100), 0, false, LEECH_OWNER, 1, { x: 1000, y: 500 });
    m.frame();
    const [mk] = trapState(m.scene) ?? [];
    expect([mk?.x, mk?.y]).toEqual([1012, 538]);
  });
});
