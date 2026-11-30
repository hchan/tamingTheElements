import { describe, expect, it } from 'vitest';
import { runMatch } from '../../tools/sim/run-match';

// Diagnosis: ideas/brainstorm/ai-hard-stalemate-findings.md. At aiLevel 5 (Hard) nykra vs vortigal stalls in a clinch: the two
// boxes touch, Hard's step-apart and the walk-in alternate every tick, and no ATTACK bit is ever sent. Test-only repro, no
// src/core edit; `it.fails` flips to a plain `it` (expect ko) when the sim fix lands.
const CASES = [
  { seed: 1779470881, aIsTeam0: false }, // stalls at tick 1636 (HP last changed at tick 136)
  { seed: 3149153258, aIsTeam0: true },
];

describe('Hard (aiLevel 5) nykra vs vortigal edge-dither stalemate', () => {
  for (const c of CASES) {
    it.fails(`seed ${String(c.seed)} ends in a KO, not a stalemate`, () => {
      const r = runMatch({ raceA: 'nykra', raceB: 'vortigal', agentA: 'scripted', agentB: 'scripted', seed: c.seed, level: 1, difficulty: 1, aIsTeam0: c.aIsTeam0, ruleset: 'arcade', aiLevel: 5, teamSize: 1 });
      expect(r.endReason).toBe('ko');
    }, 60000);
  }
});
