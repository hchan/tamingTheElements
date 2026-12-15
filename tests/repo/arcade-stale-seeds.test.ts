import { describe, expect, it } from 'vitest';
import fixture from '../fixtures/ai/stalemate-seeds.json';
import hardFixture from '../fixtures/ai/hard-stalemate-seeds.json';
import { runMatch } from '../../tools/sim/run-match';

interface Case { a: string; b: string; seed: number; aIsTeam0?: boolean; teamSize?: 1 | 2 }
const cases = (fixture as { cases: Case[] }).cases;
// Hyalia mid-range opening that still stalls at Normal (docs/FUN-DESIGN.md 2.11); the swept rock look-ahead (SIM 83) is Hard only.
// RUN-3 (SIM 89): hyalia vs abyssor on the same seed stalls at Normal once the AI uses Run (ranged Run Away kites a melee foe); owner decision pending.
// SIM 126 (hero push-apart): hyalia vs umbrel seed 3986495513 stalls at Normal again (the fighters no longer stack); accepted as a documented residual draw (SIM 127 changes neither hero's numbers; a Normal AI fix can follow, ideas/done/arcade-retune-after-push-apart.md).
// Rechecked 2026-12-15 (arcade-stale-seeds-residual-recheck): all three former residuals (hyalia|glimmaw|2864583637, hyalia|abyssor|2864583637, hyalia|umbrel|3986495513) now resolve, so they run as normal cases.
// A seed that stalls again goes here as 'a|b|seed'; it then runs as it.fails (visible as expected-fail, red when it starts passing) instead of a silent skip.
const RESIDUAL = new Set<string>();
const hardCases = (hardFixture as { cases: Case[] }).cases;

describe('pinned Normal-level Arcade stalemates (SIM 78) resolve after the escalating stale stages', () => {
  for (const c of cases) {
    const key = `${c.a}|${c.b}|${String(c.seed)}`;
    // A residual runs as it.fails: visible in the report as "expected fail", and it turns red the day the stalemate resolves (remove it from RESIDUAL then).
    const run = RESIDUAL.has(key) ? it.fails : it;
    run(`${c.a} vs ${c.b} seed ${String(c.seed)}${RESIDUAL.has(key) ? ' (RESIDUAL stalemate, expected to fail)' : ''}`, () => {
      const r = runMatch({ raceA: c.a, raceB: c.b, agentA: 'scripted', agentB: 'scripted', seed: c.seed, level: 1, difficulty: 1, aIsTeam0: c.aIsTeam0 ?? true, ruleset: 'arcade', aiLevel: 3, teamSize: c.teamSize ?? 1 });
      expect(r.endReason).not.toBe('stalemate');
    });
  }
});

describe('pinned Hard-level Arcade stalemates (SIM 82) resolve with the swept rock look-ahead (SIM 83)', () => {
  for (const c of hardCases) {
    it(`${c.a} vs ${c.b} seed ${String(c.seed)} (aiLevel 4)`, () => {
      const r = runMatch({ raceA: c.a, raceB: c.b, agentA: 'scripted', agentB: 'scripted', seed: c.seed, level: 1, difficulty: 1, aIsTeam0: c.aIsTeam0 ?? true, ruleset: 'arcade', aiLevel: 4, teamSize: c.teamSize ?? 1 });
      expect(r.endReason).toBe('ko');
    });
  }
});

describe('RESIDUAL stalemate list is not stale', () => {
  it('every RESIDUAL key is a pinned Normal case', () => {
    const keys = new Set(cases.map((c) => `${c.a}|${c.b}|${String(c.seed)}`));
    for (const k of RESIDUAL) expect(keys.has(k), k).toBe(true);
  });
});
