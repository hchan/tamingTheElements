import { describe, expect, it } from 'vitest';
import { loadSave } from './main-menu';

describe('loadSave never throws', () => {
  it('returns null when getItem throws', () => {
    const store = {
      getItem: (): string | null => {
        throw new Error('SecurityError');
      },
    };
    expect(loadSave(store)).toBeNull();
  });

  it.each(['42', 'null', '[]', '"text"', 'true'])('returns null for wrong-typed JSON %s', (raw) => {
    expect(loadSave({ getItem: () => raw })).toBeNull();
  });

  it('returns null for missing or malformed data', () => {
    expect(loadSave({ getItem: () => null })).toBeNull();
    expect(loadSave({ getItem: () => '{nope' })).toBeNull();
  });

  it('still migrates a legacy v0 save', () => {
    const v0 = JSON.stringify({ chapter: 1, garrison: [{ id: 'x', experience: 1, characterName: 'Echo' }] });
    expect(loadSave({ getItem: () => v0 })?.chapter).toBe(1);
  });
});
