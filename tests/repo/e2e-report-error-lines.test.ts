import { describe, expect, it } from 'vitest';
import { ERROR_LINES_MAX, errorLinesOf } from '../../tools/ci/e2e-report';

describe('errorLinesOf', () => {
  it('returns [] for undefined and empty input', () => {
    expect(errorLinesOf(undefined)).toEqual([]);
    expect(errorLinesOf('')).toEqual([]);
  });

  it('keeps the error lines in order', () => {
    expect(errorLinesOf('Error: boom\n  at tests/e2e/a.spec.ts:12:3')).toEqual(['Error: boom', '  at tests/e2e/a.spec.ts:12:3']);
  });

  it('strips ANSI colour codes', () => {
    expect(errorLinesOf('\u001b[31mError:\u001b[39m expected 1')).toEqual(['Error: expected 1']);
  });

  it('drops blank and whitespace-only lines', () => {
    expect(errorLinesOf('a\n\n   \n\t\nb\n')).toEqual(['a', 'b']);
  });

  it('caps a long message at ERROR_LINES_MAX', () => {
    const msg = Array.from({ length: ERROR_LINES_MAX + 4 }, (_, i) => `line ${String(i)}`).join('\n');
    const out = errorLinesOf(msg);
    expect(out).toHaveLength(ERROR_LINES_MAX);
    expect(out[ERROR_LINES_MAX - 1]).toBe(`line ${String(ERROR_LINES_MAX - 1)}`);
  });
});
