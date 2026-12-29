import { describe, expect, it } from 'vitest';
import { CHIME_OWNER, FLUTTER_OWNER, GNARL_OWNER, TrapKind } from '../../src/core/index';
import { CHIME_RING2_PM, FLUTTER_BLAST_PX, GNARL_REACH_PX } from '../../src/core/data/arcade-traps';
import { TRAP_RANGE_PX, trapReachPx } from '../../src/game/fx/trap-fx';

// The view cannot import these from @core/index, so its copies are pinned here.
describe('trap range rings match the sim reaches', () => {
  it('Gnarlroot, Resonance Chime ring 2 and Ember Flutter', () => {
    expect(trapReachPx(TrapKind.spike, GNARL_OWNER)).toBe(GNARL_REACH_PX);
    expect(trapReachPx(TrapKind.gust, CHIME_OWNER, false, true)).toBe((TRAP_RANGE_PX * CHIME_RING2_PM) / 1000);
    expect(trapReachPx(TrapKind.fireBomb, FLUTTER_OWNER)).toBe(FLUTTER_BLAST_PX);
  });
});
