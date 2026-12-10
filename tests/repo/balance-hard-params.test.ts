// Report-only Hard-AI balance params: carries Hard aiLevel, leaves the pinned params unchanged.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  ARCADE_2V2_BASELINE_PATH, ARCADE_2V2_PARAMS, ARCADE_BASELINE_PATH, ARCADE_FULL_BASELINE_PATH, ARCADE_FULL_PARAMS, BASELINE_PATH, ARCADE_HARD_BASELINE_PATH, ARCADE_HARD_PARAMS, ARCADE_PARAMS, FULL_PARAMS, main,
  type BalanceReport,
} from '../../tools/sim/balance';
import { arcadeLevel } from '../../tools/sim/run-match-agents';
import { AI_HARD } from '../../src/core/agents/scripted-ai/arcade-ai-knobs';

describe('Hard-AI balance params', () => {
  it('carry the Hard aiLevel on the full roster and nothing else new', () => {
    expect(arcadeLevel(ARCADE_HARD_PARAMS.aiLevel)).toBe(AI_HARD);
    expect({ ...ARCADE_HARD_PARAMS, aiLevel: 3 }).toEqual(ARCADE_FULL_PARAMS);
  });

  it('leave the pinned params serializing unchanged', () => {
    for (const [path, params] of [[BASELINE_PATH, FULL_PARAMS], [ARCADE_BASELINE_PATH, ARCADE_PARAMS], [ARCADE_2V2_BASELINE_PATH, ARCADE_2V2_PARAMS], [ARCADE_FULL_BASELINE_PATH, ARCADE_FULL_PARAMS]] as const) {
      expect(JSON.stringify(params)).toBe(JSON.stringify((JSON.parse(readFileSync(path, 'utf8')) as BalanceReport).params));
    }
    expect(ARCADE_PARAMS.aiLevel).toBe(3);
    expect(ARCADE_2V2_PARAMS.aiLevel).toBe(3);
    expect(ARCADE_FULL_PARAMS.aiLevel).toBe(3);
    expect(ARCADE_PARAMS).not.toHaveProperty('roster');
  });

  it('rejects bad --ai-level values', () => {
    expect(main(['--ruleset', 'arcade', '--roster', 'full', '--ai-level', 'x'])).toBe(2);
    expect(main(['--ruleset', 'arcade', '--ai-level', 'hard'])).toBe(2);
  });

  it('has a recorded baseline with the Hard params', () => {
    expect(existsSync(ARCADE_HARD_BASELINE_PATH)).toBe(true);
    const r = JSON.parse(readFileSync(ARCADE_HARD_BASELINE_PATH, 'utf8')) as BalanceReport;
    expect(r.params).toEqual(ARCADE_HARD_PARAMS);
  });
});
