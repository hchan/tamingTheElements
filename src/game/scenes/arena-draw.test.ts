import { describe, expect, it, vi } from 'vitest';
import type { RenderCharacter, RenderProjectile, RenderView } from '@core/index';

vi.mock('../views/character-view', () => ({
  CharacterView: function CharacterView() {
    return undefined;
  },
  frozenTintOf: () => false,
  lerp: (a: number, b: number, t: number) => a + (b - a) * t,
}));

const { ArenaDraw } = await import('./arena-draw');

const chr = (id: number, team: number, over: Partial<RenderCharacter> = {}): RenderCharacter =>
  ({ id, team, element: team === 0 ? 'fire' : 'water', x: 100, y: 50, px: 80, py: 50, w: 10, h: 20, hp: 5, flags: 0, ...over }) as unknown as RenderCharacter;

const fakeView = (chars: RenderCharacter[], tick = 10, hold?: { gameTick: number; frozen: boolean; slowHold: boolean }): RenderView =>
  ({
    tick,
    arcade: () => hold,
    forEachCharacter: (fn: (c: RenderCharacter) => void) => {
      chars.forEach(fn);
    },
  }) as unknown as RenderView;

const makeHost = (over: Record<string, unknown> = {}) => {
  const apply = vi.fn();
  const pool = { begin: vi.fn(), end: vi.fn(), acquire: vi.fn(() => ({ apply })) };
  const host = { session: () => undefined, view: () => undefined, pool: () => pool, projPool: () => undefined, motion: () => undefined, arcadeHud: () => undefined, ...over };
  return { host: host as never, pool, apply };
};

describe('ArenaDraw', () => {
  it('samplePos equals alpha when nothing is held', () => {
    const d = new ArenaDraw(makeHost().host);
    d.samplePos(fakeView([]), 0.25);
    expect(d.framePos).toBe(0.25);
  });

  it('samplePos holds the lerp weight while the game clock is frozen', () => {
    const d = new ArenaDraw(makeHost().host);
    d.samplePos(fakeView([], 10, { gameTick: 10, frozen: false, slowHold: false }), 0);
    d.samplePos(fakeView([], 11, { gameTick: 10, frozen: false, slowHold: false }), 0.5);
    expect(d.framePos).toBe(1);
  });

  it('simPositionOf finds a character top-left or undefined when gone', () => {
    const d = new ArenaDraw(makeHost().host);
    const v = fakeView([chr(1, 0), chr(2, 1, { x: 7, y: 9 })]);
    expect(d.simPositionOf(v, 2)).toEqual({ x: 7, y: 9 });
    expect(d.simPositionOf(v, 99)).toBeUndefined();
  });

  it('drawSweepFrame samples, marks the frame not live, and draws between pool begin and end', () => {
    const { host, pool, apply } = makeHost();
    const d = new ArenaDraw(host);
    d.drawSweepFrame(fakeView([chr(1, 0)], 42), 0.5);
    expect(d.frameTick).toBe(42);
    expect(d.frameAlpha).toBe(0.5);
    expect(d.frameLive).toBe(false);
    expect(pool.begin).toHaveBeenCalledTimes(1);
    expect(pool.acquire).toHaveBeenCalledWith(1);
    expect(apply).toHaveBeenCalledTimes(1);
    expect(pool.end).toHaveBeenCalledTimes(1);
    expect(apply.mock.calls[0]?.[5]).toBe(0.5);
  });

  it('drawCharacter applies once with the frozen tint off', () => {
    const { host, apply } = makeHost();
    const d = new ArenaDraw(host);
    d.frameTick = 3;
    d.frameAlpha = 0.4;
    d.framePos = 0.4;
    const c = chr(5, 1);
    d.drawCharacter(c);
    expect(apply).toHaveBeenCalledWith(c, 3, 0.4, true, false, 0.4, undefined);
  });

  it('drawCharacter only smooths corrections online', () => {
    const online = makeHost({ session: () => ({}) });
    const d = new ArenaDraw(online.host);
    const spy = vi.spyOn(d.smooth, 'apply');
    d.drawCharacter(chr(1, 0));
    expect(spy).toHaveBeenCalledTimes(1);
    const offline = new ArenaDraw(makeHost().host);
    const spy2 = vi.spyOn(offline.smooth, 'apply');
    offline.drawCharacter(chr(1, 0));
    expect(spy2).not.toHaveBeenCalled();
  });

  it('drawCharacter anchors the combo of the victim team only for the active victim', () => {
    const anchorCombo = vi.fn();
    const hud = { combos: [{ anchored: false }, { anchored: false }], anchorCombo };
    const { host } = makeHost({ arcadeHud: () => hud });
    const d = new ArenaDraw(host);
    d.comboActive[1] = 7;
    d.drawCharacter(chr(8, 1));
    expect(anchorCombo).not.toHaveBeenCalled();
    d.drawCharacter(chr(7, 1));
    expect(anchorCombo).toHaveBeenCalledTimes(1);
    expect(anchorCombo.mock.calls[0]?.[0]).toBe(0);
    expect(anchorCombo.mock.calls[0]?.[1]).toBe(7);
  });

  it('drawCharacter freezes the anchor after a KO once it is anchored', () => {
    const anchorCombo = vi.fn();
    const hud = { combos: [{ anchored: true }, { anchored: true }], anchorCombo };
    const d = new ArenaDraw(makeHost({ arcadeHud: () => hud }).host);
    d.comboActive[0] = 3;
    d.drawCharacter(chr(3, 0, { hp: 0 }));
    expect(anchorCombo).not.toHaveBeenCalled();
  });

  it('reset clears the combo victims and the hold history', () => {
    const d = new ArenaDraw(makeHost().host);
    d.comboActive[0] = 4;
    d.comboActive[1] = 5;
    d.samplePos(fakeView([], 10, { gameTick: 10, frozen: false, slowHold: false }), 0);
    d.samplePos(fakeView([], 11, { gameTick: 10, frozen: false, slowHold: false }), 0.5);
    d.reset();
    expect(d.comboActive).toEqual([-1, -1]);
    d.samplePos(fakeView([], 12), 0.3);
    expect(d.framePos).toBe(0.3);
  });

  it('drawProjectile and drawMelee acquire from the projectile pool; melee flags and passes the team element', () => {
    const papply = vi.fn();
    const projPool = { acquire: vi.fn(() => ({ apply: papply })) };
    const { host } = makeHost({ projPool: () => projPool });
    const d = new ArenaDraw(host);
    d.drawCharacter(chr(1, 0));
    d.framePos = 0.6;
    const p = { id: 9, team: 0 } as unknown as RenderProjectile;
    d.drawProjectile(p);
    expect(papply).toHaveBeenLastCalledWith(p, 0.6);
    d.drawMelee(p);
    expect(projPool.acquire).toHaveBeenLastCalledWith(9);
    expect(papply.mock.calls[1]?.[2]).toBe(true);
    expect(papply.mock.calls[1]?.[3]).toBe('fire');
  });
});
