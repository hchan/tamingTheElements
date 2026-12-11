import { describe, expect, it } from 'vitest';
import { boundLine, LINE_MAX } from '../../tools/ci/nightly-collect-precheck';

describe('boundLine', () => {
  it('leaves a line of LINE_MAX chars or fewer unchanged', () => {
    const exact = 'a'.repeat(LINE_MAX);
    expect(boundLine(exact)).toBe(exact);
    expect(boundLine('')).toBe('');
    const withSuffix = 'a'.repeat(LINE_MAX - 6) + ' [k=v]';
    expect(withSuffix.length).toBe(LINE_MAX);
    expect(boundLine(withSuffix)).toBe(withSuffix);
  });

  it('keeps a short [keys] suffix and trims the middle with ...', () => {
    const suffix = ' [KEY_A, KEY_B]';
    const out = boundLine('x'.repeat(500) + suffix);
    expect(out.length).toBe(LINE_MAX);
    expect(out.endsWith(`...${suffix}`)).toBe(true);
    expect(out.startsWith('x'.repeat(LINE_MAX - suffix.length - 3))).toBe(true);
  });

  it('cuts a long line with no suffix at LINE_MAX', () => {
    const line = 'y'.repeat(LINE_MAX + 50);
    expect(boundLine(line)).toBe('y'.repeat(LINE_MAX));
    // ends with ] but has no ' [' opener: still a plain cut
    const noOpen = 'z'.repeat(LINE_MAX + 50) + ']';
    expect(boundLine(noOpen)).toBe('z'.repeat(LINE_MAX));
    // has ' [' but does not end with ]: not a suffix
    const unclosed = `${'w'.repeat(LINE_MAX + 50)} [k=v] tail`;
    expect(boundLine(unclosed)).toBe('w'.repeat(LINE_MAX));
  });

  it('plain-cuts when the suffix is longer than LINE_MAX/2', () => {
    const suffix = ` [${'k'.repeat(LINE_MAX / 2)}]`;
    const line = 'q'.repeat(400) + suffix;
    const out = boundLine(line);
    expect(out).toBe(line.slice(0, LINE_MAX));
    expect(out).not.toContain('...');
    expect(out.length).toBeLessThanOrEqual(LINE_MAX);
  });
});
