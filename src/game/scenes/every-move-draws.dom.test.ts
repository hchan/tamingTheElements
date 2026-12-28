// @vitest-environment happy-dom
import {
  applyArenaCheat, CHARACTERS, EntityFlag, SimEventKind, type Agent, type CharacterId, type MatchSetup, type RenderView, type SimEvent, type SimWorld,
} from '@core/index';
import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => {
  // Only what the Arena and its modules touch: the scene surface itself is the fake below.
  function Scene(): void {}
  const Events = { SHUTDOWN: 'shutdown', DESTROY: 'destroy' };
  const Phaser = { WEBGL: 2, Scale: { FIT: 3, CENTER_BOTH: 4 }, Scene, Game: function Game(): void {}, Math: {}, Events: {}, Scenes: { Events }, GameObjects: {}, Textures: {}, Tweens: {}, Input: {}, Sound: {}, Loader: { Events: { COMPLETE: 'complete' } }, Cameras: {}, Physics: {} };
  return { default: Phaser, ...Phaser };
});
const notified = vi.hoisted((): string[] => []);
vi.mock('../platform/storage/notices', async (real) => ({ ...(await real<Record<string, unknown>>()), notify: (t: string) => { notified.push(t); } }));

import { arcadeBot, arcadeLaunch } from '../app/arcade-setup';
import { ARCADE_RACES, type ArcadePick } from '../app/arcade-pick';
import manifest from '../assets/manifest.generated.json';
import { manifestToLoadList } from '../assets/load-list';
import { fakeCtx } from '../audio/arcade-audio-testkit';
import { cueFor } from '../audio/sound-map';
import { AI_ICON_SLOTS, aiIconKey } from '../hud/ability-icon-art';
import { ACTION_SHEET } from '../hud/action-bar';
import { Arena } from './Arena';
import { PAINT_TEXTURE, STAGE_TEXTURE, TILE_TEXTURE } from './launch';

type Fn = (...a: unknown[]) => void;
const faults = new Map<string, number>();
const fault = (what: string): void => { faults.set(what, (faults.get(what) ?? 0) + 1); };

class Emitter {
  private map = new Map<string, { fn: Fn; ctx: unknown; once: boolean }[]>();
  private add(name: string, fn: Fn, ctx: unknown, once: boolean): this {
    this.map.set(name, [...(this.map.get(name) ?? []), { fn, ctx, once }]);
    return this;
  }
  on(name: string, fn: Fn, ctx?: unknown): this { return this.add(name, fn, ctx, false); }
  once(name: string, fn: Fn, ctx?: unknown): this { return this.add(name, fn, ctx, true); }
  off(name: string, fn?: Fn): this {
    this.map.set(name, (this.map.get(name) ?? []).filter((l) => fn !== undefined && l.fn !== fn));
    return this;
  }
  emit(name: string, ...args: unknown[]): boolean {
    const ls = this.map.get(name) ?? [];
    for (const l of ls) {
      if (l.once) this.map.set(name, (this.map.get(name) ?? []).filter((x) => x !== l));
      l.fn.apply(l.ctx, args);
    }
    return ls.length > 0;
  }
  listeners(name: string): Fn[] { return (this.map.get(name) ?? []).map((l) => l.fn); }
  listenerCount(name: string): number { return this.listeners(name).length; }
  names(): string[] { return [...this.map].filter(([, l]) => l.length > 0).map(([n, l]) => `${n}:${String(l.length)}`); }
}

/** A texture as the loader leaves it: its frames, and a source size big enough for any loop strip. */
interface Tex { key: string; frames: Map<string, unknown>; width: number; height: number }
const SPRITES = manifest.sprites as unknown as Record<string, { coords: number[] }>;

const context2d = (): unknown => new Proxy<Record<string, unknown>>({}, {
  get: (t, k: string): unknown => k in t ? t[k] : (...a: number[]) => {
    if (k === 'getImageData') return { data: new Uint8ClampedArray((a[2] ?? 1) * (a[3] ?? 1) * 4), width: a[2], height: a[3] };
    if (k === 'createImageData') return { data: new Uint8ClampedArray((a[0] ?? 1) * (a[1] ?? 1) * 4), width: a[0], height: a[1] };
    if (k.startsWith('create')) return { addColorStop: () => undefined };
    return k === 'measureText' ? { width: 10 } : undefined;
  },
});

/** Scans every argument of a draw call for numbers that are not finite. */
function badNumber(v: unknown, depth = 0): boolean {
  if (typeof v === 'number') return !Number.isFinite(v);
  if (depth > 1 || typeof v !== 'object' || v === null || '__fake' in v) return false;
  return Object.values(v).some((x) => badNumber(x, depth + 1));
}

interface Obj { [k: string]: unknown; kind: string; x: number; y: number; visible: boolean; alpha: number; destroyed: boolean; texture: { key: string }; name: string }

/** A camera's or object's filter list: each filter takes any colour-matrix call and checks its numbers. */
function filterList(): Record<string, () => unknown> {
  const matrix = new Proxy({}, { get: () => (...a: unknown[]) => { if (a.some((v) => badNumber(v))) fault('colour matrix given a number that is not finite'); } });
  const add = (): unknown => ({ active: true, strength: 0, colorMatrix: matrix });
  return { addVignette: add, addColorMatrix: add, addGlow: add, addBlur: add, add, remove: () => undefined };
}

/** The fake Phaser scene: the chainable objects of the view test kits, plus checks on every value the game hands them. */
function fakePhaser() {
  const textures = new Map<string, Tex>();
  const addTexture = (key: string, width = 1024, height = 1024): Tex => {
    const t = { key, frames: new Map<string, unknown>(), width, height };
    textures.set(key, t);
    return t;
  };
  for (const k of ['__DEFAULT', '__WHITE', '__MISSING', ACTION_SHEET, STAGE_TEXTURE, PAINT_TEXTURE, TILE_TEXTURE, ...AI_ICON_SLOTS.map(aiIconKey)]) addTexture(k);
  for (const e of manifestToLoadList('/')) {
    if (e.kind !== 'image') continue;
    const [, , w = 80] = SPRITES[e.key.replace(/^sprite:/, '')]?.coords ?? [];
    addTexture(e.key, e.key.endsWith('Loop') ? w * 8 : 4096, 4096);
  }
  const objects = new Set<Obj>();

  const textureOf = (key: string): unknown => {
    const t = textures.get(key);
    if (!t) fault(`textures.get of unknown key ${key}`);
    const source = { width: t?.width ?? 1, height: t?.height ?? 1 };
    return {
      key,
      add: (name: string | number, _i: number, x: number, y: number, width: number, height: number) => {
        if (badNumber([x, y, width, height])) fault(`frame ${key}/${String(name)} rect NaN`);
        t?.frames.set(String(name), { name: String(name), width, height, cutX: x, cutY: y, cutWidth: width, cutHeight: height, customData: {} });
      },
      has: (name: string | number) => t?.frames.has(String(name)) ?? false,
      get: (name: string | number) => t?.frames.get(String(name)) ?? { ...source, name: String(name), cutX: 0, cutY: 0, cutWidth: source.width, cutHeight: source.height, customData: {} },
      getSourceImage: () => source,
      setFilter: () => undefined,
      refresh: () => undefined,
      getContext: context2d,
      context: context2d(),
      source: [source],
      ...source,
    };
  };

  function make(kind: string, init: Partial<Obj> = {}): Obj {
    const events = new Emitter();
    const data = new Map<string, unknown>();
    const o: Obj = {
      __fake: true, kind, x: 0, y: 0, visible: true, alpha: 1, destroyed: false, texture: { key: '__DEFAULT' }, name: '', active: true, depth: 0,
      width: 100, height: 30, scaleX: 1, scaleY: 1, originX: 0.5, originY: 0.5, rotation: 0, angle: 0, flipX: false, frame: { name: '__BASE' }, list: [], filters: { internal: filterList(), external: filterList() }, ...init,
    };
    const texture = (key: string, frame?: unknown): void => {
      if (!textures.has(key)) fault(`${kind} given unknown texture ${key}`);
      o.texture = { key };
      if (frame !== undefined) setFrame(frame);
    };
    const setFrame = (frame: unknown): void => {
      const name = String(frame);
      if (kind !== 'tileSprite' && name !== '__BASE' && !textures.get(o.texture.key)?.frames.has(name)) fault(`${kind} given unknown frame ${o.texture.key}/${name}`);
      o['frame'] = textures.get(o.texture.key)?.frames.get(name) ?? { name, customData: {} };
    };
    const num = (k: string): number => o[k] as number;
    const methods: Record<string, (...a: never[]) => unknown> = {
      setPosition: (x = 0, y = x) => { o.x = x; o.y = y; },
      setX: (x: number) => { o.x = x; },
      setY: (y: number) => { o.y = y; },
      setVisible: (v: boolean) => { o.visible = v; },
      setAlpha: (a = 1) => { o.alpha = a; },
      setDepth: (d: number) => { o['depth'] = d; },
      setName: (n: string) => { o.name = n; },
      setOrigin: (x = 0.5, y = x) => { o['originX'] = x; o['originY'] = y; },
      setScale: (x = 1, y = x) => { o['scaleX'] = x; o['scaleY'] = y; },
      setDisplaySize: (w: number, h: number) => { o['scaleX'] = w / num('width'); o['scaleY'] = h / num('height'); },
      setSize: (w: number, h: number) => { o['width'] = w; o['height'] = h; },
      setAngle: (d = 0) => { o['angle'] = d; o['rotation'] = (d * Math.PI) / 180; },
      setRotation: (r = 0) => { o['rotation'] = r; o['angle'] = (r * 180) / Math.PI; },
      setFlipX: (f: boolean) => { o['flipX'] = f; },
      setTexture: texture,
      setFrame,
      setText: (t: unknown) => {
        o['text'] = String(t);
        if (/NaN|undefined|Infinity|\[object/.test(String(t))) fault(`text shows "${String(t)}"`);
      },
      destroy: () => { o.destroyed = true; objects.delete(proxy); events.emit('destroy'); },
      generateTexture: (k: string) => { addTexture(k); },
      setData: (k: string, v: unknown) => { data.set(k, v); },
      getData: (k: string) => data.get(k),
      on: (n: string, f: Fn) => { events.on(n, f); },
      once: (n: string, f: Fn) => { events.once(n, f); },
      off: (n: string, f: Fn) => { events.off(n, f); },
    };
    const returns = new Set(['getData']);
    const proxy: Obj = new Proxy(o, {
      get(t, k) {
        if (typeof k !== 'string') return undefined;
        if (k === 'displayWidth') return num('width') * Math.abs(num('scaleX'));
        if (k === 'displayHeight') return num('height') * Math.abs(num('scaleY'));
        if (k in t) return t[k];
        if (k === 'then') return undefined;
        return (...a: unknown[]) => {
          if (a.some((v) => badNumber(v))) fault(`${kind}.${k} given a number that is not finite`);
          const r = methods[k]?.(...(a as never[]));
          return returns.has(k) ? r : proxy;
        };
      },
      set(t, k: string, v) {
        if (typeof v === 'number' && !Number.isFinite(v)) fault(`${kind}.${k} set to ${String(v)}`);
        t[k] = v;
        return true;
      },
    });
    objects.add(proxy);
    return proxy;
  }

  const image = (x: number, y: number, key: string, frame?: unknown): Obj => {
    const o = make('image', { x, y });
    (o['setTexture'] as Fn)(key, frame);
    return o;
  };
  const events = new Emitter();
  const registry = new Map<string, unknown>();
  const load = new Emitter();
  const queue: string[] = [];
  const loader = Object.assign(load, {
    image: (key: string) => { queue.push(key); },
    spritesheet: (key: string) => { queue.push(key); },
    isLoading: () => false,
    start: () => {
      for (const key of queue.splice(0)) {
        addTexture(key);
        load.emit(`filecomplete-image-${key}`);
        load.emit('filecomplete', key);
      }
      load.emit('complete');
    },
  });
  const audio = fakeCtx();
  const camera = make('camera', { width: 1280, height: 720, zoom: 1, scrollX: 0, scrollY: 0, midPoint: { x: 640, y: 360 }, worldView: { x: 0, y: 0, width: 1280, height: 720 } });
  const hudScene = { events: new Emitter(), add: {} as Record<string, unknown>, registry: undefined as unknown, textures: undefined as unknown, sys: { isActive: () => true }, cameras: { main: camera }, scale: undefined as unknown, edgeGrain: (strength: number) => { if (badNumber(strength)) fault('edge grain given a number that is not finite'); } };
  const reg = { get: (k: string) => registry.get(k), set: (k: string, v: unknown) => { registry.set(k, v); }, remove: (k: string) => { registry.delete(k); }, events: new Emitter() };
  const scale = Object.assign(new Emitter(), { width: 1280, height: 720, displaySize: { width: 1280, height: 720 }, gameSize: { width: 1280, height: 720 }, parentSize: { width: 1280, height: 720 }, setGameSize: () => undefined, refresh: () => undefined });
  const add = {
    image,
    sprite: image,
    graphics: () => make('graphics'),
    text: (x: number, y: number, t: string) => { const o = make('text', { x, y }); (o['setText'] as Fn)(t); return o; },
    rectangle: (x: number, y: number, width: number, height: number) => make('rectangle', { x, y, width, height }),
    circle: (x: number, y: number, radius: number) => make('circle', { x, y, radius }),
    container: (x = 0, y = 0) => make('container', { x, y }),
    zone: (x = 0, y = 0) => make('zone', { x, y }),
    tileSprite: (x: number, y: number, width: number, height: number, key: string) => { const o = make('tileSprite', { x, y, width, height }); (o['setTexture'] as Fn)(key); return o; },
    particles: (x: number, y: number, key: string) => { const o = make('particles', { x, y }); (o['setTexture'] as Fn)(key); return o; },
  };
  const world = {
    events,
    add,
    make: {
      graphics: () => make('graphics'),
      tilemap: () => ({
        addTilesetImage: (_n: string, key: string) => { if (!textures.has(key)) fault(`tileset given unknown texture ${key}`); return {}; },
        createLayer: () => make('layer'),
        destroy: () => undefined,
      }),
    },
    textures: {
      exists: (k: string) => textures.has(k),
      get: textureOf,
      createCanvas: (k: string, w: number, h: number) => { addTexture(k, w, h); return textureOf(k); },
      addCanvas: (k: string) => { addTexture(k); return textureOf(k); },
      addImage: (k: string) => { addTexture(k); return textureOf(k); },
      remove: (k: string) => { textures.delete(k); },
      getTextureKeys: () => [...textures.keys()],
    },
    load: loader,
    cameras: { main: camera },
    scale,
    registry: reg,
    input: new Emitter(),
    time: { now: 0 },
    game: { loop: { now: 0, delta: 20 }, renderer: { type: 2 }, events: new Emitter(), registry: reg, canvas: document.createElement('canvas') },
    sys: { isActive: () => true, game: { renderer: { type: 2 } }, settings: { status: 5 }, displayList: {}, events },
    children: {
      getAll: (k: string, v: unknown) => [...objects].filter((o) => o[k] === v),
      getByName: (n: string) => [...objects].find((o) => o.name === n) ?? null,
      get list() { return [...objects]; },
      get length() { return objects.size; },
    },
    scene: { get: () => hudScene, launch: () => undefined, isActive: () => true },
    sound: { context: audio.ctx },
    cache: { audio: { get: (k: string) => (manifest.sounds.some((s) => `snd:${s.id}` === k) ? k : undefined) } },
  };
  Object.assign(hudScene, { add, registry: reg, textures: world.textures, scale });
  return { world, events, hudScene, objects, audio, textures };
}

const MARGIN = 500;
const PLAYFIELD = { w: 1920, h: 1080 };

interface Fight { readonly pick: ArcadePick; readonly seed: number; readonly ticks: number; readonly cc?: boolean; readonly summons?: boolean }

/** A bot that also presses any button now and then, so moves land on top of each other in ways the AI would not choose. */
function restless(bot: Agent, seed: number): Agent {
  let s = seed >>> 0 || 1;
  let held = 0;
  let left = 0;
  const rnd = (n: number): number => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s % n; };
  return {
    ...bot,
    observe: (view, tick) => {
      const cmd = bot.observe(view, tick);
      if (left > 0) { left--; return held; }
      if (rnd(25) !== 0) return cmd;
      held = (1 << rnd(16)) | (rnd(2) ? 1 << rnd(4) : 0);
      left = rnd(12);
      return held;
    },
  };
}

/** Kinds these fights do not reach: the retired capture pair, the switched-off Apocalypse and a few chance moments. */
const RARE: readonly string[] = ['captured', 'captureFailed', 'guardBroken', 'timeOver', 'patchHeal', 'blastBlocked', 'apocalypse', 'ccResisted'];

interface Seen { readonly kinds: Set<number>; readonly heroes: Set<string> }

async function run(f: Fight, seen: Seen): Promise<void> {
  // One frame is one tick: the clock the fixed-step loop reads moves only here, so each fight replays the same way.
  let now = 1000;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  const { world, events, hudScene, objects, audio } = fakePhaser();
  const launch = arcadeLaunch(f.pick, f.seed, { record: false, replays: { add: () => Promise.resolve(undefined as never) }, onResult: () => undefined, cc: f.cc === true });
  const base = launch.setup;
  const setup: MatchSetup = { ...base, flags: { ...base.flags, ...(f.summons ? { withSummons: true } : {}) } };
  let meter = false;
  const arena = new Arena();
  Object.assign(arena, world);
  arena.init({ ...launch, setup, tickCheats: () => ({ godMode: false, instantSwap: false, arcadeMeter: meter, arcadeNoCooldowns: meter }) });
  arena.create();
  await vi.dynamicImportSettled();
  await vi.dynamicImportSettled();
  const a = arena as unknown as { world: SimWorld; agents: Agent[]; ended: boolean; view: RenderView; pipeline: { consume: (e: readonly SimEvent[], o: unknown) => void } };
  a.agents = [restless(arcadeBot(setup, 0, 2), f.seed + 1), restless(arcadeBot(setup, 1, 2), f.seed + 2)];
  const consume = a.pipeline.consume.bind(a.pipeline);
  a.pipeline.consume = (evs, opts) => {
    for (const e of evs) {
      seen.kinds.add(e.kind);
      const cue = cueFor(e);
      if (cue && !manifest.sounds.some((s) => s.id === cue.id)) fault(`unknown sound ${cue.id}`);
    }
    consume(evs, opts);
  };
  let over = 0;
  for (let i = 1; i <= f.ticks && over < 250; i++) {
    now += 20;
    world.game.loop.now = now;
    world.time.now = now;
    audio.ctx.currentTime = i * 0.02;
    // Bursts of full meter and no cooldowns (supers on top of everything), and now and then a fighter left on a quarter.
    meter = i % 600 > 300;
    if (i % 500 === 250) applyArenaCheat(a.world, i % 1000 === 250 ? 'myHp25' : 'enemyHp25');
    // Late on, whole rounds are cut short mid-move, so the match ends and what it leaves behind can be checked.
    if (i > 1200 && i % 400 === 0) applyArenaCheat(a.world, 'win');
    events.emit('preupdate', now, 20);
    hudScene.events.emit('preupdate', now, 20);
    arena.update();
    for (const s of [events, hudScene.events]) for (const n of ['update', 'postupdate', 'prerender']) s.emit(n, now, 20);
    if (i % 4 === 0) {
      a.view.forEachCharacter((c) => { if ((c.flags & EntityFlag.benched) === 0) seen.heroes.add(c.sprite); });
      for (const o of objects) {
        if (o.kind !== 'image' || !o.visible || o.alpha <= 0) continue;
        if (o.texture.key === '__DEFAULT') fault(`a shown picture has no texture (${o.name})`);
        if (o.x < -MARGIN || o.x > PLAYFIELD.w + MARGIN || o.y < -MARGIN || o.y > PLAYFIELD.h + MARGIN) fault(`off screen: ${o.texture.key}`);
      }
      // Every effect is pooled or destroys itself; the busiest honest moment is about 600 objects.
      if (objects.size > 1000) fault('objects pile up');
    }
    if (a.ended) over++;
  }
  if (over < 250) fault(`the match of ${f.pick.player} did not end`);
  // Leaving the fight drops every listener and every made sound has been stopped.
  events.emit('shutdown');
  hudScene.events.emit('shutdown');
  for (const n of [...events.names(), ...hudScene.events.names()]) if (!n.startsWith('destroy:')) fault(`listener left after the fight ${n}`);
  for (const n of audio.nodes) if ((n.kind === 'osc' || (n.kind === 'buffer' && typeof n.buffer !== 'string')) && n.started !== undefined && n.stopped === undefined) fault(`a ${n.kind} sound never stopped`);
}

describe('every hero, move and rare situation in a drawn fight', () => {
  it('draws without a fault', async () => {
    vi.spyOn(console, 'error').mockImplementation((...a) => { fault(`console.error ${a.join(' ').slice(0, 200)}`); });
    vi.spyOn(console, 'warn').mockImplementation((...a) => { fault(`console.warn ${a.join(' ').slice(0, 200)}`); });
    vi.spyOn(console, 'debug').mockImplementation(() => undefined);
    const r = ARCADE_RACES;
    const seen: Seen = { kinds: new Set(), heroes: new Set() };
    const three = (i: number): ArcadePick => ({ player: r[i] as CharacterId, partner: r[i + 1], partner2: r[i + 2], enemy: r[i + 3] as CharacterId, enemyBench: [r[i + 4] as CharacterId, r[i + 5] as CharacterId], level: 'hard' });
    // Seeds are picked so that every event kind turns up: the first fight's is the one where a hero still walks into a hazard with Run on.
    const fights: Fight[] = [0, 6, 12, 18].map((i) => ({ pick: three(i), seed: i === 0 ? 1100 : 100 + i, ticks: 4000, cc: true, summons: i % 12 === 6 }));
    // The Mote Swarm and the Ember Moth on top of each other, alone and with partners to tag and call.
    const [wispera, fiara] = ['wispera', 'fiara'] as CharacterId[] as [CharacterId, CharacterId];
    const duo: ArcadePick = { player: wispera, enemy: fiara, level: 'hard' };
    fights.push({ pick: duo, seed: 7, ticks: 4000, cc: true, summons: true }, { pick: { ...duo, player: fiara, enemy: wispera, partner: wispera, enemyBench: [fiara] }, seed: 8, ticks: 4000, summons: true });
    for (const f of fights) await run(f, seen);
    expect(seen.heroes.size).toBe(CHARACTERS.filter((c) => c.element !== 'void').length);
    expect(Object.entries(SimEventKind).filter(([n, v]) => !seen.kinds.has(v) && !RARE.includes(n))).toEqual([]);
    expect(notified).toEqual([]);
    expect([...faults]).toEqual([]);
  });
});
