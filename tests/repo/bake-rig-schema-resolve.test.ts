// Direct tests for parseRig (schema) and resolveRig (extends) in the rig baker; error paths and merge rules, no I/O.
import { describe, expect, it } from 'vitest';
import { MAX_FRAME, MAX_STEP, MAX_SUB, parseRig } from '../../tools/assets/bake-rig-schema';
import { resolveRig } from '../../tools/assets/bake-rig-resolve';
import type { RigJson } from '../../tools/assets/bake-rig-types';

const rig = (o: Record<string, unknown>): RigJson => o as unknown as RigJson;

describe('parseRig', () => {
  it('exposes the documented limits', () => {
    expect([MAX_FRAME, MAX_SUB, MAX_STEP]).toEqual([512, 4, 64]);
  });

  it('reports invalid JSON with the file name and returns undefined', () => {
    const errors: string[] = [];
    expect(parseRig('a/rig.json', '{nope', errors)).toBeUndefined();
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/^a\/rig\.json: invalid JSON/);
  });

  it('rejects unknown root keys and names the allowed ones', () => {
    const errors: string[] = [];
    parseRig('b', JSON.stringify({ bogus: 1 }), errors);
    expect(errors.some((e) => e.includes('unknown key "bogus"') && e.includes('allowed:'))).toBe(true);
  });

  it('rejects a non-object root', () => {
    const errors: string[] = [];
    expect(parseRig('c', '[]', errors)).toBeUndefined();
    expect(errors.length).toBeGreaterThan(0);
  });
});

describe('resolveRig', () => {
  it('detects an extends cycle', () => {
    const errors: string[] = [];
    const raws = new Map<string, RigJson | undefined>([
      ['a', rig({ extends: 'b' })],
      ['b', rig({ extends: 'a' })],
    ]);
    expect(resolveRig('a', raws, errors)).toBeUndefined();
    expect(errors[0]).toContain('extends cycle a -> b -> a');
  });

  it('reports an unknown base rig', () => {
    const errors: string[] = [];
    expect(resolveRig('a', new Map([['a', rig({ extends: 'ghost' })]]), errors)).toBeUndefined();
    expect(errors[0]).toContain('extends unknown rig ghost');
  });

  it('stays silent when the rig was already reported invalid', () => {
    const errors: string[] = [];
    expect(resolveRig('a', new Map<string, RigJson | undefined>([['a', undefined]]), errors)).toBeUndefined();
    expect(errors).toEqual([]);
  });

  it('requires dirs, parts and actions after merging', () => {
    const errors: string[] = [];
    resolveRig('a', new Map([['a', rig({})]]), errors);
    expect(errors.join('\n')).toMatch(/dirs: required/);
    expect(errors.join('\n')).toMatch(/parts: at least one part/);
    expect(errors.join('\n')).toMatch(/actions: at least one action/);
  });
});
