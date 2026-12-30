import { describe, expect, it } from 'vitest';
import { describeError, exportFilename } from './export-import';

describe('exportFilename', () => {
  it('names the file by the save time and truncates fractions', () => {
    expect(exportFilename(1700000000000)).toBe('tte-save-1700000000000.json');
    expect(exportFilename(12.9)).toBe('tte-save-12.json');
  });
});

describe('describeError', () => {
  it('words a newer-version save', () => {
    expect(describeError({ kind: 'future-version', version: 9 } as never)).toContain('schema 9');
  });

  it('shows at most three issues and counts the rest', () => {
    const three = describeError({ kind: 'invalid', issues: ['a', 'b', 'c'] } as never);
    expect(three).toBe('The save file is invalid: a; b; c');
    const five = describeError({ kind: 'invalid', issues: ['a', 'b', 'c', 'd', 'e'] } as never);
    expect(five).toBe('The save file is invalid: a; b; c (+2 more)');
  });

  it('passes through corrupt and storage messages', () => {
    expect(describeError({ kind: 'corrupt', message: 'boom' } as never)).toBe('The save is damaged, or the file is not a save.');
    expect(describeError({ kind: 'storage', message: 'full' } as never)).toBe('Could not access storage. Your browser may be blocking it, or it may be full.');
  });
});
