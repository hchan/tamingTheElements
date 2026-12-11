import { describe, expect, it } from 'vitest';
import { tornLine } from '../../tools/ci/run-ledger-verify-files';

describe('tornLine', () => {
  it('gives undefined for zero torn lines', () => {
    expect(tornLine('a.jsonl', 0)).toBeUndefined();
  });
  it('words a single torn line', () => {
    expect(tornLine('a.jsonl', 1)).toBe('a.jsonl: 1 torn line(s)');
  });
  it('words several torn lines', () => {
    expect(tornLine('a.jsonl', 7)).toBe('a.jsonl: 7 torn line(s)');
  });
  it('gives undefined for a negative count', () => {
    expect(tornLine('a.jsonl', -1)).toBeUndefined();
  });
});
