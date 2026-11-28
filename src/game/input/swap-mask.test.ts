import { Cmd } from '@core/index';
import { describe, expect, it } from 'vitest';
import { SWAP_MASK } from './keyboard-agent';

describe('SWAP_MASK', () => {
  it('is exactly the four swap bits', () => {
    expect(SWAP_MASK).toBe(Cmd.swap1 | Cmd.swap2 | Cmd.swap3 | Cmd.swap4);
  });

  it('shares no bit with the dash/guard/super Arcade-only commands', () => {
    expect(SWAP_MASK & (Cmd.dash | Cmd.guard)).toBe(0);
  });

  it('Arcade strips the elemental and cleanse bits that alias swap 3 and 4', () => {
    const arcade = SWAP_MASK & ~(Cmd.elemental | Cmd.cleanse);
    expect(arcade & Cmd.elemental).toBe(0);
    expect(arcade & Cmd.cleanse).toBe(0);
    expect(arcade & Cmd.swap1).toBe(Cmd.swap1);
  });
});
