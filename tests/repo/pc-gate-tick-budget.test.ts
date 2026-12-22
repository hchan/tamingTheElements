import { describe, expect, it } from 'vitest';
import { TICK_BUDGET_MS, budgetLine, budgetSpent, tickBudgetMs } from '../../tools/ci/pc-gate-budget';

describe('pc:gate tick budget', () => {
  it('defaults to 60 s and parses the env override leniently', () => {
    expect(tickBudgetMs({})).toBe(TICK_BUDGET_MS);
    expect(TICK_BUDGET_MS).toBe(60_000);
    expect(tickBudgetMs({ TTE_PC_GATE_TICK_BUDGET_MS: '5000' })).toBe(5000);
    for (const bad of ['0', '-1', 'abc', '1e3', '99999999999']) expect(tickBudgetMs({ TTE_PC_GATE_TICK_BUDGET_MS: bad })).toBe(TICK_BUDGET_MS);
  });
  it('is spent exactly at the budget, not before', () => {
    expect(budgetSpent(1000, 60_999, 60_000)).toBe(false);
    expect(budgetSpent(1000, 61_000, 60_000)).toBe(true);
  });
  it('names the deferred step in one line', () => {
    expect(budgetLine('collect')).toBe('pc:gate tick: budget exceeded at collect, deferred');
  });
});
