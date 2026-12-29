import type Phaser from 'phaser';
import { describe, expect, it, vi } from 'vitest';
import { RoundPhase, SimEventKind, type RenderArcade, type RenderView, type SimEvent } from '@core/index';
import type { Announcement } from '../a11y/announcer';
import { defenceState } from '../fx/defence-view';
import { weatherState } from '../fx/weather-view';
import { Emitter } from '../fx/terrain-view-testkit';
import { rollbackPlayOnce } from '../net/withdrawn';
import { FIGHT_OVER_EVENT, FIGHT_SETTLED_EVENT } from '../platform/battle-window-events';
import { LOCAL_SIDE_KEY, LOCAL_TWO_KEY, WATCHING_KEY } from '../platform/local-side';
import { FIGHT_BANNER_TICKS, LOW_TIMER_COLOR, finalSecondsLine } from './round-announcer';
import { FIGHT_SETTLED_TICKS, mountRoundView, roundState } from './round-view';

interface FakeObject {
  text: string;
  visible: boolean;
  scale: number;
  color: string;
  destroyed: boolean;
}

function fakeScene(active: boolean): { scene: Phaser.Scene; events: Emitter; made: FakeObject[]; setActive: (a: boolean) => void } {
  const events = new Emitter();
  const made: FakeObject[] = [];
  let isActive = active;
  const obj = (): FakeObject & Record<string, unknown> => {
    const o: FakeObject & Record<string, unknown> = { text: '', visible: true, scale: 1, color: '', destroyed: false };
    const chain = (f?: (...a: never[]) => void) => (...a: never[]) => { f?.(...a); return o; };
    Object.assign(o, {
      setOrigin: chain(), setDepth: chain(), clear: chain(), fillStyle: chain(), fillCircle: chain(), lineStyle: chain(),
      strokeCircle: chain(), lineBetween: chain(), fillRect: chain(), strokeRect: chain(), setY: chain(), setBlendMode: chain(), fillEllipse: chain(), setPosition: chain(),
      setText: chain((t: string) => { o.text = t; }),
      setVisible: chain((v: boolean) => { o.visible = v; }),
      setScale: chain((s: number) => { o.scale = s; }),
      setAlpha: chain((a: number) => { o.alpha = a; }),
      setColor: chain((c: string) => { o.color = c; }),
      setFontSize: chain(),
      setLineSpacing: chain(), setAlign: chain(),
      setStroke: chain(),
      destroy: () => { o.destroyed = true; },
    });
    made.push(o);
    return o;
  };
  const scene = {
    events,
    scale: { width: 1280, displaySize: { width: 1280 } },
    sys: { isActive: () => isActive },
    registry: { values: new Map<string, unknown>(), get(k: string) { return this.values.get(k); }, set(k: string, v: unknown) { this.values.set(k, v); }, remove(k: string) { this.values.delete(k); } },
    add: { text: obj, graphics: obj },
  } as unknown as Phaser.Scene;
  return { scene, events, made, setActive: (a) => { isActive = a; } };
}

function fakeView(): { view: RenderView; arcade: RenderArcade; setTick: (t: number) => void } {
  let tick = 0;
  const arcade = {
    frozen: false, gameTick: 0, slowHold: false, comboHits: [0, 0], comboDamage: [0, 0], meter: [0, 0], magic: [0, 0], round: 0, phase: RoundPhase.intro, timer: 0, sudden: false,
    roundsWon: [0, 0], stunned: () => false, swapBlock: () => 0, supportReadyIn: () => 0, benchHealState: () => ({ down: false, hasPartner: false, full: false }), superHold: () => ({ needed: false, held: false }), invulnerable: () => false, aim: () => 0, guard: () => 1000, guarding: () => false, rooted: () => false, stunLeft: () => 0, rootLeft: () => 0, rootImmuneLeft: () => 0, mireLeft: () => 0, kbSpeed: () => 0, wallBounced: () => false, chargeIn: () => 0, dashIn: () => 0, runIn: () => 0, running: () => false, runBreakReady: () => false, superJump: () => false, roll: () => false, active: () => 0, heroId: () => 'pax', weather: 0, weatherLeft: 0, weatherCharge: [0, 0], stage: 0, swapLeft: 0, swapTo: 0, patchCount: 0, patches: [], traps: [], trapRing: [], trapOwner: [], trapLatched: [], trapPool: [], trapMoment: [], hazard: [],
  } as RenderArcade;
  const view = { get tick() { return tick; }, arcade: () => arcade, forEachCharacter: () => undefined } as unknown as RenderView;
  return { view, arcade, setTick: (t) => { tick = t; } };
}

const ev = (tick: number, kind: number, seq: number, payload: Record<string, number> = {}): SimEvent =>
  ({ ...payload, tick, sourceId: 0, kind, seq }) as SimEvent;

const prefs = (reduceMotion: boolean) => () => ({ reduceMotion, highContrast: false });

describe('round view (Phaser side, fake scenes)', () => {
  it('shows the sudden-death timer with a word and its own colour for the whole round, not only the last 10 s', () => {
    const hud = fakeScene(true);
    const v = fakeView();
    mountRoundView(fakeScene(true).scene, hud.scene, v.view, () => undefined, prefs(false));
    Object.assign(v.arcade, { round: 3, timer: 3000, sudden: true });
    v.setTick(5);
    hud.events.emit('update');
    expect(roundState(hud.scene)).toMatchObject({ timer: 'SUDDEN\n60', timerColor: '#c07ab0' });
    v.arcade.timer = 100;
    hud.events.emit('update');
    expect(roundState(hud.scene)).toMatchObject({ timer: 'SUDDEN\n02', timerColor: '#c07ab0' });
    v.arcade.sudden = false;
    hud.events.emit('update');
    expect(roundState(hud.scene)).toMatchObject({ timer: '02', timerColor: LOW_TIMER_COLOR });
  });

  it('tells a side 1 player about their own round: the card, the lines, the super and the health', () => {
    const arena = fakeScene(true);
    arena.scene.registry.set(LOCAL_SIDE_KEY, 1);
    const hud = fakeScene(true);
    hud.scene.registry.set(LOCAL_SIDE_KEY, 1);
    const v = fakeView();
    (v.view as { forEachCharacter: unknown }).forEachCharacter = (visit: (c: object) => void) => {
      visit({ id: 0, team: 0, hp: 10, maxHp: 100, flags: 0, sprite: 'fiara', element: 'fire' });
      visit({ id: 1, team: 1, hp: 80, maxHp: 100, flags: 0, sprite: 'treenoc', element: 'earth' });
    };
    const lines: Announcement[] = [];
    const feed = mountRoundView(arena.scene, hud.scene, v.view, (l) => lines.push(l), prefs(false));
    Object.assign(v.arcade, { round: 1, phase: RoundPhase.fight, timer: 450, meter: [0, 3000] });
    v.setTick(100);
    hud.events.emit('update');
    feed([ev(200, SimEventKind.ko, 0, { team: 0, perfect: 0 }), ev(350, SimEventKind.roundEnded, 0, { winner: 1, won0: 0, won1: 1 })]);
    v.setTick(350);
    expect(lines.map((l) => l.text)).toEqual([finalSecondsLine(true), 'K.O. You knocked out the enemy.', 'You win round 1. Rounds 1 to 0. Knockout. Health left 80 percent. Dealt 0 damage, took 0. Longest combo 0.']);
    expect(roundState(hud.scene)?.result).toMatchObject({ tone: 'win', title: 'ROUND 1 WON', kicker: 'ROUNDS 1 - 0' });
  });

  it('words the banner and the card for both players when two share the screen', () => {
    const arena = fakeScene(true);
    arena.scene.registry.set(LOCAL_TWO_KEY, true);
    const hud = fakeScene(true);
    hud.scene.registry.set(LOCAL_TWO_KEY, true);
    const v = fakeView();
    const feed = mountRoundView(arena.scene, hud.scene, v.view, () => undefined, prefs(false));
    Object.assign(v.arcade, { round: 1, phase: RoundPhase.fight, timer: 3000 });
    v.setTick(100);
    feed([ev(200, SimEventKind.ko, 0, { team: 0, perfect: 0 }), ev(350, SimEventKind.roundEnded, 0, { winner: 1, won0: 0, won1: 1 })]);
    v.setTick(350);
    hud.events.emit('update');
    expect(roundState(hud.scene)).toMatchObject({ sub: 'PLAYER 2 WINS ROUND 1', result: { title: 'PLAYER 2 WINS' } });
  });

  it('speaks and draws to a spectator while a replay is watched', () => {
    const arena = fakeScene(true);
    arena.scene.registry.set(WATCHING_KEY, true);
    const hud = fakeScene(true);
    hud.scene.registry.set(WATCHING_KEY, true);
    const v = fakeView();
    const lines: Announcement[] = [];
    const feed = mountRoundView(arena.scene, hud.scene, v.view, (l) => lines.push(l), prefs(false));
    Object.assign(v.arcade, { round: 1, phase: RoundPhase.fight, timer: 3000 });
    v.setTick(100);
    feed([ev(200, SimEventKind.ko, 0, { team: 0, perfect: 0 }), ev(350, SimEventKind.roundEnded, 0, { winner: 1, won0: 0, won1: 1 })]);
    v.setTick(350);
    hud.events.emit('update');
    expect(roundState(hud.scene)).toMatchObject({ sub: 'PLAYER 2 WINS ROUND 1', result: { title: 'PLAYER 2 WINS' } });
    const said = lines.map((l) => l.text).join(' ');
    expect(said).toContain('K.O. Player 2 knocked out Player 1.');
    expect(said).toContain('Player 2 wins round 1.');
    expect(said).not.toMatch(/\byou\b/i);
  });

  it.each([false, true])('gives the WINS captions\' row to FINAL SECONDS while it shows (reduced motion %s)', (reduced) => {
    const hud = fakeScene(true);
    const v = fakeView();
    mountRoundView(fakeScene(true).scene, hud.scene, v.view, () => undefined, prefs(reduced));
    const wins = (): boolean[] => hud.made.filter((o) => o.text === 'WINS').map((o) => o.visible);
    Object.assign(v.arcade, { round: 1, phase: RoundPhase.fight, timer: 3000 });
    v.setTick(5);
    hud.events.emit('update');
    expect(wins()).toEqual([true, true]);
    v.arcade.timer = 400;
    hud.events.emit('update');
    expect(roundState(hud.scene)?.cue).toBe('FINAL SECONDS');
    expect(wins()).toEqual([false, false]);
    v.arcade.timer = 3000;
    hud.events.emit('update');
    expect(wins()).toEqual([true, true]);
  });

  it('writes a WINS caption under each side pair, centred on it', () => {
    const hud = fakeScene(true);
    mountRoundView(fakeScene(true).scene, hud.scene, fakeView().view, () => undefined, prefs(false));
    expect(hud.made.filter((o) => o.text === 'WINS')).toHaveLength(2);
  });

  it('waits for the Hud create, draws the timer, pips and banner from pooled objects, and tears down to 0 listeners', () => {
    const arena = fakeScene(true);
    const hud = fakeScene(false);
    const v = fakeView();
    const lines: Announcement[] = [];
    const feed = mountRoundView(arena.scene, hud.scene, v.view, (l) => lines.push(l), prefs(false));
    expect(hud.made).toHaveLength(0);
    hud.setActive(true);
    hud.events.emit('create');
    expect(hud.made).toHaveLength(13);
    expect(roundState(hud.scene)).toMatchObject({ main: 'ROUND 1', visible: true, timer: '90', won: [0, 0], scale: 2 });

    // Round 0 (before the first tick) has no timer yet: the full one is shown.
    v.setTick(1);
    Object.assign(v.arcade, { round: 1, timer: 4500 });
    feed([ev(1, SimEventKind.roundStarted, 0, { round: 1 })]);
    v.setTick(31);
    hud.events.emit('update');
    expect(roundState(hud.scene)).toMatchObject({ main: 'ROUND 1', scale: 1 });
    v.setTick(91);
    v.arcade.phase = RoundPhase.fight;
    feed([ev(91, SimEventKind.fight, 0)]);
    v.arcade.timer = 450;
    hud.events.emit('update');
    expect(roundState(hud.scene)).toMatchObject({ main: 'FIGHT!', visible: true, timer: '09' });
    expect(hud.made[2]?.color).toBe(LOW_TIMER_COLOR);
    v.setTick(91 + FIGHT_BANNER_TICKS - 1);
    hud.events.emit('update');
    expect(roundState(hud.scene)?.visible).toBe(true);
    v.setTick(91 + FIGHT_BANNER_TICKS);
    hud.events.emit('update');
    expect(roundState(hud.scene)?.visible).toBe(false);
    v.arcade.roundsWon[0] = 1;
    feed([ev(200, SimEventKind.ko, 0, { team: 1, perfect: 0 }), ev(350, SimEventKind.roundEnded, 0, { winner: 0, won0: 1, won1: 0 })]);
    v.setTick(350);
    hud.events.emit('update');
    // the result card names the result on every size, so the banner steps aside under it (QA r29)
    expect(roundState(hud.scene)).toMatchObject({ main: 'K.O.', sub: 'YOU WIN ROUND 1', visible: false, won: [1, 0] });
    // the result card carries the verdict, so the banner's duplicate line is hidden while it is up
    expect(hud.made[1]).toMatchObject({ text: 'YOU WIN ROUND 1', visible: false });
    expect(lines.map((l) => l.text)).toEqual(['Round 1.', 'Fight!', 'Final seconds.', 'K.O. You knocked out the enemy.', 'You win round 1. Rounds 1 to 0. Knockout. Health left 0 percent. Dealt 0 damage, took 0. Longest combo 0.']);
    // The nine objects (banner, timer, pips, halo, band, two card bands, two cards), plus the result card's five made on the first result: nothing is made per frame or per banner.
    expect(hud.made).toHaveLength(18);
    feed([ev(351, SimEventKind.roundStarted, 0, { round: 2 })]);
    expect(hud.made).toHaveLength(18);
    expect(roundState(hud.scene)?.result).toMatchObject({ visible: true, tone: 'win', title: 'ROUND 1 WON', kicker: 'ROUNDS 1 - 0' });

    arena.events.emit('shutdown');
    expect(arena.events.count).toBe(0);
    expect(hud.events.count).toBe(0);
    expect(hud.made.every((o) => o.destroyed)).toBe(true);
    expect(roundState(hud.scene)).toBeUndefined();
  });

  it('sends tte:fight-settled once, FIGHT_SETTLED_TICKS after the FIGHT! banner ends (fight time, PHONE-2)', () => {
    const seen: string[] = [];
    const target = new EventTarget();
    for (const n of [FIGHT_OVER_EVENT, FIGHT_SETTLED_EVENT]) target.addEventListener(n, () => seen.push(n));
    vi.stubGlobal('window', target);
    try {
      const arena = fakeScene(true);
      const hud = fakeScene(true);
      const v = fakeView();
      const feed = mountRoundView(arena.scene, hud.scene, v.view, () => undefined, prefs(false));
      v.setTick(1);
      Object.assign(v.arcade, { round: 1, timer: 4500 });
      feed([ev(1, SimEventKind.roundStarted, 0, { round: 1 })]);
      v.setTick(91);
      v.arcade.phase = RoundPhase.fight;
      feed([ev(91, SimEventKind.fight, 0)]);
      const over = 91 + FIGHT_BANNER_TICKS;
      v.setTick(over - 1);
      hud.events.emit('update');
      expect(seen).toEqual([]);
      v.setTick(over);
      hud.events.emit('update');
      expect(seen).toEqual([FIGHT_OVER_EVENT]);
      v.setTick(over + FIGHT_SETTLED_TICKS - 1);
      hud.events.emit('update');
      expect(seen).toEqual([FIGHT_OVER_EVENT]);
      v.setTick(over + FIGHT_SETTLED_TICKS);
      hud.events.emit('update');
      expect(seen).toEqual([FIGHT_OVER_EVENT, FIGHT_SETTLED_EVENT]);
      v.setTick(over + FIGHT_SETTLED_TICKS + 50);
      hud.events.emit('update');
      expect(seen).toEqual([FIGHT_OVER_EVENT, FIGHT_SETTLED_EVENT]);
      expect(FIGHT_SETTLED_TICKS * 20).toBe(2500);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('builds at once in a running Hud; reduced motion drops the scale-in and keeps the text; Hud destroy also tears down', () => {
    const arena = fakeScene(true);
    const hud = fakeScene(true);
    const v = fakeView();
    mountRoundView(arena.scene, hud.scene, v.view, () => undefined, prefs(true));
    expect(hud.made).toHaveLength(13);
    expect(roundState(hud.scene)).toMatchObject({ main: 'ROUND 1', visible: true, scale: 1 });
    hud.events.emit('destroy');
    expect(arena.events.count + hud.events.count).toBe(0);
  });

  it('with the Arena fighter pool it mounts the defence and weather views in the Arena, feeds them the same events, and all leave', () => {
    const arena = fakeScene(true);
    const hud = fakeScene(true);
    const v = fakeView();
    const view = Object.assign(Object.create(v.view) as RenderView, { forEachCharacter: () => undefined, forEachProjectile: () => undefined });
    const lines: Announcement[] = [];
    const feed = mountRoundView(arena.scene, hud.scene, view, (l) => lines.push(l), prefs(false), { peek: () => undefined });
    expect(defenceState(arena.scene)).toMatchObject({ shields: 0, pops: [] });
    expect(weatherState(arena.scene)).toMatchObject({ kind: 0, call: '' });
    // The defence view's three Graphics (trail, rope back, over) in the Arena (the weather view makes its objects on the first weather); the
    // round view's shutdown and destroy listeners, and the defence, clash and weather views' postupdate, shutdown and
    // destroy (the clash view makes its Graphics on the first clash); the round, weather and super area views' rollback
    // listeners; and the defence view's retraction listener (heals a rollback takes back).
    expect(arena.made).toHaveLength(3);
    expect(arena.events.count).toBe(15);
    feed([ev(1, SimEventKind.roundStarted, 0, { round: 1 }), ev(2, SimEventKind.weatherChanged, 0, { weather: 2, prev: 0, team: 1 })]);
    expect(lines.map((l) => l.text)).toEqual(['Round 1.', 'The enemy called Rain: water hits harder, fire softer.']);
    expect(weatherState(arena.scene)?.call).toBe('Rain!');
    // A clash reaches the clash burst through the defence view: its one Graphics.
    const before = arena.made.length;
    feed([ev(3, SimEventKind.clash, 2, { a: 2, b: 3, winner: -1, x: 400, y: 300, ea: 0, eb: 0 })]);
    expect(arena.made).toHaveLength(before + 1);
    arena.events.emit('shutdown');
    expect(arena.events.count + hud.events.count).toBe(0);
    expect(weatherState(arena.scene)).toBeUndefined();
    expect(defenceState(arena.scene)).toBeUndefined();
  });

  it('a view torn down before the Hud ever ran makes nothing and holds no listener', () => {
    const arena = fakeScene(true);
    const hud = fakeScene(false);
    mountRoundView(arena.scene, hud.scene, fakeView().view, () => undefined, prefs(false));
    arena.events.emit('destroy');
    expect(arena.events.count + hud.events.count).toBe(0);
    hud.events.emit('create');
    expect(hud.made).toHaveLength(0);
  });
});

describe('round view after a rollback takes events back', () => {
  function online() {
    const arena = fakeScene(true);
    const hud = fakeScene(true);
    const v = fakeView();
    (v.view as { forEachCharacter: unknown }).forEachCharacter = (visit: (c: object) => void) => {
      visit({ id: 0, team: 0, hp: 100, maxHp: 100, flags: 0, sprite: 'fiara', element: 'fire' });
      visit({ id: 1, team: 1, hp: 80, maxHp: 100, flags: 0, sprite: 'treenoc', element: 'earth' });
    };
    const show = mountRoundView(arena.scene, hud.scene, v.view, () => undefined, prefs(false));
    const once = rollbackPlayOnce(arena.scene, () => undefined);
    Object.assign(v.arcade, { round: 1, phase: RoundPhase.fight, timer: 3000 });
    const feed = (tick: number, events: SimEvent[], retracted: SimEvent[] = []): void => {
      v.setTick(tick);
      show(once.fresh(events, retracted));
    };
    return { hud, feed };
  }
  const ko = ev(200, SimEventKind.ko, 0, { team: 1, perfect: 1 });

  it('leaves no K.O. banner, and shows the K.O. that does come, even on an earlier tick', () => {
    const { hud, feed } = online();
    feed(200, [ko]);
    expect(roundState(hud.scene)).toMatchObject({ main: 'K.O.', sub: 'PERFECT', visible: true });
    feed(204, [], [ko]);
    expect(roundState(hud.scene)).toMatchObject({ main: '', visible: false });
    feed(205, [ev(198, SimEventKind.ko, 0, { team: 0, perfect: 0 })]);
    expect(roundState(hud.scene)).toMatchObject({ main: 'K.O.', sub: '', visible: true });
  });

  it('shows the same K.O. again when it returns', () => {
    const { hud, feed } = online();
    feed(200, [ko]);
    feed(204, [], [ko]);
    feed(205, [ko]);
    expect(roundState(hud.scene)).toMatchObject({ main: 'K.O.', visible: true });
  });

  it('keeps the phantom K.O. and the super that was not cast off the round result', () => {
    const { hud, feed } = online();
    const cast = ev(150, SimEventKind.superStarted, 1, { caster: 0 });
    feed(150, [cast]);
    feed(154, [], [cast]);
    feed(200, [ko]);
    feed(204, [], [ko]);
    feed(300, [ev(300, SimEventKind.timeOver, 0), ev(300, SimEventKind.roundEnded, 1, { winner: 0, won0: 1, won1: 0 })]);
    const card = roundState(hud.scene)?.result;
    expect(card?.headline).toContain('TIME');
    expect(card?.headline.toUpperCase()).not.toContain('PERFECT');
    expect(card?.lines.join(' ').toUpperCase()).not.toContain('SUPER');
    expect(roundState(hud.scene)?.main).not.toBe('PERFECT');
  });
});
