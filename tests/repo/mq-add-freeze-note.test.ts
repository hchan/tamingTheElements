import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { freezeNote } from '../../tools/ci/mq-freeze-note';

describe('mq-add freeze note', () => {
  it('does not promise a clock-window freeze: only the PC gate freeze holds merges', () => {
    expect(freezeNote(false)).toBe('');
    const note = freezeNote(true);
    expect(note).toContain('PC gate freeze');
    expect(note).toContain('--fix');
    expect(note).not.toContain('22:30');
    expect(note).not.toContain('07:00');
    const src = readFileSync(resolve(import.meta.dirname, '../../tools/ci/merge-queue.ts'), 'utf8');
    expect(src).not.toMatch(/inQuietHours/);
  });
  it('mq-add.sh calls the helper after the queued line', () => {
    const sh = readFileSync(resolve(import.meta.dirname, '../../tools/ci/mq-add.sh'), 'utf8');
    expect(sh.indexOf('mq-freeze-note.ts')).toBeGreaterThan(sh.indexOf('mq-add: queued $branch'));
  });
});
