// @vitest-environment happy-dom
/** One fault at a time in the real Arena and HUD under the fake Phaser: what the fight can do without must not stop it. */
import { World } from '@core/index';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => {
  function Scene(): void {}
  const Events = { SHUTDOWN: 'shutdown', DESTROY: 'destroy' };
  function Vector2(this: { x: number; y: number }, x = 0, y = 0): void { this.x = x; this.y = y; }
  const Phaser = { WEBGL: 2, Scale: { FIT: 3, CENTER_BOTH: 4 }, Scene, Game: function Game(): void {}, Math: { Vector2 }, Events: {}, Scenes: { Events }, GameObjects: {}, Textures: {}, Tweens: {}, Input: {}, Sound: {}, Loader: { Events: { COMPLETE: 'complete' } }, Cameras: {}, Physics: {} };
  return { default: Phaser, ...Phaser };
});
vi.mock('../audio/sfx', async (real) => ({ ...(await real<Record<string, unknown>>()), playSfx: () => undefined }));
vi.mock('../hud/banner-clear', async (real) => ({ ...(await real<Record<string, unknown>>()), easeClear: () => 1 }));

import { DEFAULT_PICK } from '../app/arcade-pick';
import { onNotice, resetNotices } from '../platform/storage/notices';
import { guardFrameListeners, mustWork, PART_FAULT_TEXT, PartFaults } from './arena-faults';
import { buildRoundEndRig, team, toFight, type Rig } from './round-end-testkit';

type Loose = Record<string, unknown>;

/** Makes the thing at `path` under the Arena throw on every call; returns the way back. */
function breakPart(rig: Rig, path: string, root: unknown = rig.arena): () => void {
  const names = path.split('.');
  const last = names.pop() ?? '';
  let at = root as Loose;
  for (const n of names) at = at[n] as Loose;
  const was = at[last];
  if (typeof was !== 'function') throw new Error(`${path} is not mounted`);
  at[last] = () => { throw new Error(`broken ${path}`); };
  return () => { at[last] = was; };
}

/** What a fight can do without. */
const PARTS = [
  'announcer.flush', 'arcadeHud.update', 'swapNotice.update', 'swapNotice.checkSuperHold', 'actionBar.update', 'music.tick',
  'audio.audio.updateDuck', 'audio.audio.consume', 'ambient.update', 'motion.advance', 'fx.consume',
  'rounds', 'terrain', 'poses', 'ccFeed', 'gemFx', 'trapFx',
];

/** What the bars and numbers over the fight are made of. */
const HUD_PARTS = [
  'portraitView.refreshMarkers', 'lifeRow.dropChips', 'bars.drawBar', 'bars.drawTrail', 'lifeRow.setSlimLabel', 'portraitView.drawArcadeAvatar',
  'statusChips.drawStatusChips', 'lifeRow.matchLifeFormat', 'numbers.collectObstacles', 'lifeRow.drawMeter', 'foeTray.draw',
  'assistIndicator.draw', 'magicOrbs.draw', 'combo.placeAll', 'numbers.draw', 'combo.publishRects',
];
const hudOf = (rig: Rig): unknown => (rig.arena as unknown as { scene: { get: (k: string) => unknown } }).scene.get('hud');

const simTick = (rig: Rig): number => rig.state.world[World.tick] ?? 0;
const run = (rig: Rig, n: number): void => { for (let i = 0; i < n; i++) rig.tick(); };

let rig: Rig;
let said: string[] = [];
let logged: unknown[][] = [];

beforeEach(() => {
  resetNotices();
  said = [];
  onNotice((m, withdrawn) => { if (withdrawn) said = said.filter((x) => x !== m); else said.push(m); });
  logged = [];
});
afterEach(() => { vi.useRealTimers(); });

async function fresh(): Promise<Rig> {
  const r = await buildRoundEndRig(DEFAULT_PICK, 7);
  vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { logged.push(a); });
  toFight(r);
  return r;
}

describe('a part of the fight that throws every frame', () => {
  beforeAll(async () => { rig = await fresh(); });
  beforeEach(() => { vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { logged.push(a); }); });
  afterEach(() => { (rig.arena as unknown as { pipeline: { faults: { clear: () => void } } }).pipeline.faults.clear(); });

  it.each(PARTS)('%s: the fight goes on, one console line per part, one notice', (path) => {
    const mend = breakPart(rig, path);
    const from = simTick(rig);
    expect(() => { run(rig, 40); }).not.toThrow();
    mend();
    expect(simTick(rig) - from).toBeGreaterThan(30);
    // A call two parts share (the sound levels) is said once for each, never once a frame.
    const labels = logged.map((l) => String(l[0]));
    expect(labels.length).toBeGreaterThan(0);
    expect(labels.length).toBeLessThan(3);
    expect(new Set(labels).size).toBe(labels.length);
    expect(String(logged[0]?.[1])).toContain(`broken ${path}`);
    expect(said).toEqual([PART_FAULT_TEXT]);
  });
});

describe('a part of the bars over the fight that throws every frame', () => {
  beforeAll(async () => { rig = await fresh(); });
  beforeEach(() => { vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { logged.push(a); }); });
  afterEach(() => { (rig.arena as unknown as { pipeline: { faults: { clear: () => void } } }).pipeline.faults.clear(); });

  it.each(HUD_PARTS)('%s: the fight goes on, one console line, one notice', (path) => {
    const mend = breakPart(rig, path, hudOf(rig));
    const from = simTick(rig);
    expect(() => { run(rig, 40); }).not.toThrow();
    mend();
    expect(simTick(rig) - from).toBeGreaterThan(30);
    expect(logged).toHaveLength(1);
    expect(String(logged[0]?.[1])).toContain(`broken ${path}`);
    expect(said).toEqual([PART_FAULT_TEXT]);
  });

  it('still draws the other bars', () => {
    const hud = hudOf(rig) as { numbers: { draw: () => void }; foeTray: { draw: () => void } };
    const numbers = vi.spyOn(hud.numbers, 'draw');
    const mend = breakPart(rig, 'foeTray.draw', hud);
    run(rig, 5);
    mend();
    expect(numbers).toHaveBeenCalledTimes(5);
    numbers.mockRestore();
  });
});

/** Knocks the other side out, round after round, until the match is decided. */
function winMatch(r: Rig, decided: () => boolean): void {
  for (let i = 0; i < 4000 && !decided(); i++) {
    for (const id of team(r.state, 1)) r.state.hp[id] = 0;
    r.tick();
  }
}

interface Listening {
  on: (n: string, f: () => void, ctx?: unknown) => void;
  off: (n: string, f: () => void) => void;
}

interface Ending {
  launch: Loose;
  events: { emit: (e: string) => void };
  update: () => void;
  cleanups: (() => void)[];
}

describe('the match around a broken part', () => {
  beforeEach(async () => { rig = await fresh(); });

  it('stores the result once and leaves, with everything broken at once; the next fight is clean', async () => {
    const arena = rig.arena as unknown as Ending;
    const decided = vi.fn();
    const ended = vi.fn();
    arena.launch = { ...arena.launch, onDecided: decided, onEnd: ended };
    const mends = [...PARTS, 'music.dispose'].map((path) => breakPart(rig, path));
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    expect(() => { winMatch(rig, () => decided.mock.calls.length > 0); }).not.toThrow();
    vi.advanceTimersByTime(5000);
    expect(decided).toHaveBeenCalledTimes(1);
    expect(ended).toHaveBeenCalledTimes(1);
    expect(said).toEqual([PART_FAULT_TEXT]);
    for (const mend of mends.reverse()) mend();
    arena.events.emit('shutdown');
    expect(said).toEqual([]);
    vi.useRealTimers();
    logged = [];
    const next = await fresh();
    run(next, 40);
    expect(logged).toEqual([]);
    expect(said).toEqual([]);
  });

  it('does not hide a sim step that fails', () => {
    const arena = rig.arena as unknown as { agents: { observe: () => number }[] };
    arena.agents = [{ observe: () => { throw new Error('sim fault'); } }, { observe: () => 0 }];
    expect(() => { run(rig, 3); }).toThrow('sim fault');
  });

  it('does not freeze on the match card when the way to the results throws', () => {
    const arena = rig.arena as unknown as Ending;
    const decided = vi.fn();
    arena.launch = { ...arena.launch, onDecided: decided, onEnd: () => { throw new Error('no results'); } };
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    winMatch(rig, () => decided.mock.calls.length > 0);
    expect(() => { vi.advanceTimersByTime(5000); }).not.toThrow();
    // The next frame throws it on, where the game's own guard says the game stopped and offers the menu.
    expect(() => { arena.update(); }).toThrow('the results could not open');
    expect(logged.length).toBeGreaterThan(0);
  });

  it('keeps fighting when reading the gamepad throws', () => {
    const was = Object.getOwnPropertyDescriptor(navigator, 'getGamepads');
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => { throw new Error('pads blocked'); } });
    const from = simTick(rig);
    try {
      expect(() => { run(rig, 40); }).not.toThrow();
    } finally {
      if (was) Object.defineProperty(navigator, 'getGamepads', was);
      else delete (navigator as unknown as Loose)['getGamepads'];
    }
    expect(simTick(rig) - from).toBeGreaterThan(30);
    expect(logged).toHaveLength(1);
  });

  it.each(['arena', 'HUD'])('keeps fighting when a view listening to the %s frame throws, and lets it stop listening', (which) => {
    const arena = rig.arena as unknown as { events: Listening; scene: { get: (k: string) => { events: Listening } } };
    const events = which === 'arena' ? arena.events : arena.scene.get('hud').events;
    const broken = vi.fn(() => { throw new Error('view fault'); });
    const after = vi.fn();
    events.on('postupdate', broken);
    events.on('postupdate', after);
    const from = simTick(rig);
    expect(() => { run(rig, 40); }).not.toThrow();
    expect(simTick(rig) - from).toBeGreaterThan(30);
    expect(broken).toHaveBeenCalledTimes(40);
    expect(after).toHaveBeenCalledTimes(40);
    expect(logged).toHaveLength(1);
    expect(said).toEqual([PART_FAULT_TEXT]);
    events.off('postupdate', broken);
    run(rig, 3);
    expect(broken).toHaveBeenCalledTimes(40);
  });

  it('closes everything else when one cleanup throws', () => {
    const arena = rig.arena as unknown as Ending;
    const after = vi.fn();
    arena.cleanups.unshift(() => { throw new Error('cleanup fault'); });
    arena.cleanups.push(after);
    expect(() => { arena.events.emit('shutdown'); }).not.toThrow();
    expect(after).toHaveBeenCalledTimes(1);
    expect(logged).toHaveLength(1);
  });
});

describe('the way to the results from a frame listener', () => {
  it('is not taken for a broken view: the throw goes on to the game, which says it stopped', () => {
    const faults = new PartFaults();
    const frame = vi.fn();
    const events = { on: (_e: string, f: () => void) => { frame.mockImplementation(f); }, off: () => undefined };
    guardFrameListeners(faults, { events });
    events.on('postupdate', () => { mustWork('the results could not open', () => { throw new Error('no results'); }); });
    expect(() => { frame(); }).toThrow('the results could not open');
    expect(said).toEqual([]);
  });
});

describe('guardFrameListeners on the emitter Phaser uses', () => {
  it('keeps once, contexts and off working, and leaves other events alone', async () => {
    type Emitting = Listening & { once: (n: string, f: () => void, ctx?: unknown) => void; emit: (n: string) => void };
    // A string variable keeps `node:module` out of the app tsconfig, which has no Node types.
    const specifier: string = 'node:module';
    const { createRequire } = (await import(/* @vite-ignore */ specifier)) as { createRequire: (from: string) => (id: string) => unknown };
    const Real = createRequire(import.meta.url)('../../../node_modules/phaser/src/events/EventEmitter.js') as new () => Emitting;
    const events = new Real();
    guardFrameListeners(new PartFaults(), { events });
    const seen: unknown[] = [];
    const ctx = { name: 'me' };
    function listen(this: unknown): void { seen.push(this); }
    events.once('update', listen, ctx);
    events.emit('update');
    events.emit('update');
    expect(seen).toEqual([ctx]);
    events.on('postupdate', listen, ctx);
    events.off('postupdate', listen);
    events.emit('postupdate');
    expect(seen).toHaveLength(1);
    events.on('shutdown', () => { throw new Error('not a frame event'); });
    expect(() => { events.emit('shutdown'); }).toThrow('not a frame event');
  });
});
