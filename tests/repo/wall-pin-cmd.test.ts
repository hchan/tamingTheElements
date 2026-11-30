import { describe, expect, it } from 'vitest';
import { Cmd } from '../../src/core/sim/commands';
import { wallHoldBypass } from '../../tools/sim/wall-pin-cmd';

describe('wallHoldBypass (wall-pin probe)', () => {
  it('names the bit that makes wallHoldStep skip a command', () => {
    expect(wallHoldBypass(Cmd.left | Cmd.dash)).toBe('dash');
    expect(wallHoldBypass(Cmd.right | Cmd.charge | Cmd.primary)).toBe('charge');
    expect(wallHoldBypass(Cmd.trap)).toBe('trap');
  });
  it('is none for a walk or attack the hold sees', () => {
    expect(wallHoldBypass(Cmd.left | Cmd.primary)).toBe('none');
    expect(wallHoldBypass(0)).toBe('none');
  });
});
