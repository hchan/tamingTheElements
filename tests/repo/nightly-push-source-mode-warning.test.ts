import { describe, expect, it } from 'vitest';
import { modeWarning, unavailableLine } from '../../tools/ci/nightly-push-source';

const LEGACY = 'TTE_PUSH_READ_LEGACY';
const LEDGER = 'TTE_PUSH_READ_LEDGER';

describe('modeWarning', () => {
  it('warns exactly once when both vars are 1', () => {
    expect(modeWarning({ [LEGACY]: '1', [LEDGER]: '1' })).toEqual(['push source: warning: TTE_PUSH_READ_LEGACY and TTE_PUSH_READ_LEDGER both set; using compare']);
  });
  it('is empty when only the legacy var is set', () => {
    expect(modeWarning({ [LEGACY]: '1' })).toEqual([]);
  });
  it('is empty when only the ledger var is set', () => {
    expect(modeWarning({ [LEDGER]: '1' })).toEqual([]);
  });
  it('is empty when neither is set', () => {
    expect(modeWarning({})).toEqual([]);
  });
  it('is empty when a var is set to something other than 1', () => {
    expect(modeWarning({ [LEGACY]: '1', [LEDGER]: '0' })).toEqual([]);
    expect(modeWarning({ [LEGACY]: '', [LEDGER]: '1' })).toEqual([]);
  });
});

describe('unavailableLine', () => {
  it('has the exact text with the reason in parentheses', () => {
    expect(unavailableLine('runs.jsonl missing')).toBe('push source: ledger unavailable (runs.jsonl missing); legacy used');
  });
  it('passes an empty reason through', () => {
    expect(unavailableLine('')).toBe('push source: ledger unavailable (); legacy used');
  });
});
