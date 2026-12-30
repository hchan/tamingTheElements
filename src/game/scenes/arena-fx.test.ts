import { beforeEach, describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import type { RenderView, SimWorld } from '@core/index';

const h = vi.hoisted(() => ({
  sinkArgs: [] as unknown[][],
  fxArgs: [] as unknown[][],
  prefs: { highContrast: false, reduceMotion: false },
  sfx: vi.fn(),
}));

vi.mock('../fx/event-fx', () => ({
  createPhaserFxSink: (...a: unknown[]) => { h.sinkArgs.push(a); return { tag: 'sink' }; },
  EventFx: class { readonly args: unknown[]; constructor(...a: unknown[]) { this.args = a; h.fxArgs.push(a); } },
}));
vi.mock('../platform/a11y/prefs', () => ({ getPrefs: () => h.prefs }));
vi.mock('../audio/sfx', () => ({ playSfx: h.sfx }));

import { createArenaFx, type ArenaFxDeps } from './arena-fx';

type Chars = { id: number; x: number; y: number; w: number; h: number; sprite: string }[];

function deps(over: Partial<ArenaFxDeps> = {}, chars: Chars = []): ArenaFxDeps {
  const view = { tick: 42, forEachCharacter: (f: (c: Chars[number]) => void) => { chars.forEach(f); } };
  const pool = { peek: (id: number) => (id === 1 ? { element: 'fire' } : undefined) };
  return {
    scene: {} as Phaser.Scene,
    world: { state: { maxHp: [0, 120, 80], team: [0, 0, 1] } } as unknown as SimWorld,
    view: view as unknown as RenderView,
    pool: pool as unknown as ArenaFxDeps['pool'],
    hud: undefined,
    arcade: false,
    held: () => true,
    ...over,
  };
}

type AnyFn = (...a: unknown[]) => unknown;
const sinkFn = (i: number): AnyFn => h.sinkArgs[0]?.[i] as AnyFn;
interface Opts { reducedMotion: () => boolean; arcade: boolean; elementOf: (id: number) => string | undefined; maxLifeOf: (id: number) => number | undefined; teamOf: (id: number) => number; sfx: unknown }
const opts = (): Opts => h.fxArgs[0]?.[1] as Opts;

describe('createArenaFx', () => {
  beforeEach(() => { h.sinkArgs.length = 0; h.fxArgs.length = 0; h.prefs.highContrast = false; h.prefs.reduceMotion = false; });

  it('wraps the Phaser sink in an EventFx and passes scene, held and the view tick through', () => {
    const d = deps();
    createArenaFx(d);
    expect(h.sinkArgs[0]?.[0]).toBe(d.scene);
    expect(sinkFn(3)).toBe(d.held);
    expect(sinkFn(4)()).toBe(42);
    expect(h.fxArgs[0]?.[0]).toEqual({ tag: 'sink' });
  });

  it('locates a character at its box centre with its height, and undefined for an unknown id', () => {
    createArenaFx(deps({}, [{ id: 2, x: 100, y: 200, w: 40, h: 60, sprite: 'hero' }]));
    const at = sinkFn(2);
    expect(at(2)).toEqual({ x: 120, y: 230, h: 60 });
    expect(at(7)).toBeUndefined();
  });

  it('looks up the hero sprite by id', () => {
    createArenaFx(deps({}, [{ id: 2, x: 0, y: 0, w: 1, h: 1, sprite: 'fiara' }]));
    const heroOf = sinkFn(7);
    expect(heroOf(2)).toBe('fiara');
    expect(heroOf(3)).toBeUndefined();
  });

  it('adds the damage-number hook only when there is an Arcade HUD, and forwards to it', () => {
    createArenaFx(deps());
    expect(sinkFn(5)).toBeUndefined();
    h.sinkArgs.length = 0;
    const spawn = vi.fn();
    createArenaFx(deps({ hud: { spawn } as unknown as ArenaFxDeps['hud'] }));
    sinkFn(5)(1, 2, 9, true, false, 3);
    expect(spawn).toHaveBeenCalledWith(1, 2, 9, true, false, 3);
  });

  it('reads accessibility prefs live on every call', () => {
    createArenaFx(deps());
    const contrast = sinkFn(6);
    expect(contrast()).toBe(false);
    expect(opts().reducedMotion()).toBe(false);
    h.prefs.highContrast = true;
    expect(contrast()).toBe(true);
    expect(opts().reducedMotion()).toBe(false);
    h.prefs.highContrast = false;
    h.prefs.reduceMotion = true;
    expect(contrast()).toBe(false);
    expect(opts().reducedMotion()).toBe(true);
  });

  it('gives EventFx the arcade flag, element and max-life lookups and the hit sfx', () => {
    createArenaFx(deps({ arcade: true }));
    expect(opts().arcade).toBe(true);
    expect(opts().elementOf(1)).toBe('fire');
    expect(opts().elementOf(5)).toBeUndefined();
    expect(opts().maxLifeOf(2)).toBe(80);
    expect(opts().sfx).toBe(h.sfx);
  });

  // Without this the hyper chain counter keys both teams as one, so the other side's super restarts your chain.
  it('tells EventFx which team an entity is on', () => {
    createArenaFx(deps({ arcade: true }));
    expect([opts().teamOf(1), opts().teamOf(2)]).toEqual([0, 1]);
  });
});
