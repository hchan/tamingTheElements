import { describe, expect, it } from 'vitest';
import { REAL_TRAP_FLAGS } from '../../src/game/hud/kit-names';
import { REAL_SIGNATURE_FLAGS } from '../../src/ui/screens/signature-traps';

// The HUD (REAL_TRAP_FLAGS) and the Guide/hero panel (REAL_SIGNATURE_FLAGS) each rebuild the signature-trap flag map from core, because
// src/ui may not import the HUD module. This guard keeps the two maps identical, key for key.
describe('signature-trap flag maps mirror each other', () => {
  it('REAL_TRAP_FLAGS and REAL_SIGNATURE_FLAGS have the same keys and values', () => {
    expect(Object.fromEntries(Object.entries(REAL_TRAP_FLAGS).sort())).toEqual(Object.fromEntries(Object.entries(REAL_SIGNATURE_FLAGS).sort()));
  });
});
