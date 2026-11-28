import { describe, expect, it } from 'vitest';
import { resolveRig } from '../../tools/assets/bake-rig-resolve';
import { expandAction } from '../../tools/assets/bake-rig-sub';
import type { RigAction, RigJson } from '../../tools/assets/bake-rig-types';

const part = { id: 'body', png: 'body.png', pivot: [0, 0], at: [0, 0] } as never;
const base: RigJson = { dirs: ['E'], parts: [part], actions: { idle: { frames: 2, curves: { body: { dx: [1, 2] } } } } };

describe('expandAction', () => {
  it('returns the same action for sub 1 or unset', () => {
    const a: RigAction = { frames: 2, curves: { body: { dx: [0, 4] } } };
    expect(expandAction(a, true)).toBe(a);
    expect(expandAction({ ...a, sub: 1 }, false)).toEqual({ ...a, sub: 1 });
  });
  it('expands frames and curves by sub, keeping key values at j * sub', () => {
    const out = expandAction({ frames: 2, sub: 2, curves: { body: { dx: [0, 8] } } }, true);
    expect(out.frames).toBe(4);
    const dx = out.curves?.body?.dx ?? [];
    expect(dx).toHaveLength(4);
    expect(dx[0]).toBe(0);
    expect(dx[2]).toBe(8);
  });
  it('holds the last key when not looping', () => {
    const dx = expandAction({ frames: 2, sub: 2, curves: { body: { dx: [0, 8] } } }, false).curves?.body?.dx ?? [];
    expect(dx[3]).toBe(8);
  });
  it('clamps non-rot channels between neighbouring keys', () => {
    const sx = expandAction({ frames: 3, sub: 4, curves: { body: { sx: [100, 100, 300] } } }, true).curves?.body?.sx ?? [];
    for (const v of sx.slice(4, 8)) expect(v).toBeGreaterThanOrEqual(100);
    for (const v of sx.slice(4, 8)) expect(v).toBeLessThanOrEqual(300);
    expect(Math.min(...sx.slice(0, 4))).toBe(100);
    expect(Math.max(...sx.slice(0, 4))).toBe(100);
  });
});

describe('resolveRig', () => {
  it('resolves a plain rig with defaults', () => {
    const errors: string[] = [];
    const r = resolveRig('a', new Map([['a', base]]), errors);
    expect(errors).toEqual([]);
    expect(r?.chain).toEqual(['a']);
    expect(r?.res).toBe(1);
    expect(r?.smooth).toBe(false);
  });
  it('merges extends: parts by id, actions replaced by name, nearest dirs win', () => {
    const child: RigJson = { extends: 'a', dirs: ['E', 'W'], actions: { idle: { frames: 1 } } };
    const errors: string[] = [];
    const r = resolveRig('b', new Map<string, RigJson | undefined>([['a', base], ['b', child]]), errors);
    expect(errors).toEqual([]);
    expect(r?.chain).toEqual(['b', 'a']);
    expect(r?.dirs).toEqual(['E', 'W']);
    expect(r?.parts).toHaveLength(1);
    expect(r?.actions.idle?.frames).toBe(1);
  });
  it('reports extends cycles and unknown bases', () => {
    const e1: string[] = [];
    expect(resolveRig('a', new Map([['a', { ...base, extends: 'a' }]]), e1)).toBeUndefined();
    expect(e1[0]).toContain('extends cycle');
    const e2: string[] = [];
    expect(resolveRig('a', new Map([['a', { ...base, extends: 'zz' }]]), e2)).toBeUndefined();
    expect(e2[0]).toContain('unknown rig zz');
  });
  it('reports cross-reference errors such as res 2 without ss2', () => {
    const errors: string[] = [];
    expect(resolveRig('a', new Map([['a', { ...base, res: 2 }]]), errors)).toBeUndefined();
    expect(errors.join()).toContain('res 2 needs sample "ss2"');
  });
});
