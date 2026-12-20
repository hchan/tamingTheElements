import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { inQuietHours } from '../../tools/ci/e2e-red-queue';
import { freezeNote } from '../../tools/ci/mq-freeze-note';

describe('mq-add freeze note', () => {
  it('prints the freeze message in the 22:30-07:00 window', () => {
    const at = (h: number, m: number): boolean => inQuietHours(new Date(2026, 11, 20, h, m), 0);
    expect(at(23, 0)).toBe(true);
    expect(at(12, 0)).toBe(false);
    const note = freezeNote(true, false);
    expect(note).toContain('merges frozen');
    expect(note).toContain('until 07:00');
    expect(note).toContain('--fix');
  });
  it('prints under a PC gate freeze and is silent otherwise', () => {
    expect(freezeNote(false, true)).toContain('PC gate freeze');
    expect(freezeNote(false, false)).toBe('');
  });
  it('mq-add.sh calls the helper after the queued line', () => {
    const sh = readFileSync(resolve(import.meta.dirname, '../../tools/ci/mq-add.sh'), 'utf8');
    expect(sh.indexOf('mq-freeze-note.ts')).toBeGreaterThan(sh.indexOf('mq-add: queued $branch'));
  });
});
