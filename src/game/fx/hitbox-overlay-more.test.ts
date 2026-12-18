import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import type { RenderCharacter, RenderProjectile, RenderView } from '@core/index';
import { EntityFlag } from '@core/index';
import { hitboxRects, mountHitboxOverlay } from './hitbox-overlay';

const ch = (o: Partial<RenderCharacter>): RenderCharacter =>
  ({ id: 0, team: 0, sprite: '', dir: 0, flags: EntityFlag.alive, x: 100, y: 60, px: 80, py: 40, w: 70, h: 90, hp: 1, maxHp: 1, restCap: 1, element: 'void', ...o });
const pr = (o: Partial<RenderProjectile>): RenderProjectile =>
  ({ id: 9, team: 1, sprite: '', dir: 0, x: 30, y: 50, px: 10, py: 20, w: 30, h: 12, ...o });

const view = (cs: RenderCharacter[], shots: RenderProjectile[] = [], melee: RenderProjectile[] = []): RenderView =>
  ({
    forEachCharacter: (v: (c: RenderCharacter) => void) => { cs.forEach(v); },
    forEachProjectile: (v: (p: RenderProjectile) => void, m?: boolean) => { (m ? melee : shots).forEach(v); },
  }) as unknown as RenderView;

describe('hitboxRects more', () => {
  it('interpolates both axes of characters and projectiles with alpha toward the current position', () => {
    const r = hitboxRects(view([ch({})], [pr({})], [pr({ id: 10, px: 0, py: 0, x: 8, y: 16 })]), 0.25);
    expect(r).toEqual([
      { kind: 'hurt', team: 0, x: 85, y: 45, w: 70, h: 90 },
      { kind: 'hit', team: 1, x: 15, y: 27.5, w: 30, h: 12 },
      { kind: 'hit', team: 1, x: 2, y: 4, w: 30, h: 12 },
    ]);
  });
  it('alpha 0 is the previous position and alpha 1 the current', () => {
    expect(hitboxRects(view([ch({})]), 0)[0]).toMatchObject({ x: 80, y: 40 });
    expect(hitboxRects(view([ch({})]), 1)[0]).toMatchObject({ x: 100, y: 60 });
  });
  it('keeps each character team and each box size unswapped', () => {
    const r = hitboxRects(view([ch({ team: 1 }), ch({ team: 0, id: 1 })]), 1);
    expect(r.map((b) => b.team)).toEqual([1, 0]);
    expect(r[0]).toMatchObject({ w: 70, h: 90 });
  });
  it('hides benched and dead characters separately, but not a live one', () => {
    expect(hitboxRects(view([ch({ flags: EntityFlag.benched })]), 1)).toEqual([]);
    expect(hitboxRects(view([ch({ flags: EntityFlag.dead })]), 1)).toEqual([]);
    expect(hitboxRects(view([ch({ flags: EntityFlag.alive })]), 1)).toHaveLength(1);
  });
  it('lists characters first, then shots, then melee', () => {
    const r = hitboxRects(view([ch({})], [pr({ team: 0 })], [pr({ team: 1 })]), 1);
    expect(r.map((b) => b.kind + String(b.team))).toEqual(['hurt0', 'hit0', 'hit1']);
  });
});

type Call = [string, ...unknown[]];

function fakeScene(opts: { add?: boolean; status?: number | null } = {}) {
  const calls: Call[] = [];
  const handlers = new Map<string, (() => void)[]>();
  const onceNames = new Set<string>();
  const g: Record<string, unknown> = {};
  for (const m of ['setName', 'setDepth', 'setVisible', 'clear', 'lineStyle', 'strokeRect']) {
    g[m] = (...a: unknown[]) => { calls.push([m, ...a]); return g; };
  }
  g['destroy'] = () => { calls.push(['destroy']); };
  const events = {
    on: (n: string, f: () => void) => { handlers.set(n, [...(handlers.get(n) ?? []), f]); return events; },
    once: (n: string, f: () => void) => { onceNames.add(n); handlers.set(n, [...(handlers.get(n) ?? []), f]); return events; },
    off: (n: string, f: () => void) => { calls.push(['off', n]); handlers.set(n, (handlers.get(n) ?? []).filter((h) => h !== f)); return events; },
  };
  const scene: Record<string, unknown> = { events };
  if (opts.add !== false) scene['add'] = { graphics: () => { calls.push(['graphics']); return g; } };
  if (opts.status !== null) scene['sys'] = { settings: { status: opts.status ?? 5 } };
  const emit = (n: string): void => { for (const h of [...(handlers.get(n) ?? [])]) h(); };
  return { scene: scene as unknown as Phaser.Scene, calls, handlers, emit };
}

const names = (calls: Call[]): string[] => calls.map((c) => c[0]);

describe('mountHitboxOverlay more', () => {
  it('mounts on a scene with no sys block, and refuses a live status scene without add', () => {
    const a = fakeScene({ status: null });
    mountHitboxOverlay(a.scene, view([]), () => 1, () => true);
    expect(names(a.calls)).toContain('graphics');
    const b = fakeScene({ add: false, status: 5 });
    expect(() => { mountHitboxOverlay(b.scene, view([]), () => 1, () => true); }).not.toThrow();
    expect(b.handlers.size).toBe(0);
  });
  it('names the graphics, depth 6, hidden at first, and listens on postupdate, shutdown, destroy', () => {
    const f = fakeScene();
    mountHitboxOverlay(f.scene, view([]), () => 1, () => true);
    expect(f.calls).toContainEqual(['setName', 'hitboxOverlay']);
    expect(f.calls).toContainEqual(['setDepth', 6]);
    expect(f.calls.filter((c) => c[0] === 'setVisible')).toEqual([['setVisible', false]]);
    expect([...f.handlers.keys()].sort((a, b) => a.localeCompare(b))).toEqual(['destroy', 'postupdate', 'shutdown']);
  });
  it('draws each box with a 2 px outline: yellow hits, green team 0, red team 1, red for an unknown team', () => {
    const f = fakeScene();
    const v = view([ch({ team: 0 }), ch({ team: 1, id: 1 }), ch({ team: 7, id: 2 })], [pr({})]);
    mountHitboxOverlay(f.scene, v, () => 1, () => true);
    f.calls.length = 0;
    f.emit('postupdate');
    expect(f.calls).toEqual([
      ['setVisible', true], ['clear'],
      ['lineStyle', 2, 0x40ff60, 1], ['strokeRect', 100, 60, 70, 90],
      ['lineStyle', 2, 0xff4040, 1], ['strokeRect', 100, 60, 70, 90],
      ['lineStyle', 2, 0xff4040, 1], ['strokeRect', 100, 60, 70, 90],
      ['lineStyle', 2, 0xffe020, 1], ['strokeRect', 30, 50, 30, 12],
    ]);
  });
  it('reads alpha every frame', () => {
    const f = fakeScene();
    let a = 0;
    mountHitboxOverlay(f.scene, view([ch({})]), () => a, () => true);
    f.calls.length = 0;
    f.emit('postupdate');
    expect(f.calls).toContainEqual(['strokeRect', 80, 40, 70, 90]);
    a = 1;
    f.calls.length = 0;
    f.emit('postupdate');
    expect(f.calls).toContainEqual(['strokeRect', 100, 60, 70, 90]);
  });
  it('when disabled it hides, clears and draws nothing; the toggle is read each frame', () => {
    const f = fakeScene();
    let on = false;
    mountHitboxOverlay(f.scene, view([ch({})]), () => 1, () => on);
    f.calls.length = 0;
    f.emit('postupdate');
    expect(f.calls).toEqual([['setVisible', false], ['clear']]);
    on = true;
    f.calls.length = 0;
    f.emit('postupdate');
    expect(names(f.calls)).toEqual(['setVisible', 'clear', 'lineStyle', 'strokeRect']);
  });
  it.each(['shutdown', 'destroy'])('on %s it unhooks all three listeners and destroys the graphics', (ev) => {
    const f = fakeScene();
    mountHitboxOverlay(f.scene, view([]), () => 1, () => true);
    f.calls.length = 0;
    f.emit(ev);
    expect(f.calls).toContainEqual(['off', 'postupdate']);
    expect(f.calls).toContainEqual(['off', 'shutdown']);
    expect(f.calls).toContainEqual(['off', 'destroy']);
    expect(f.calls).toContainEqual(['destroy']);
    expect(f.handlers.get('postupdate')).toEqual([]);
  });
});
