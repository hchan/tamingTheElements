import { describe, expect, it } from 'vitest';
import { slotIndex } from './tutorial';
import { ABILITY_CMD } from './tutorial-setup';
import type { ActionSlot } from '../hud/action-bar';

type S = Pick<ActionSlot, 'kind' | 'cmd'>;
const slots = [
  { kind: 'ability', cmd: ABILITY_CMD.primary },
  { kind: 'ability', cmd: ABILITY_CMD.secondary },
  { kind: 'super', cmd: 0 },
] as unknown as S[];

describe('slotIndex', () => {
  it('finds an ability slot by its command', () => {
    expect(slotIndex(slots, { kind: 'ability', which: 'primary' })).toBe(0);
    expect(slotIndex(slots, { kind: 'ability', which: 'secondary' })).toBe(1);
  });
  it('finds a non-ability slot by kind', () => {
    expect(slotIndex(slots, { kind: 'super' })).toBe(2);
  });
  it('returns -1 when the slot is absent', () => {
    expect(slotIndex([], { kind: 'ability', which: 'primary' })).toBe(-1);
    expect(slotIndex(slots.slice(0, 2), { kind: 'super' })).toBe(-1);
  });
});
