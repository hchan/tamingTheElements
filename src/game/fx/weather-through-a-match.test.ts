// Real sim matches fed to the real weather, sky and overlay views on fake scenes, checked at every tick: what is on screen
// follows the called weather and the sky through casts, round changes and crossfades (weather-through-a-match-1228).
import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import {
  ARCADE_T, ARCADE_TEAM_BASE, ArcadeT, CHARACTERS, Cmd, createMatch, createRenderView, SimEventKind, step, WEATHER_CHARGE_FULL, WEATHER_TICKS,
  type Command, type Element, type SimEvent, type SimWorld,
} from '@core/index';
import { arcadeSetup } from '../app/arcade-setup';
import { DEFAULT_PICK } from '../app/arcade-pick';
import { seedForStage } from '../app/tour-match';
import { mountAmbientWeatherView } from './ambient-weather-view';
import { ambientOverlayState, mountAmbientOverlays } from './ambient-overlays-view';
import { mountWeatherView, weatherState } from './weather-view';
import { WEATHER_NAMES } from './weather-fx';

interface Obj { readonly kind: string; visible: boolean; text: string; dead: boolean; width: number; height: number }

/** A scene whose game objects take any setter; `made` keeps every object so a test can count the live particle emitters. */
function fakeScene(): { scene: Phaser.Scene; emit: (name: string) => void; made: Obj[] } {
  const map = new Map<string, Set<(...a: unknown[]) => void>>();
  const bag = (n: string): Set<(...a: unknown[]) => void> => {
    let s = map.get(n);
    if (!s) map.set(n, (s = new Set()));
    return s;
  };
  const events = {
    on: (n: string, f: () => void) => { bag(n).add(f); return events; },
    once: (n: string, f: () => void) => { bag(n).add(f); return events; },
    off: (n: string, f: () => void) => { bag(n).delete(f); return events; },
  };
  const made: Obj[] = [];
  const object = (kind: string): Obj => {
    const o: Obj = { kind, visible: true, text: '', dead: false, width: 100, height: 20 };
    const proxy: Obj = new Proxy(o, {
      get(target, key: string) {
        if (key in target) return target[key as keyof Obj];
        if (key === 'destroy') return () => { target.dead = true; };
        if (key === 'getAliveParticleCount') return () => 0;
        return (a: unknown) => {
          if (key === 'setVisible') target.visible = a as boolean;
          if (key === 'setText') target.text = a as string;
          return proxy;
        };
      },
    });
    made.push(proxy);
    return proxy;
  };
  const registry = new Map<string, unknown>();
  const scene = {
    events,
    registry: { get: (k: string) => registry.get(k), set: (k: string, v: unknown) => void registry.set(k, v) },
    scale: { width: 1280, displaySize: { width: 1280 } },
    game: { loop: { delta: 20 } },
    cameras: { main: { worldView: { x: 0, width: 1280 } } },
    sys: { isActive: () => true },
    textures: { exists: () => true },
    add: { graphics: () => object('graphics'), text: () => object('text'), particles: () => object('particles'), rectangle: () => object('rectangle') },
  } as unknown as Phaser.Scene;
  return { scene, emit: (n) => { for (const f of [...bag(n)]) f(0, 20); }, made };
}

type Stage = Exclude<Element, 'void'>;
const hero = (element: Element): (typeof CHARACTERS)[number]['id'] => {
  const c = CHARACTERS.find((d) => d.element === element);
  if (!c) throw new Error(`no ${element} hero`);
  return c.id;
};

/** A match against Water on `stage` (a Fire player by default), with the three views mounted as the Arena mounts them. */
function fight(stage: Stage, base = 1, player: Element = 'fire') {
  const world: SimWorld = createMatch(arcadeSetup({ ...DEFAULT_PICK, player: hero(player), enemy: hero('water'), stage }, seedForStage(base * 5000, stage)));
  const view = createRenderView(world);
  const arena = fakeScene();
  const hud = fakeScene();
  const prefs = { reduceMotion: false, highContrast: false };
  mountAmbientOverlays(arena.scene, view, base, () => prefs.reduceMotion);
  mountAmbientWeatherView(arena.scene, view, base, () => prefs.reduceMotion, () => view.ambientWeather());
  const consume = mountWeatherView(arena.scene, hud.scene, view, () => undefined, () => prefs);
  return {
    view,
    /** One sim tick with `cmds`, the views fed and drawn. */
    tick(cmds: readonly [Command, Command] = [0, 0]): readonly SimEvent[] {
      const events = step(world, cmds);
      consume(events);
      arena.emit('postupdate');
      return events;
    },
    /** The next tick on which `team` presses the weather button with a full charge. */
    charge(team: number): Command {
      world.state.arcade[ARCADE_TEAM_BASE + team * ARCADE_T + ArcadeT.weatherCharge] = WEATHER_CHARGE_FULL;
      return Cmd.weather;
    },
    weather() {
      const s = weatherState(arena.scene);
      if (!s) throw new Error('weather view not mounted');
      return s;
    },
    sky() {
      const s = ambientOverlayState(arena.scene);
      if (!s) throw new Error('overlay view not mounted');
      return s;
    },
    liveEmitters: () => arena.made.filter((o) => o.kind === 'particles' && !o.dead).length,
  };
}

/** The tick (counted from 1) on which an idle match on `stage` calls time over. */
function timeOverAt(stage: Stage): number {
  const m = fight(stage);
  for (let t = 1; t < 8000; t++) if (m.tick().some((e) => e.kind === SimEventKind.timeOver)) return t;
  throw new Error('no time over');
}

describe('a called weather and the next round', () => {
  it('leaves no called line, badge, tint or particles once the round reset ends it', () => {
    const over = timeOverAt('fire');
    const m = fight('fire');
    let ended = false;
    let fought = 0;
    for (let t = 1; t < over + 400; t++) {
      const events = m.tick(t === over - 5 ? [m.charge(0), 0] : [0, 0]); // called just before time over
      if (events.some((e) => e.kind === SimEventKind.weatherEnded)) ended = true;
      if (t === over - 5) expect(m.weather().call).toBe('Sunshine!');
      if (!ended) continue;
      if (events.some((e) => e.kind === SimEventKind.fight)) fought = t;
      expect(m.weather(), `tick ${String(t)}, ${String(t - over)} after time over`).toMatchObject({ call: '', label: '', tint: 0, particles: 0, emitters: 0 });
    }
    expect(ended).toBe(true);
    expect(fought).toBeGreaterThan(over);
  });
});

describe('the sky through a long fight', () => {
  /** Calls by team 0, team 1, then both on one tick, over and over. */
  const calls = (t: number): readonly number[] => (t % 2100 === 700 ? [0] : t % 2100 === 1400 ? [1] : t % 2100 === 0 ? [0, 1] : []);

  it.each(['fire', 'water', 'earth', 'air'] as const)('on the %s stage every particle layer is the called weather or the sky, and SKY RAIN and SKY WIND have theirs', (stage) => {
    const m = fight(stage);
    let casts = 0;
    let doubles = 0;
    let skyTicks = 0;
    let uncalled = 'clear';
    for (let t = 1; t < 4500; t++) {
      const now = calls(t);
      const events = m.tick([now.includes(0) ? m.charge(0) : 0, now.includes(1) ? m.charge(1) : 0]);
      const changed = events.filter((e) => e.kind === SimEventKind.weatherChanged);
      casts += changed.length;
      const w = m.weather();
      const last = changed[changed.length - 1];
      if (changed.length > 1) doubles++;
      // Two calls on one tick: the one the sim keeps is the one named.
      if (last) expect([w.kind, w.call]).toEqual([last['weather'], `${WEATHER_NAMES[(last['weather'] ?? 0) - 1] ?? ''}!`]);
      const sky = m.sky();
      const at = `tick ${String(t)} sky ${JSON.stringify(m.view.ambientWeather())} overlay ${sky.state} badge ${w.skyBadge} called ${String(w.kind)}`;
      expect(m.liveEmitters(), at).toBe(w.emitters + sky.emitters);
      expect(sky.state === 'rain', at).toBe(w.skyBadge === 'SKY RAIN');
      expect(sky.state === 'wind', at).toBe(w.skyBadge === 'SKY WIND');
      if (sky.emitters > 0) skyTicks++;
      // Under a call the sky only lets go of what it had: a call can turn the arena, and its sky, half a second in.
      if (w.kind === 0) uncalled = sky.state;
      else expect([uncalled, 'clear'], at).toContain(sky.state);
    }
    expect(casts).toBeGreaterThanOrEqual(4);
    expect(doubles).toBeGreaterThanOrEqual(1);
    expect(skyTicks).toBeGreaterThan(500);
  });
});

describe('a called weather over sky rain or wind', () => {
  // The sim's `AmbientKind` ints: 3 rain, 8 wind.
  // The caller is of the stage's element: another element's call turns the arena, and its sky with it.
  it.each([['water', 3, 'rain', 'SKY RAIN', 'Rain!'], ['air', 8, 'wind', 'SKY WIND', 'Gale!']] as const)('on the %s stage the sky effect goes with the call and is back the tick it ends', (stage, kind, state, badge, line) => {
    // A spell of it that outlasts a call, so the call both starts and ends over it.
    const spell = (base: number): { base: number; at: number } | undefined => {
      const m = fight(stage, base, stage);
      let since = 0;
      for (let t = 1; t < 4500; t++) {
        m.tick();
        const sky = m.view.ambientWeather();
        since = sky?.kind === kind && sky.blend === 1000 ? since || t : 0;
        if (since > 0 && t - since > WEATHER_TICKS + 50) return { base, at: since };
      }
      return undefined;
    };
    let found: { base: number; at: number } | undefined;
    for (let base = 1; base <= 12 && !found; base++) found = spell(base);
    if (!found) throw new Error(`no long ${state} in twelve matches`);
    const m = fight(stage, found.base, stage);
    for (let t = 1; t <= found.at; t++) m.tick();
    expect([m.sky().state, m.weather().skyBadge]).toEqual([state, badge]);
    m.tick([m.charge(0), 0]);
    expect([m.sky().state, m.weather().skyBadge, m.weather().call]).toEqual(['clear', '', line]);
    let ended = false;
    for (let t = 0; t < 700 && !ended; t++) ended = m.tick().some((e) => e.kind === SimEventKind.weatherEnded);
    expect(ended).toBe(true);
    expect(m.view.ambientWeather()?.kind).toBe(kind);
    expect([m.sky().state, m.weather().skyBadge, m.weather().tint]).toEqual([state, badge, 0]);
  });
});
