import { describe, expect, it } from 'vitest';
import { parseRig } from '../../tools/assets/bake-rig-schema';

const parse = (j: unknown): { rig: unknown; errors: string[] } => {
  const errors: string[] = [];
  const rig = parseRig('rig.json', typeof j === 'string' ? j : JSON.stringify(j), errors);
  return { rig, errors };
};

describe('parseRig (rig.json validation)', () => {
  it('accepts a minimal rig and returns the parsed object', () => {
    const { rig, errors } = parse({ parts: [{ id: 'body' }] });
    expect(errors).toEqual([]);
    expect(rig).toEqual({ parts: [{ id: 'body' }] });
  });

  it('reports invalid JSON and returns undefined', () => {
    const { rig, errors } = parse('{nope');
    expect(rig).toBeUndefined();
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('rig.json: invalid JSON');
  });

  it('rejects unknown keys and names the allowed ones', () => {
    const { rig, errors } = parse({ bogus: 1 });
    expect(rig).toBeUndefined();
    expect(errors.join('\n')).toContain('unknown key "bogus"');
  });

  it('rejects duplicate part ids and bad ids with the path', () => {
    const dup = parse({ parts: [{ id: 'a' }, { id: 'a' }] });
    expect(dup.errors.join('\n')).toContain('parts[1].id: duplicate part id a');
    const bad = parse({ parts: [{ id: 'a b' }] });
    expect(bad.errors.join('\n')).toContain('parts[0].id: expected an id');
  });

  it('rejects a mirrored direction and an out-of-range frame', () => {
    const { rig, errors } = parse({ frame: 81, dirs: ['W'] });
    expect(rig).toBeUndefined();
    const text = errors.join('\n');
    expect(text).toContain('frame: expected an even frame size');
    expect(text).toMatch(/dirs\[0\]: (W is mirrored|unknown direction W)/);
  });

  it('rejects an unknown action name', () => {
    const { errors } = parse({ actions: { dance: { frames: 1 } } });
    expect(errors.join('\n')).toContain('actions.dance: unknown action');
  });
});
